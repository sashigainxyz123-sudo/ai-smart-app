import React, { useState } from "react";
import {
  ArrowLeft,
  Award,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Search,
  Trash2,
} from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type { MCQTestResult, SavedNote } from "../types/study";

interface SavedLibraryViewProps {
  notes: SavedNote[];
  testResults: MCQTestResult[];
  onDeleteNote: (id: string) => void;
  onDeleteTestResult: (id: string) => void;
  onExplainWeakTopics: (weakTopics: string[], subject: string) => void;
  onBackToChat: () => void;
}

export const SavedLibraryView: React.FC<SavedLibraryViewProps> = ({
  notes,
  testResults,
  onDeleteNote,
  onDeleteTestResult,
  onExplainWeakTopics,
  onBackToChat,
}) => {
  const [tab, setTab] = useState<"notes" | "tests">("notes");
  const [search, setSearch] = useState("");
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);

  const filteredNotes = notes.filter((n) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q)
    );
  });

  const filteredTests = testResults.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.testTitle.toLowerCase().includes(q) ||
      t.config.subject.toLowerCase().includes(q) ||
      t.config.classCourse.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 py-5">
      <div className="mx-auto w-full max-w-4xl space-y-5 pb-8">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-[#131A2A] cursor-pointer"
            aria-label="Back to chat"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold">
              Saved Notes & Test History
            </h1>
            <p className="text-xs text-[#475569] dark:text-slate-400">
              Review lesson summaries and past MCQ test scorecards
            </p>
          </div>
        </div>

        {/* Segmented Control + Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 sm:w-72 shrink-0">
            <button
              type="button"
              onClick={() => setTab("notes")}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "notes"
                  ? "bg-white dark:bg-[#0B0F19] text-[#0F172A] dark:text-white shadow-xs"
                  : "text-[#475569] dark:text-slate-400"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Notes ({notes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("tests")}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "tests"
                  ? "bg-white dark:bg-[#0B0F19] text-[#0F172A] dark:text-white shadow-xs"
                  : "text-[#475569] dark:text-slate-400"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Tests ({testResults.length})</span>
            </button>
          </div>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "notes"
                  ? "Search saved study notes..."
                  : "Search past MCQ tests..."
              }
              className="w-full min-h-[46px] pl-10 pr-4 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        {/* Notes Tab */}
        {tab === "notes" && (
          <div className="space-y-3">
            {filteredNotes.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-[#475569] dark:text-slate-400">
                No saved notes yet. Tap <strong>Save to Notes</strong> on any AI lesson summary or solution to store it here.
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isExpanded = expandedNoteId === note.id;
                return (
                  <div
                    key={note.id}
                    className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNoteId(isExpanded ? null : note.id)
                        }
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="font-display text-base font-bold truncate">
                          {note.title}
                        </div>
                        <div className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                          {note.subject} ·{" "}
                          {new Date(note.createdAt).toLocaleDateString()}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNoteId(isExpanded ? null : note.id)
                          }
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label={isExpanded ? "Collapse note" : "Expand note"}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                          aria-label="Delete note"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <MarkdownRenderer content={note.content} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* MCQ Scorecards Tab */}
        {tab === "tests" && (
          <div className="space-y-3">
            {filteredTests.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-[#475569] dark:text-slate-400">
                No completed MCQ tests yet. Create a practice test from the Home screen to track your progress.
              </div>
            ) : (
              filteredTests.map((result) => {
                const accuracy = Math.round(
                  (result.score / Math.max(1, result.total)) * 100
                );
                const isExpanded = expandedTestId === result.id;

                return (
                  <div
                    key={result.id}
                    className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold truncate">
                          {result.testTitle}
                        </div>
                        <div className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                          {result.config.classCourse} · {result.config.subject} ·{" "}
                          {result.config.difficulty} ·{" "}
                          {new Date(result.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="font-display text-lg font-bold tabular-nums text-[#3B82F6]">
                            {accuracy}%
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {result.score}/{result.total}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTestId(isExpanded ? null : result.id)
                          }
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="Toggle scorecard details"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTestResult(result.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                          aria-label="Delete test result"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {result.weakTopics.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs text-amber-500 font-medium">
                          Weak topics: {result.weakTopics.join(", ")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onExplainWeakTopics(
                              result.weakTopics,
                              result.config.subject
                            )
                          }
                          className="text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Explain in Chat →
                        </button>
                      </div>
                    )}

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                        {result.questions.map((q, qIdx) => {
                          const userAns = result.answers[qIdx];
                          const isCorrect = userAns === q.correctIndex;
                          return (
                            <div
                              key={q.id}
                              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold tabular-nums">
                                  Q{qIdx + 1} · {q.subtopic}
                                </span>
                                <span
                                  className={`font-semibold ${
                                    isCorrect
                                      ? "text-emerald-500"
                                      : "text-rose-500"
                                  }`}
                                >
                                  {isCorrect
                                    ? "Correct"
                                    : userAns === undefined
                                    ? "Skipped"
                                    : "Incorrect"}
                                </span>
                              </div>
                              <MarkdownRenderer content={q.question} className="text-sm" />
                              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                                Correct Answer: {q.options[q.correctIndex]}
                              </div>
                              <MarkdownRenderer
                                content={q.explanation}
                                className="text-xs text-[#475569] dark:text-slate-400"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
