import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  GitFork,
  GraduationCap,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Lightbulb,
  ListChecks,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  Pencil,
  PenTool,
  Play,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { DiagramViewer } from "./DiagramViewer";
import { LiveCameraModal } from "./LiveCameraModal";
import { LiveVoiceTutorModal } from "./LiveVoiceTutorModal";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { MindMapViewer } from "./MindMapViewer";
import {
  pickPreferredVoice,
  splitSpeechIntoChunks,
  stripMarkdownForSpeech,
} from "../utils/speechTutor";
import type {
  ChatAttachment,
  ChatSession,
  MCQLaunchArtifact,
  ScheduleArtifact,
  StudyFeatureMode,
  StudySettings,
  UserProfile,
} from "../types/study";

interface StudyChatViewProps {
  user: UserProfile;
  settings: StudySettings;
  session: ChatSession;
  isStreaming: boolean;
  activityStatus?: string | null;
  errorMessage: string | null;
  onSendMessage: (
    text: string,
    attachments: ChatAttachment[],
    featureMode: StudyFeatureMode
  ) => void;
  onEditAndResubmit: (messageId: string, newContent: string) => void;
  onAppendVoiceTurn?: (question: string, answer: string) => void;
  onStopStreaming: () => void;
  onOpenMCQModal: (prefillTopic?: string) => void;
  onLaunchMCQFromChat: (artifact: MCQLaunchArtifact) => void;
  onSaveScheduleToPlanner: (messageId: string, schedule: ScheduleArtifact) => void;
  onSaveNote: (title: string, subject: string, content: string) => void;
  onClearError: () => void;
  onRetryLast?: () => void;
  onOpenSettings?: () => void;
}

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

const FEATURE_CARDS: {
  id: StudyFeatureMode;
  title: string;
  subtitle: string;
  starter: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  {
    id: "doubt",
    title: "Instant Doubt Solver",
    subtitle: "Snap a question photo or type your doubt for step-by-step solving",
    starter: "Solve this step by step and explain each formula used:\n",
    icon: <HelpCircle className="w-5 h-5" />,
    accent: "text-[#06B6D4] bg-cyan-500/10",
  },
  {
    id: "explainer",
    title: "Topic & Concept Explainer",
    subtitle: "Clear breakdowns with real-world examples and intuitive analogies",
    starter: "Explain this concept clearly with examples and key takeaways:\n",
    icon: <Lightbulb className="w-5 h-5" />,
    accent: "text-[#3B82F6] bg-blue-500/10",
  },
  {
    id: "summarizer",
    title: "Smart Lesson Summarizer",
    subtitle: "Upload a PDF or paste a chapter for revision notes & formulas",
    starter: "Summarize this lesson into revision notes, key formulas, and exam points:\n",
    icon: <BookOpen className="w-5 h-5" />,
    accent: "text-[#6366F1] bg-indigo-500/10",
  },
  {
    id: "homework",
    title: "Answer Writing Helper",
    subtitle: "Structured 2-mark, 5-mark, and long answers formatted for exams",
    starter: "Write a well-structured exam answer with headings and bullet points for:\n",
    icon: <PenTool className="w-5 h-5" />,
    accent: "text-emerald-500 bg-emerald-500/10",
  },
];

