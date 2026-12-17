import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Grid,
  MessageSquarePlus,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type {
  MCQConfig,
  MCQQuestion,
  MCQTestResult,
} from "../types/study";

interface MCQQuizRunnerProps {
  testTitle: string;
  config: MCQConfig;
  questions: MCQQuestion[];
  onFinishTest: (result: MCQTestResult) => void;
  onAskWeakTopics: (weakTopics: string[], subject: string) => void;
  onExit: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

/**
 * Strips stray \text{...} wrappers, unwraps non-formula $...$ around plain words/currency/percentages,
 * and cleans escaped \% while preserving genuine KaTeX equations.
 */
export function cleanMathText(raw: string): string {
  if (!raw) return "";
  let text = String(raw);

  // Convert \( ... \) to $ ... $ first so math segments are unified
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => `$${inner.trim()}$`);

  // Inspect $...$ segments: unwrap plain text/currency/percentage expressions; keep real formulas
  text = text.replace(/(?<!\$)\$([^$\n]+?)\$(?!\$)/g, (full, inner: string) => {
    const unwrappedTextMacros = inner
      .replace(/\\(?:text|mathrm|textbf|textit)\{([^{}]*)\}/g, "$1")
      .replace(/\\%/g, "%")
      .replace(/\\,/g, " ")
      .replace(/\\ /g, " ")
      .trim();

    const hasRealMath =
      /\\(?:frac|sqrt|sum|prod|int|lim|sin|cos|tan|log|ln|alpha|beta|gamma|theta|pi|sigma|Delta|times|div|pm|leq|geq|neq|approx|infty|cdot|vec|bar|hat|begin|end)\b|[^{}^_\\][\^_][^{}\s]|[\^_]\{/.test(
        inner
      );

    if (!hasRealMath) {
      return unwrappedTextMacros;
    }

    // Genuine math expression: keep delimiters and escape any bare % for KaTeX safety
    return `$${inner.replace(/(?<!\\)%/g, "\\%")}$`;
  });

  // Clean stray \text{...} / \mathrm{...} / \textbf{...} and escaped \% outside math delimiters
  const segments = text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // keep real math intact
      let plain = seg;
      for (let pass = 0; pass < 3; pass++) {
        plain = plain
          .replace(/\\(?:text|mathrm|textit)\{([^{}]*)\}/g, "$1")
          .replace(/\\textbf\{([^{}]*)\}/g, "**$1**");
      }
      return plain
        .replace(/\\%/g, "%")
        .replace(/\\times\b/g, "×")
        .replace(/\\div\b/g, "÷")
        .replace(/\s{2,}/g, " ");
    })
    .join("")
    .trim();
}

