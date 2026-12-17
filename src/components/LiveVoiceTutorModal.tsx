import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Headphones,
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { DiamondLogo } from "./DiamondLogo";
import type { ChatMessage, StudySettings } from "../types/study";
import {
  pickPreferredVoice,
  splitSpeechIntoChunks,
  stripMarkdownForSpeech,
} from "../utils/speechTutor";
import { streamStudyChat } from "../services/independentAIEngine";

interface LiveVoiceTutorModalProps {
  open: boolean;
  settings: StudySettings;
  onClose: () => void;
  onAppendVoiceTurn?: (question: string, answer: string) => void;
}

type TutorPhase = "idle" | "listening" | "thinking" | "speaking";

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}
interface SpeechRecognitionEvent extends Event {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionErrorEvt extends Event {
  error?: string;
}
interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvt) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SPEED_OPTIONS: Array<1 | 1.25 | 1.5> = [1, 1.25, 1.5];

export const LiveVoiceTutorModal: React.FC<LiveVoiceTutorModalProps> = ({
  open,
  settings,
  onClose,
  onAppendVoiceTurn,
}) => {
  const [phase, setPhase] = useState<TutorPhase>("idle");
  const [speechRate, setSpeechRate] = useState<1 | 1.25 | 1.5>(1);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [autoListen, setAutoListen] = useState(true);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [lastAnswer, setLastAnswer] = useState("");
  const [typedFallback, setTypedFallback] = useState("");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const voiceHistoryRef = useRef<ChatMessage[]>([]);
  const speechChunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef<number>(0);
  const speechRunIdRef = useRef<number>(0);
  const phaseRef = useRef<TutorPhase>("idle");
  const autoListenRef = useRef(autoListen);
  const rateRef = useRef(speechRate);
  const isMountedRef = useRef(false);

  phaseRef.current = phase;
  autoListenRef.current = autoListen;
  rateRef.current = speechRate;

  const stopSpeech = useCallback(() => {
    speechRunIdRef.current += 1;
    speechChunksRef.current = [];
    chunkIndexRef.current = 0;
    setIsSpeechPaused(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const stopAllActivity = useCallback(() => {
    stopListening();
    stopSpeech();
    abortRef.current?.abort();
    abortRef.current = null;
  }, [stopListening, stopSpeech]);

  const startListening = useCallback(() => {
    setStatusNote(null);
    stopSpeech();
    abortRef.current?.abort();
    abortRef.current = null;
    stopListening();

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      setPhase("idle");
      setStatusNote(
        "Voice recognition is unavailable in this browser. Type your question below to hear the spoken explanation."
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = settings.language === "Hindi" ? "hi-IN" : "en-IN";

    let latestTranscript = "";

    recognition.onresult = (event) => {
      const full = Array.from(event.results)
        .map((r) => r[0]?.transcript || "")
        .join(" ")
        .trim();
      latestTranscript = full;
      setLiveTranscript(full);
    };

    recognition.onerror = (event) => {
      if (!isMountedRef.current) return;
      setPhase("idle");
      const errCode = event?.error || "";
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        setStatusNote(
          "Microphone access is blocked in this preview browser. Allow mic access or type your question below."
        );
      } else {
        setStatusNote("Could not hear clearly. Tap the orb or mic to speak again.");
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (!isMountedRef.current) return;
      const finalQ = latestTranscript.trim();
      setLiveTranscript("");
      if (finalQ) {
        void askVoiceTutorRef.current(finalQ);
      } else if (phaseRef.current === "listening") {
        setPhase("idle");
      }
    };

    recognitionRef.current = recognition;
    setPhase("listening");
    setLiveTranscript("");
    try {
      recognition.start();
    } catch {
      setPhase("idle");
      setStatusNote("Tap the mic button below to start speaking.");
    }
  }, [settings.language, stopListening, stopSpeech]);

  const speakChunksFromIndex = useCallback(
    (chunks: string[], startIndex: number, fullText: string) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        chunks.length === 0
      ) {
        setPhase("idle");
        return;
      }

      window.speechSynthesis.cancel();
      const runId = ++speechRunIdRef.current;
      speechChunksRef.current = chunks;
      chunkIndexRef.current = startIndex;
      setPhase("speaking");
      setIsSpeechPaused(false);

      const voices = window.speechSynthesis.getVoices();
      const chosenVoice = pickPreferredVoice(
        voices,
        fullText,
        settings.language
      );

      const speakNext = (idx: number) => {
        if (!isMountedRef.current || speechRunIdRef.current !== runId) return;
        if (idx >= chunks.length) {
          setPhase("idle");
          setIsSpeechPaused(false);
          if (autoListenRef.current && speechSupported) {
            window.setTimeout(() => {
              if (isMountedRef.current && phaseRef.current === "idle") {
                startListening();
              }
            }, 350);
          }
          return;
        }

        chunkIndexRef.current = idx;
        const utter = new SpeechSynthesisUtterance(chunks[idx]);
        if (chosenVoice) utter.voice = chosenVoice;
        utter.rate = rateRef.current;
        utter.pitch = 1;
        utter.onend = () => {
          if (speechRunIdRef.current !== runId) return;
          speakNext(idx + 1);
        };
        utter.onerror = () => {
          if (speechRunIdRef.current !== runId) return;
          setPhase("idle");
        };
        window.speechSynthesis.speak(utter);
      };

      speakNext(startIndex);
    },
    [settings.language, speechSupported, startListening]
  );

  const askVoiceTutor = useCallback(
    async (question: string) => {
      const cleaned = question.trim();
      if (!cleaned) return;

      stopListening();
      stopSpeech();
      abortRef.current?.abort();

      setStatusNote(null);
      setLastQuestion(cleaned);
      setLastAnswer("");
      setPhase("thinking");

      const controller = new AbortController();
      abortRef.current = controller;

      const userTurn: ChatMessage = {
        id: `vt-u-${Date.now()}`,
        role: "user",
        content: cleaned,
        createdAt: Date.now(),
      };
      const nextHistory = [...voiceHistoryRef.current, userTurn];

      const voiceSettings: StudySettings = {
        ...settings,
        customPersona: [
          settings.customPersona,
          "LIVE VOICE TUTOR MODE: Respond as an encouraging live tutor speaking out loud. Explain step-by-step clearly and concisely in natural spoken sentences. Speak currency as rupees and percentages as percent. Avoid wide Markdown tables or ASCII art so the explanation sounds smooth when read aloud.",
        ]
          .filter(Boolean)
          .join("\n"),
      };

      let accumulated = "";
      try {
        await streamStudyChat(nextHistory, voiceSettings, "doubt", {
          signal: controller.signal,
          onThoughtDelta: () => undefined,
          onTextDelta: (chunk) => {
            accumulated += chunk;
            setLastAnswer(accumulated);
          },
        });

        if (!isMountedRef.current || controller.signal.aborted) return;

        const finalAnswer = accumulated.trim();
        if (finalAnswer) {
          const assistantTurn: ChatMessage = {
            id: `vt-a-${Date.now()}`,
            role: "assistant",
            content: finalAnswer,
            createdAt: Date.now(),
          };
          voiceHistoryRef.current = [...nextHistory, assistantTurn].slice(-12);
          onAppendVoiceTurn?.(cleaned, finalAnswer);

          const spokenText = stripMarkdownForSpeech(finalAnswer);
          const chunks = splitSpeechIntoChunks(spokenText);
          if (chunks.length > 0) {
            speakChunksFromIndex(chunks, 0, finalAnswer);
          } else {
            setPhase("idle");
          }
        } else {
          setPhase("idle");
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        setPhase("idle");
        setStatusNote(
          err instanceof Error
            ? err.message
            : "Could not reach AI Smart Study. Tap mic to try again."
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [
      onAppendVoiceTurn,
      settings,
      speakChunksFromIndex,
      stopListening,
      stopSpeech,
    ]
  );

  const askVoiceTutorRef = useRef(askVoiceTutor);
  askVoiceTutorRef.current = askVoiceTutor;

  useEffect(() => {
    isMountedRef.current = open;
    if (!open) {
      stopAllActivity();
      setPhase("idle");
      setLiveTranscript("");
      setStatusNote(null);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    const hasRec = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    setSpeechSupported(hasRec);
    if (hasRec) {
      startListening();
    } else {
      setStatusNote(
        "Type your question below and AI Smart Study will explain it out loud."
      );
    }

    return () => {
      isMountedRef.current = false;
      stopAllActivity();
    };
  }, [open, startListening, stopAllActivity]);

  const handleInterruptAndListen = () => {
    stopAllActivity();
    startListening();
  };

  const handleCycleSpeed = () => {
    const nextIdx = (SPEED_OPTIONS.indexOf(speechRate) + 1) % SPEED_OPTIONS.length;
    const nextRate = SPEED_OPTIONS[nextIdx];
    setSpeechRate(nextRate);
    rateRef.current = nextRate;

    if (phase === "speaking" && speechChunksRef.current.length > 0) {
      speakChunksFromIndex(
        speechChunksRef.current,
        chunkIndexRef.current,
        lastAnswer
      );
    }
  };

  const handleTogglePauseSpeech = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeechPaused) {
      window.speechSynthesis.resume();
      setIsSpeechPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsSpeechPaused(true);
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedFallback.trim()) return;
    const q = typedFallback.trim();
    setTypedFallback("");
    void askVoiceTutor(q);
  };

  if (!open) return null;

  const phaseLabel =
    phase === "listening"
      ? "Listening to your doubt..."
      : phase === "thinking"
      ? "Thinking step-by-step..."
      : phase === "speaking"
      ? isSpeechPaused
        ? "Tutor paused"
        : "Speaking explanation..."
      : "Tap mic or diamond to ask a doubt";

  const ringColor =
    phase === "listening"
      ? "border-emerald-400/50"
      : phase === "thinking"
      ? "border-indigo-400/50"
      : phase === "speaking"
      ? "border-[#00F5D4]/65"
      : "border-slate-700/60";

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0F19] text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="AI Smart Study Live Voice Tutor"
    >
      {/* Top Header */}
      <header className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800/80 bg-[#0B0F19]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] flex items-center justify-center">
            <Headphones className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold leading-tight">
              Live Voice Tutor
            </h2>
            <p className="text-[11px] text-slate-400">
              {settings.academicProfile} · {settings.language}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCycleSpeed}
            className="min-h-[38px] px-3 rounded-xl bg-[#131A2A] border border-slate-800 text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8]/50 transition tabular-nums cursor-pointer"
            title="Playback speed"
          >
            {speechRate}x
          </button>

          <button
            type="button"
            onClick={() => setAutoListen((v) => !v)}
            className={`hidden sm:inline-flex min-h-[38px] px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
              autoListen
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-[#131A2A] border-slate-800 text-slate-400"
            }`}
          >
            Auto-Listen: {autoListen ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => {
              stopAllActivity();
              onClose();
            }}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#131A2A] border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Close Live Voice Tutor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main 3D Diamond Audio Visualizer & Live Transcript */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 sm:px-6 py-6 flex flex-col items-center justify-between gap-6">
        <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center space-y-5 my-auto">
          {/* Interactive 3D Diamond Visualizer Orb (Zero backdrop-blur over WebGL) */}
          <button
            type="button"
            onClick={handleInterruptAndListen}
            className="relative flex items-center justify-center w-60 h-60 rounded-full focus:outline-none cursor-pointer group"
            aria-label="Interrupt or speak a question"
            title="Tap anytime to interrupt and ask a follow-up"
          >
            {/* Outer acoustic pulse rings */}
            <span
              className={`pointer-events-none absolute inset-0 rounded-full border-2 ${ringColor} ${
                phase !== "idle" ? "animate-ping opacity-30" : "opacity-35"
              }`}
              style={{ animationDuration: "2.2s" }}
            />
            <span
              className={`pointer-events-none absolute inset-5 rounded-full border ${ringColor} transition-transform duration-300 ${
                phase === "speaking" || phase === "listening"
                  ? "scale-105 opacity-80"
                  : "scale-100 opacity-45"
              }`}
            />
            <div className="pointer-events-none">
              <DiamondLogo size={160} variant="hero" animate3D sparkles />
            </div>
          </button>

          {/* Animated Acoustic Equalizer Bars */}
          <div className="flex items-center justify-center gap-1.5 h-8" aria-hidden="true">
            {[0.45, 0.8, 1, 0.65, 0.95, 0.55, 0.85, 0.5].map((heightFactor, i) => (
              <span
                key={i}
                className={`w-1.5 rounded-full transition-all duration-300 ${
                  phase === "speaking"
                    ? "bg-gradient-to-t from-[#3B82F6] to-[#00F5D4] animate-pulse"
                    : phase === "listening"
                    ? "bg-emerald-400 animate-pulse"
                    : phase === "thinking"
                    ? "bg-indigo-400 animate-pulse"
                    : "bg-slate-700"
                }`}
                style={{
                  height:
                    phase === "idle"
                      ? "8px"
                      : `${Math.round(12 + heightFactor * 20)}px`,
                  animationDelay: `${i * 95}ms`,
                }}
              />
            ))}
          </div>

          <div className="space-y-1">
            <div className="font-display text-lg font-bold text-white">
              {phaseLabel}
            </div>
            {liveTranscript && (
              <p className="text-sm text-[#38BDF8] italic max-w-md mx-auto">
                “{liveTranscript}”
              </p>
            )}
            {statusNote && (
              <p className="text-xs text-amber-300/90 max-w-md mx-auto">
                {statusNote}
              </p>
            )}
          </div>

          {/* Live Q&A Card */}
          {(lastQuestion || lastAnswer) && (
            <div className="w-full text-left rounded-2xl bg-[#131A2A] border border-slate-800 p-4 space-y-2.5 max-h-48 overflow-y-auto custom-scroll">
              {lastQuestion && (
                <div className="text-xs text-[#38BDF8] font-semibold">
                  You asked: <span className="text-slate-200 font-normal">{lastQuestion}</span>
                </div>
              )}
              {lastAnswer && (
                <div className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {lastAnswer}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Controls & Fallback Typed Bar */}
      <footer className="shrink-0 px-4 sm:px-6 py-4 pb-safe bg-[#0B0F19] border-t border-slate-800/80 space-y-3">
        <div className="max-w-xl mx-auto flex flex-wrap items-center justify-center gap-2.5">
          {phase === "speaking" ? (
            <>
              <button
                type="button"
                onClick={handleTogglePauseSpeech}
                className="min-h-[44px] px-4 rounded-2xl bg-[#131A2A] border border-slate-700 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer"
              >
                {isSpeechPaused ? (
                  <>
                    <Play className="w-4 h-4 text-[#00F5D4]" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 text-[#38BDF8]" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleInterruptAndListen}
                className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-md"
              >
                <Mic className="w-4 h-4" />
                <span>Interrupt & Ask Follow-up</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setPhase("idle");
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            </>
          ) : phase === "thinking" ? (
            <button
              type="button"
              onClick={handleInterruptAndListen}
              className="min-h-[44px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop & Ask Another Question</span>
            </button>
          ) : phase === "listening" ? (
            <button
              type="button"
              onClick={() => {
                stopListening();
                setPhase("idle");
              }}
              className="min-h-[44px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <MicOff className="w-4 h-4" />
              <span>Stop Listening</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startListening}
              className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-md"
            >
              <Mic className="w-4 h-4" />
              <span>Speak Your Doubt</span>
            </button>
          )}
        </div>

        {/* Typed Fallback for browsers without mic or noisy rooms */}
        <form
          onSubmit={handleTypedSubmit}
          className="max-w-xl mx-auto flex items-center gap-2 rounded-2xl bg-[#131A2A] border border-slate-800 p-1.5"
        >
          <Volume2 className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
          <input
            type="text"
            value={typedFallback}
            onChange={(e) => setTypedFallback(e.target.value)}
            placeholder="Or type a question here to hear the voice explanation..."
            className="flex-1 min-h-[38px] bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none px-1"
          />
          <button
            type="submit"
            disabled={!typedFallback.trim() || phase === "thinking"}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#3B82F6] text-white disabled:opacity-40 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Ask Voice Tutor"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </footer>
    </div>
  );
};