export const StudyChatView: React.FC<StudyChatViewProps> = ({
  user,
  settings,
  session,
  isStreaming,
  activityStatus,
  errorMessage,
  onSendMessage,
  onEditAndResubmit,
  onAppendVoiceTurn,
  onStopStreaming,
  onOpenMCQModal,
  onLaunchMCQFromChat,
  onSaveScheduleToPlanner,
  onSaveNote,
  onClearError,
  onRetryLast,
  onOpenSettings,
}) => {
  const [inputText, setInputText] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [activeFeature, setActiveFeature] = useState<StudyFeatureMode>("general");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceTooltip, setVoiceTooltip] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [savedMsgIds, setSavedMsgIds] = useState<Record<string, boolean>>({});
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});

  // Edit sent message state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  // Live Camera & Live Voice Tutor modals
  const [cameraOpen, setCameraOpen] = useState(false);
  const [voiceTutorOpen, setVoiceTutorOpen] = useState(false);

  // Read-Aloud TTS state
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState<1 | 1.25 | 1.5>(1);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceBaseTextRef = useRef<string>("");
  const voiceTooltipTimerRef = useRef<number | null>(null);

  const speechRunIdRef = useRef<number>(0);
  const speechChunksRef = useRef<string[]>([]);
  const speechChunkIdxRef = useRef<number>(0);
  const speakingRawTextRef = useRef<string>("");
  const speechRateRef = useRef<1 | 1.25 | 1.5>(1);
  speechRateRef.current = speechRate;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [inputText]);

  useEffect(() => {
    return () => {
      speechRunIdRef.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const nextAttachments: ChatAttachment[] = [];
    for (const file of files.slice(0, 3)) {
      if (file.size > 12 * 1024 * 1024) {
        setVoiceError(`${file.name} exceeds the 12 MB limit.`);
        continue;
      }
      const isSupported =
        file.type.startsWith("image/") || file.type === "application/pdf";
      if (!isSupported) {
        setVoiceError("Please upload an image (PNG, JPG, WEBP) or PDF document.");
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      nextAttachments.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type,
        data: dataUrl,
        size: file.size,
      });
    }
    setAttachments((prev) => [...prev, ...nextAttachments].slice(0, 3));
    e.target.value = "";
  };

  const showFriendlyVoiceTooltip = (msg: string) => {
    setVoiceTooltip(msg);
    if (voiceTooltipTimerRef.current) {
      window.clearTimeout(voiceTooltipTimerRef.current);
    }
    voiceTooltipTimerRef.current = window.setTimeout(() => {
      setVoiceTooltip(null);
      voiceTooltipTimerRef.current = null;
    }, 4500);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    setVoiceTooltip(null);
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop failure
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showFriendlyVoiceTooltip(
        "Voice dictation is not supported in this browser. Try Chrome/Edge or type your question."
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = settings.language === "Hindi" ? "hi-IN" : "en-IN";
    voiceBaseTextRef.current = inputText.trim();

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript) {
        const base = voiceBaseTextRef.current;
        setInputText(base ? `${base} ${transcript}` : transcript);
      }
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      recognitionRef.current = null;
      const errCode = event?.error || "";
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        showFriendlyVoiceTooltip(
          "Microphone access is blocked in this preview browser. Allow mic permission in your browser bar or type your question."
        );
      } else if (errCode === "no-speech") {
        showFriendlyVoiceTooltip("No speech detected. Tap the mic and speak clearly.");
      } else if (errCode === "audio-capture") {
        showFriendlyVoiceTooltip("No microphone detected on this device.");
      } else if (errCode !== "aborted") {
        showFriendlyVoiceTooltip(
          "Could not start voice dictation right now. Please type your question."
        );
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      showFriendlyVoiceTooltip(
        "Microphone access is blocked or busy in this browser. Allow mic access or type your question."
      );
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    if (!inputText.trim() && attachments.length === 0) return;
    onSendMessage(inputText.trim(), attachments, activeFeature);
    setInputText("");
    setAttachments([]);
    setActiveFeature("general");
  };

  const handleQuickCard = (card: (typeof FEATURE_CARDS)[number]) => {
    setActiveFeature(card.id);
    setInputText(card.starter);
    textareaRef.current?.focus();
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveToNotes = (id: string, text: string) => {
    const firstLine =
      text
        .split("\n")
        .find((l) => l.trim().length > 0)
        ?.replace(/^[#*\-\s]+/, "")
        .slice(0, 60) || "Study Note";
    onSaveNote(firstLine, settings.academicProfile, text);
    setSavedMsgIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleStopSpeech = () => {
    speechRunIdRef.current += 1;
    speechChunksRef.current = [];
    speechChunkIdxRef.current = 0;
    speakingRawTextRef.current = "";
    setSpeakingMsgId(null);
    setIsSpeechPaused(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakChunksFrom = (
    msgId: string,
    chunks: string[],
    startIdx: number,
    rawText: string
  ) => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      chunks.length === 0
    ) {
      setVoiceError("Read-aloud speech synthesis is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const runId = ++speechRunIdRef.current;
    speechChunksRef.current = chunks;
    speechChunkIdxRef.current = startIdx;
    speakingRawTextRef.current = rawText;
    setSpeakingMsgId(msgId);
    setIsSpeechPaused(false);

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = pickPreferredVoice(voices, rawText, settings.language);

    const speakNext = (idx: number) => {
      if (speechRunIdRef.current !== runId) return;
      if (idx >= chunks.length) {
        setSpeakingMsgId(null);
        setIsSpeechPaused(false);
        return;
      }
      speechChunkIdxRef.current = idx;
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      if (preferredVoice) utter.voice = preferredVoice;
      utter.rate = speechRateRef.current;
      utter.pitch = 1;
      utter.onend = () => {
        if (speechRunIdRef.current !== runId) return;
        speakNext(idx + 1);
      };
      utter.onerror = () => {
        if (speechRunIdRef.current !== runId) return;
        setSpeakingMsgId(null);
        setIsSpeechPaused(false);
      };
      window.speechSynthesis.speak(utter);
    };

    speakNext(startIdx);
  };

  const handleListenMessage = (msgId: string, rawContent: string) => {
    setVoiceError(null);
    const spokenText = stripMarkdownForSpeech(rawContent);
    const chunks = splitSpeechIntoChunks(spokenText);
    if (chunks.length === 0) return;
    speakChunksFrom(msgId, chunks, 0, rawContent);
  };

  const handleTogglePauseResumeSpeech = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeechPaused) {
      window.speechSynthesis.resume();
      setIsSpeechPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsSpeechPaused(true);
    }
  };

  const handleCycleSpeechRate = () => {
    const order: Array<1 | 1.25 | 1.5> = [1, 1.25, 1.5];
    const nextRate = order[(order.indexOf(speechRate) + 1) % order.length];
    setSpeechRate(nextRate);
    speechRateRef.current = nextRate;

    if (speakingMsgId && speechChunksRef.current.length > 0) {
      speakChunksFrom(
        speakingMsgId,
        speechChunksRef.current,
        speechChunkIdxRef.current,
        speakingRawTextRef.current
      );
    }
  };

  const handleSaveEditedMessage = (msgId: string) => {
    const cleaned = editingText.trim();
    if (!cleaned) return;
    handleStopSpeech();
    setEditingMsgId(null);
    setEditingText("");
    onEditAndResubmit(msgId, cleaned);
  };

  const isEmpty = session.messages.length === 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Scrollable Feed / Home Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scroll px-4 sm:px-6 py-4">
        <div className="mx-auto w-full max-w-3xl min-w-0">
          {isEmpty ? (
            <div className="pt-2 pb-6 space-y-6 animate-fade-up">
              {/* Personalized Greeting */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => onOpenSettings?.()}
                  className="inline-flex flex-wrap items-center gap-1.5 text-xs text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white transition cursor-pointer text-left"
                  title="Tap to change Class, Board, or Language in Settings"
                >
                  <GraduationCap className="w-4 h-4 text-[#06B6D4] shrink-0" />
                  <span>{settings.academicProfile}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#06B6D4] dark:text-[#38BDF8]">
                    {settings.educationBoard}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{settings.language}</span>
                </button>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                  Ready to study, {user.name}?
                </h1>
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  Ask doubts, generate Mind Maps or labelled diagrams, build study schedules, or launch up to 50-MCQ mock tests.
                </p>
              </div>

              {/* Primary CTA Card: Create MCQ Test */}
              <button
                type="button"
                onClick={() => onOpenMCQModal()}
                className="w-full text-left rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-[#06B6D4]/12 via-[#3B82F6]/12 to-[#6366F1]/12 border border-[#3B82F6]/30 hover:border-[#3B82F6]/60 transition flex items-center justify-between gap-4 cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <ListChecks className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                      Create MCQ Practice Test
                    </div>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 mt-0.5">
                      Select Class, Stream, Course & Subject · Up to 50 MCQs with instant explanations
                    </p>
                  </div>
                </div>
                <span className="shrink-0 min-h-[36px] px-3.5 py-2 rounded-xl bg-[#3B82F6] text-white text-xs font-semibold group-hover:bg-[#2563EB] transition whitespace-nowrap">
                  Configure
                </span>
              </button>

              {/* 4 Quick-Action Study Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FEATURE_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleQuickCard(card)}
                    className="text-left rounded-2xl p-4 bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 hover:border-[#3B82F6]/50 transition flex items-start gap-3.5 cursor-pointer"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}
                    >
                      {card.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-[#0F172A] dark:text-white">
                        {card.title}
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-400 mt-1 leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Visual & Interactive Starter Shortcuts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveFeature("general");
                    setInputText("Create a Mind Map on ");
                    textareaRef.current?.focus();
                  }}
                  className="text-left px-3.5 py-3 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 hover:border-[#06B6D4]/60 transition flex items-center gap-2.5 cursor-pointer"
                >
                  <GitFork className="w-4 h-4 text-[#06B6D4] shrink-0" />
                  <span className="text-xs font-semibold truncate">Draw a Mind Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFeature("general");
                    setInputText("Generate a labelled diagram of ");
                    textareaRef.current?.focus();
                  }}
                  className="text-left px-3.5 py-3 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 hover:border-[#3B82F6]/60 transition flex items-center gap-2.5 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-[#3B82F6] shrink-0" />
                  <span className="text-xs font-semibold truncate">Generate Study Diagram</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFeature("general");
                    setInputText("Create a 7-day study timetable for ");
                    textareaRef.current?.focus();
                  }}
                  className="text-left px-3.5 py-3 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 hover:border-[#6366F1]/60 transition flex items-center gap-2.5 cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4 text-[#6366F1] shrink-0" />
                  <span className="text-xs font-semibold truncate">Build Study Schedule</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5 pb-4">
              {session.messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLastAssistant =
                  !isUser && idx === session.messages.length - 1;
                const thoughtExpanded = !!expandedThoughts[msg.id];
                const hasRichArtifact = Boolean(
                  msg.mindMap || msg.diagram || msg.schedule || msg.mcqLaunch
                );

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col min-w-0 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {isUser ? (
                      editingMsgId === msg.id ? (
                        <div className="w-full max-w-[92%] sm:max-w-[82%] rounded-3xl p-3.5 bg-white dark:bg-[#131A2A] border-2 border-[#3B82F6] shadow-sm space-y-2.5">
                          <textarea
                            rows={3}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSaveEditedMessage(msg.id);
                              } else if (e.key === "Escape") {
                                setEditingMsgId(null);
                                setEditingText("");
                              }
                            }}
                            autoFocus
                            className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#06B6D4] resize-y"
                            placeholder="Edit your question..."
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(null);
                                setEditingText("");
                              }}
                              className="min-h-[34px] px-3 rounded-xl text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditedMessage(msg.id)}
                              disabled={!editingText.trim()}
                              className="min-h-[34px] px-3.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                            >
                              Save & Submit
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-1 max-w-[88%] sm:max-w-[78%] group">
                          <div className="rounded-3xl rounded-tr-lg px-4 py-3 bg-[#3B82F6] text-white shadow-xs">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-2 mb-2.5">
                                {msg.attachments.map((att) =>
                                  att.mimeType.startsWith("image/") ? (
                                    <img
                                      key={att.id}
                                      src={att.data}
                                      alt={att.name}
                                      className="max-h-44 rounded-xl object-cover border border-white/20"
                                    />
                                  ) : (
                                    <div
                                      key={att.id}
                                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/15 text-xs font-medium"
                                    >
                                      <FileText className="w-4 h-4 shrink-0" />
                                      <span className="truncate max-w-[180px]">
                                        {att.name}
                                      </span>
                                    </div>
                                  )
                                )}
                              </div>
                            )}
                            {msg.content && (
                              <p className="text-[15px] whitespace-pre-wrap leading-relaxed">
                                {msg.content}
                              </p>
                            )}
                          </div>
                          {msg.content && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium text-[#475569] dark:text-slate-400 hover:text-[#3B82F6] dark:hover:text-[#38BDF8] hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer"
                              aria-label="Edit message"
                              title="Edit message & regenerate response"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="w-full min-w-0 overflow-hidden rounded-3xl px-4 py-4 sm:px-5 bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 space-y-3">
                        {/* Optional Deep Reasoning Trace */}
                        {msg.thought && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedThoughts((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="flex items-center gap-1.5 text-xs font-medium text-[#06B6D4] hover:underline cursor-pointer"
                            >
                              {thoughtExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              <span>Deep Reasoning Notes</span>
                            </button>
                            {thoughtExpanded && (
                              <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-xs text-[#475569] dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
                                {msg.thought}
                              </div>
                            )}
                          </div>
                        )}

                        {msg.content ? (
                          <MarkdownRenderer content={msg.content} />
                        ) : isStreaming && isLastAssistant ? (
                          <div className="flex items-center gap-2 text-sm text-slate-400 py-1">
                            <span className="inline-block w-2 h-2 rounded-full bg-[#06B6D4] animate-ping" />
                            <span>
                              {activityStatus ||
                                (settings.aiMode === "deep"
                                  ? "Thinking deeply..."
                                  : "Writing solution...")}
                            </span>
                          </div>
                        ) : null}

                        {/* Interactive Mind Map Artifact */}
                        {msg.mindMap && <MindMapViewer data={msg.mindMap} />}

                        {/* Interactive Educational Diagram Artifact */}
                        {msg.diagram && <DiagramViewer diagram={msg.diagram} />}

                        {/* Interactive Schedule Artifact with 1-Tap Save */}
                        {msg.schedule && (
                          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-display text-sm font-bold">
                                  {msg.schedule.planTitle}
                                </div>
                                {msg.schedule.strategyTip && (
                                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                                    {msg.schedule.strategyTip}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onSaveScheduleToPlanner(msg.id, msg.schedule!)
                                }
                                disabled={msg.schedule.saved}
                                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                                  msg.schedule.saved
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : "bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white hover:opacity-95"
                                }`}
                              >
                                {msg.schedule.saved ? (
                                  <>
                                    <CalendarCheck2 className="w-3.5 h-3.5" />
                                    <span>Saved to Timetable</span>
                                  </>
                                ) : (
                                  <>
                                    <CalendarDays className="w-3.5 h-3.5" />
                                    <span>Save to Smart Study Timetable</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 max-h-64 overflow-y-auto custom-scroll pr-1">
                              {msg.schedule.tasks.map((task) => (
                                <div
                                  key={task.id}
                                  className="py-2 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold truncate">
                                      {task.day} · {task.subject}
                                    </div>
                                    <div className="text-[#475569] dark:text-slate-400 truncate">
                                      {task.topic} ({task.timeSlot})
                                    </div>
                                  </div>
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3B82F6] tabular-nums shrink-0">
                                    <Clock className="w-3 h-3" />
                                    {task.durationMinutes}m
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Interactive MCQ Test Launch Card */}
                        {msg.mcqLaunch && (
                          <div className="rounded-2xl bg-gradient-to-r from-[#06B6D4]/10 via-[#3B82F6]/10 to-[#6366F1]/10 border border-[#3B82F6]/30 p-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold truncate">
                                {msg.mcqLaunch.testTitle}
                              </div>
                              <div className="text-xs text-[#475569] dark:text-slate-300 mt-0.5 tabular-nums">
                                {msg.mcqLaunch.questions.length} MCQs ·{" "}
                                {msg.mcqLaunch.difficulty} ·{" "}
                                {msg.mcqLaunch.classCourse}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onLaunchMCQFromChat(msg.mcqLaunch!)}
                              className="min-h-[40px] px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>
                                Start {msg.mcqLaunch.questions.length}-MCQ Quiz
                              </span>
                            </button>
                          </div>
                        )}

                        {/* Action Bar on Completed AI Responses */}
                        {(msg.content || hasRichArtifact) &&
                          !(isStreaming && isLastAssistant) && (
                            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2">
                              {msg.content && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyMessage(msg.id, msg.content)
                                    }
                                    className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                                  >
                                    {copiedMsgId === msg.id ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                                        <span className="text-emerald-500">
                                          Copied
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveToNotes(msg.id, msg.content)
                                    }
                                    className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                                  >
                                    {savedMsgIds[msg.id] ? (
                                      <>
                                        <BookmarkCheck className="w-3.5 h-3.5 text-[#06B6D4]" />
                                        <span className="text-[#06B6D4]">
                                          Saved to Notes
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <BookmarkPlus className="w-3.5 h-3.5" />
                                        <span>Save to Notes</span>
                                      </>
                                    )}
                                  </button>

                                  {speakingMsgId === msg.id ? (
                                    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cyan-500/10 border border-[#06B6D4]/30 text-[#06B6D4] dark:text-[#38BDF8]">
                                      <button
                                        type="button"
                                        onClick={handleTogglePauseResumeSpeech}
                                        className="min-h-[28px] px-1.5 rounded-lg hover:bg-cyan-500/15 flex items-center gap-1 text-xs font-semibold cursor-pointer"
                                        aria-label={isSpeechPaused ? "Resume reading" : "Pause reading"}
                                      >
                                        {isSpeechPaused ? (
                                          <Play className="w-3.5 h-3.5 fill-current" />
                                        ) : (
                                          <Pause className="w-3.5 h-3.5" />
                                        )}
                                        <span>{isSpeechPaused ? "Resume" : "Pause"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleStopSpeech}
                                        className="min-h-[28px] min-w-[28px] rounded-lg hover:bg-rose-500/15 text-rose-500 flex items-center justify-center cursor-pointer"
                                        aria-label="Stop reading aloud"
                                        title="Stop listening"
                                      >
                                        <Square className="w-3 h-3 fill-current" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleCycleSpeechRate}
                                        className="min-h-[28px] px-1.5 rounded-lg hover:bg-cyan-500/15 text-[11px] font-bold tabular-nums cursor-pointer"
                                        title="Change reading speed"
                                      >
                                        {speechRate}x
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleListenMessage(msg.id, msg.content)
                                      }
                                      className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                                      aria-label="Listen to answer"
                                      title="Listen to explanation aloud"
                                    >
                                      <Volume2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                                      <span>Listen</span>
                                    </button>
                                  )}
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  onOpenMCQModal(
                                    (
                                      msg.mindMap?.rootTitle ||
                                      msg.diagram?.title ||
                                      msg.content.split("\n")[0] ||
                                      ""
                                    )
                                      .replace(/^[#*\-\s]+/, "")
                                      .slice(0, 50)
                                  )
                                }
                                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#3B82F6] dark:text-[#38BDF8] hover:bg-blue-500/10 flex items-center gap-1.5 transition cursor-pointer ml-auto"
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                                <span>Quiz Me</span>
                              </button>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {(errorMessage || voiceError) && (
        <div className="shrink-0 mx-4 sm:mx-auto sm:w-full sm:max-w-3xl mb-2 px-3.5 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
          <span className="flex-1">{errorMessage || voiceError}</span>
          <div className="flex items-center gap-1 shrink-0">
            {errorMessage && onRetryLast && !isStreaming && (
              <button
                type="button"
                onClick={onRetryLast}
                className="px-2.5 py-1 rounded-lg bg-rose-500 text-white font-semibold flex items-center gap-1 hover:bg-rose-600 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearError();
                setVoiceError(null);
              }}
              className="p-1 hover:bg-rose-500/10 rounded-lg cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Docked Multimodal Chat Bar */}
      <div className="shrink-0 sticky bottom-0 z-30 px-3 sm:px-6 pb-safe pt-2 bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC] to-transparent dark:from-[#0B0F19] dark:via-[#0B0F19]">
        {/* Visual Listening Pulse Indicator or Friendly Mic Tooltip */}
        {(isListening || voiceTooltip) && (
          <div className="mx-auto w-full max-w-3xl mb-2 flex justify-center sm:justify-end">
            {isListening ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs font-semibold shadow-xs">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                </span>
                <span>Listening... Speak your question</span>
              </div>
            ) : (
              voiceTooltip && (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-slate-900 dark:bg-[#1E293B] text-white text-xs font-medium shadow-md border border-slate-700/80 max-w-md"
                >
                  <MicOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{voiceTooltip}</span>
                  <button
                    type="button"
                    onClick={() => setVoiceTooltip(null)}
                    className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close tooltip"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-3xl rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 shadow-sm p-2"
        >
          {/* Attachment Previews */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-2 pt-1 pb-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-1.5 pr-7"
                >
                  {att.mimeType.startsWith("image/") ? (
                    <img
                      src={att.data}
                      alt={att.name}
                      className="w-9 h-9 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <span className="text-xs font-medium max-w-[110px] truncate">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="absolute right-1 top-1 p-1 rounded-full text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Active Feature Indicator */}
          {activeFeature !== "general" && (
            <div className="flex items-center justify-between px-3 pt-1 pb-1.5 text-xs text-[#3B82F6] dark:text-[#38BDF8]">
              <span className="font-medium capitalize">
                Mode: {activeFeature === "homework" ? "Answer Writing Helper" : activeFeature}
              </span>
              <button
                type="button"
                onClick={() => setActiveFeature("general")}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}

          <div className="flex items-end gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-2xl text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
              aria-label="Attach image or PDF"
              title="Upload image or PDF"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-2xl text-[#06B6D4] dark:text-[#38BDF8] hover:bg-cyan-500/10 transition cursor-pointer shrink-0"
              aria-label="Open Live Doubt Camera"
              title="Live Camera Doubt Scanner"
            >
              <Camera className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                isListening
                  ? "Listening... speak your question"
                  : "Ask a doubt, request a 50-MCQ test, mind map, or scan a page..."
              }
              className="flex-1 min-h-[44px] max-h-[136px] py-2.5 px-2 bg-transparent text-sm sm:text-[15px] text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none resize-none leading-snug"
            />

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`relative min-h-[44px] min-w-[42px] flex items-center justify-center rounded-2xl transition cursor-pointer shrink-0 ${
                isListening
                  ? "bg-rose-500 text-white ring-4 ring-rose-500/30 animate-pulse"
                  : "text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              aria-label={isListening ? "Stop voice dictation" : "Start voice dictation"}
              title={isListening ? "Listening... Tap to stop" : "Voice to text"}
            >
              {isListening ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                handleStopSpeech();
                setVoiceTutorOpen(true);
              }}
              className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-2xl text-[#6366F1] dark:text-[#818CF8] hover:bg-indigo-500/10 transition cursor-pointer shrink-0"
              aria-label="Open Live Voice Tutor"
              title="Live Voice Tutor Mode"
            >
              <Headphones className="w-5 h-5" />
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm ring-2 ring-rose-500/25 active:scale-95 transition cursor-pointer shrink-0"
                aria-label="Stop generating"
                title="Stop generating response"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputText.trim() && attachments.length === 0}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white disabled:opacity-35 hover:opacity-95 active:scale-95 transition cursor-pointer shrink-0"
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Live Camera Scanner Modal */}
      <LiveCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptureSolve={(prompt, attachment) => {
          handleStopSpeech();
          onSendMessage(prompt, [attachment], "doubt");
        }}
      />

      {/* Live Voice Tutor Overlay */}
      <LiveVoiceTutorModal
        open={voiceTutorOpen}
        settings={settings}
        onClose={() => setVoiceTutorOpen(false)}
        onAppendVoiceTurn={onAppendVoiceTurn}
      />
    </div>
  );
};