export const MCQQuizRunner: React.FC<MCQQuizRunnerProps> = ({
  testTitle,
  config,
  questions,
  onFinishTest,
  onAskWeakTopics,
  onExit,
}) => {
  const totalSeconds = questions.length * 60; // 1 min per question
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [submitted, setSubmitted] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [reviewingSolutions, setReviewingSolutions] = useState(false);

  const currentQuestion = questions[currentIndex];
  const selectedOption = answers[currentIndex];

  useEffect(() => {
    if (submitted) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [submitted]);

  const computeAndSubmit = (autoTriggered = false) => {
    if (submitted) return;
    let score = 0;
    const topicMissCount: Record<string, number> = {};

    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) {
        score += 1;
      } else {
        const sub = q.subtopic || config.subject;
        topicMissCount[sub] = (topicMissCount[sub] || 0) + 1;
      }
    });

    const weakTopics = Object.entries(topicMissCount)
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic);

    const timeSpentSeconds = Math.max(1, totalSeconds - secondsLeft);
    setSubmitted(true);
    setShowPalette(false);

    const result: MCQTestResult = {
      id: `quiz-${Date.now()}`,
      testTitle: testTitle || `${config.subject} Practice Test`,
      config,
      questions,
      answers,
      score,
      total: questions.length,
      timeSpentSeconds: autoTriggered ? totalSeconds : timeSpentSeconds,
      weakTopics,
      createdAt: Date.now(),
    };
    onFinishTest(result);
  };

  useEffect(() => {
    if (secondsLeft === 0 && !submitted) {
      computeAndSubmit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, submitted]);

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const scoreSummary = useMemo(() => {
    let score = 0;
    const topicMisses: Record<string, number> = {};
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) {
        score += 1;
      } else {
        const sub = q.subtopic || config.subject;
        topicMisses[sub] = (topicMisses[sub] || 0) + 1;
      }
    });
    const weakTopics = Object.entries(topicMisses)
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);
    const accuracy = Math.round((score / Math.max(1, questions.length)) * 100);
    return { score, accuracy, weakTopics };
  }, [answers, config.subject, questions]);

  const handleSelectOption = (optionIdx: number) => {
    if (submitted) return;
    if (config.evalMode === "instant" && selectedOption !== undefined) {
      return; // Lock answer once evaluated in instant mode
    }
    setAnswers((prev) => ({ ...prev, [currentIndex]: optionIdx }));
  };

  const showExplanationCard =
    submitted ||
    (config.evalMode === "instant" && selectedOption !== undefined);

  // Scorecard Screen after submission (unless reviewing individual questions)
  if (submitted && !reviewingSolutions) {
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 py-6">
        <div className="mx-auto w-full max-w-2xl space-y-5 animate-fade-up">
          <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 text-center">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              {config.classCourse} · {config.subject}
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold">{testTitle}</h2>

            <div className="mt-6 flex items-center justify-center">
              <div className="w-32 h-32 rounded-full border-8 border-[#3B82F6]/20 flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F19]">
                <span className="font-display text-3xl font-bold tabular-nums text-[#3B82F6]">
                  {scoreSummary.accuracy}%
                </span>
                <span className="text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                  {scoreSummary.score} / {questions.length}
                </span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] p-3 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-[#475569] dark:text-slate-400">Correct</div>
                <div className="font-display text-lg font-bold text-emerald-500 tabular-nums">
                  {scoreSummary.score}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] p-3 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-[#475569] dark:text-slate-400">Attempted</div>
                <div className="font-display text-lg font-bold tabular-nums">
                  {answeredCount}/{questions.length}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] p-3 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-[#475569] dark:text-slate-400">Time</div>
                <div className="font-display text-lg font-bold tabular-nums">
                  {formatTime(Math.max(1, totalSeconds - secondsLeft))}
                </div>
              </div>
            </div>
          </div>

          {/* Weak Topics Breakdown */}
          <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              {scoreSummary.weakTopics.length > 0 ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Topics to Strengthen</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>All Topics Mastered</span>
                </>
              )}
            </h3>

            {scoreSummary.weakTopics.length > 0 ? (
              <>
                <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
                  You missed questions in these areas. Review the option explanations or ask AI Smart Study to revise them with you.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {scoreSummary.weakTopics.map((topic) => (
                    <span
                      key={topic}
                      className="text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 px-3 py-1.5 rounded-xl"
                    >
                      {cleanMathText(topic)}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskWeakTopics(scoreSummary.weakTopics, config.subject)
                  }
                  className="mt-4 w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>Teach Me These Weak Topics</span>
                </button>
              </>
            ) : (
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
                Outstanding accuracy! Every subtopic in this test was answered correctly.
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setReviewingSolutions(true);
              }}
              className="flex-1 min-h-[48px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
            >
              Review All Option Explanations
            </button>
            <button
              type="button"
              onClick={onExit}
              className="flex-1 min-h-[48px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2A] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Back to Study Chat</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Quiz Subheader */}
      <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#131A2A]/80 backdrop-blur-md">
        <div className="mx-auto max-w-3xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (reviewingSolutions) {
                  setReviewingSolutions(false);
                } else {
                  onExit();
                }
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Exit quiz"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{testTitle}</div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400 tabular-nums">
                Question {currentIndex + 1} of {questions.length} ·{" "}
                {cleanMathText(currentQuestion?.subtopic || config.subject)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!submitted && (
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-mono text-xs font-semibold tabular-nums ${
                  secondsLeft <= 60
                    ? "bg-rose-500/12 text-rose-500"
                    : "bg-slate-100 dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-200"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTime(secondsLeft)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowPalette(true)}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Palette</span>
            </button>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="mx-auto max-w-3xl mt-2 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Question Card Scroll Area */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 py-5">
        <div className="mx-auto w-full max-w-3xl space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold text-[#3B82F6] tabular-nums">
                Q{currentIndex + 1}.
              </span>
              {!submitted && (
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({
                      ...prev,
                      [currentIndex]: !prev[currentIndex],
                    }))
                  }
                  className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition cursor-pointer ${
                    flagged[currentIndex]
                      ? "border-amber-500/50 bg-amber-500/10 text-amber-500"
                      : "border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{flagged[currentIndex] ? "Marked" : "Mark"}</span>
                </button>
              )}
            </div>

            <MarkdownRenderer
              content={cleanMathText(currentQuestion?.question || "")}
              className="font-medium text-[#0F172A] dark:text-white [&_p]:m-0"
            />

            {/* Options */}
            <div className="mt-5 space-y-2.5">
              {(currentQuestion?.options || []).map((opt, optIdx) => {
                const isSelected = selectedOption === optIdx;
                const isCorrect = optIdx === currentQuestion.correctIndex;

                let cardStyle =
                  "bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 hover:border-[#06B6D4]/60";
                if (showExplanationCard) {
                  if (isCorrect) {
                    cardStyle =
                      "bg-emerald-500/10 border-2 border-emerald-500 text-[#0F172A] dark:text-white shadow-[0_0_14px_rgba(16,185,129,0.18)]";
                  } else if (isSelected && !isCorrect) {
                    cardStyle =
                      "bg-rose-500/10 border-2 border-rose-500 text-[#0F172A] dark:text-white shadow-[0_0_14px_rgba(244,63,94,0.18)]";
                  }
                } else if (isSelected) {
                  cardStyle =
                    "bg-gradient-to-r from-[#06B6D4]/12 to-[#3B82F6]/12 border-2 border-[#06B6D4] ring-2 ring-[#06B6D4]/30 shadow-[0_0_18px_rgba(6,182,212,0.28)] text-[#0F172A] dark:text-white";
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`w-full min-h-[52px] p-3.5 rounded-2xl text-left flex items-start gap-3 transition-all cursor-pointer ${cardStyle}`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition ${
                        showExplanationCard && isCorrect
                          ? "bg-emerald-500 text-white"
                          : showExplanationCard && isSelected && !isCorrect
                          ? "bg-rose-500 text-white"
                          : isSelected
                          ? "bg-gradient-to-br from-[#06B6D4] to-[#3B82F6] text-white shadow-sm"
                          : "bg-slate-200/80 dark:bg-slate-800 text-[#475569] dark:text-slate-300"
                      }`}
                    >
                      {OPTION_LETTERS[optIdx]}
                    </span>
                    <div className="flex-1 min-w-0 text-sm">
                      <MarkdownRenderer
                        content={cleanMathText(opt)}
                        className="text-sm [&_p]:m-0"
                      />
                    </div>
                    {showExplanationCard && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    )}
                    {showExplanationCard && isSelected && !isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Option-by-Option AI Explanation */}
          {showExplanationCard && currentQuestion && (
            <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 space-y-3 animate-fade-up">
              <div className="text-xs font-semibold text-[#06B6D4]">
                Detailed AI Explanation
              </div>
              <MarkdownRenderer
                content={cleanMathText(currentQuestion.explanation)}
                className="text-sm text-[#0F172A] dark:text-slate-200"
              />

              {Array.isArray(currentQuestion.optionExplanations) &&
                currentQuestion.optionExplanations.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                      Option-by-Option Breakdown
                    </div>
                    {currentQuestion.optionExplanations.map((exp, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl text-xs leading-relaxed border ${
                          idx === currentQuestion.correctIndex
                            ? "bg-emerald-500/8 border-emerald-500/30"
                            : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="font-bold mb-1">
                          Option {OPTION_LETTERS[idx]}:
                        </div>
                        <MarkdownRenderer
                          content={cleanMathText(exp)}
                          className="text-xs [&_p]:m-0"
                        />
                      </div>
                    ))}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="shrink-0 px-4 sm:px-6 py-3 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2A]">
        <div className="mx-auto max-w-3xl flex items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="min-h-[46px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          {!submitted && (
            <button
              type="button"
              onClick={() => computeAndSubmit(false)}
              className="min-h-[46px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              Submit Test
            </button>
          )}

          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
              }
              className="min-h-[46px] px-4 rounded-2xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!submitted) {
                  computeAndSubmit(false);
                } else {
                  setReviewingSolutions(false);
                }
              }}
              className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold cursor-pointer"
            >
              {submitted ? "View Scorecard" : "Finish"}
            </button>
          )}
        </div>
      </div>

      {/* Question Palette Modal */}
      {showPalette && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 animate-sheet-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold">
                Question Palette
              </h3>
              <button
                type="button"
                onClick={() => setShowPalette(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close palette"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2 mb-4 max-h-[52dvh] overflow-y-auto custom-scroll pr-1">
              {questions.map((_, idx) => {
                const isAnswered = answers[idx] !== undefined;
                const isFlagged = flagged[idx];
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowPalette(false);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-bold tabular-nums border transition cursor-pointer ${
                      isCurrent
                        ? "ring-2 ring-[#06B6D4] border-[#06B6D4]"
                        : ""
                    } ${
                      isFlagged
                        ? "bg-amber-500/15 border-amber-500 text-amber-500"
                        : isAnswered
                        ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs text-[#475569] dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>Answered: {Object.keys(answers).length}</span>
              <span>Marked: {Object.values(flagged).filter(Boolean).length}</span>
              <span>
                Remaining: {questions.length - Object.keys(answers).length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
