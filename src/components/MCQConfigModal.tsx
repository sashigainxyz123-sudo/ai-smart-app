import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, Sparkles, X } from "lucide-react";
import {
  type AcademicStream,
  CLASS_LEVEL_OPTIONS,
  type ClassLevelOption,
  COURSE_BOARD_OPTIONS,
  CURRICULUM_CATALOG,
  type CourseBoardOption,
  DEFAULT_EDUCATION_BOARD,
  OTHER_STATE_BOARD_PREFIX,
  STREAM_OPTIONS,
  searchCurriculum,
  searchEducationBoards,
} from "../data/curriculum";
import type {
  MCQConfig,
  QuestionSource,
  QuizDifficulty,
} from "../types/study";
import { BoardSelector } from "./BoardSelector";

interface MCQConfigModalProps {
  open: boolean;
  defaultClassCourse: string;
  defaultEducationBoard?: string;
  initialTopic?: string;
  isGenerating: boolean;
  error: string | null;
  onClose: () => void;
  onGenerate: (config: MCQConfig) => void;
}

const SOURCES: QuestionSource[] = [
  "NCERT / Textbook",
  "Previous Year Questions (PYQs)",
  "Reference Books",
  "Mixed All Sources",
];

const COUNTS: (5 | 10 | 15 | 20 | 30 | 50)[] = [5, 10, 15, 20, 30, 50];
const DIFFICULTIES: QuizDifficulty[] = ["Easy", "Medium", "Hard", "Exam-Level"];

export const MCQConfigModal: React.FC<MCQConfigModalProps> = ({
  open,
  defaultClassCourse,
  defaultEducationBoard = DEFAULT_EDUCATION_BOARD,
  initialTopic = "",
  isGenerating,
  error,
  onClose,
  onGenerate,
}) => {
  const initialCat =
    CURRICULUM_CATALOG.find((c) => c.label === defaultClassCourse) ||
    CURRICULUM_CATALOG.find((c) => c.id === "class-12-commerce") ||
    CURRICULUM_CATALOG[2];

  const [universalQuery, setUniversalQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [selectedClassLevel, setSelectedClassLevel] = useState<
    Exclude<ClassLevelOption, "All Levels">
  >(initialCat.classLevel);
  const [selectedStream, setSelectedStream] = useState<AcademicStream>(
    initialCat.streams[0] || "All Streams"
  );
  const [selectedCourseBoard, setSelectedCourseBoard] =
    useState<CourseBoardOption>(initialCat.courseBoard);
  const [selectedEducationBoard, setSelectedEducationBoard] = useState<string>(
    defaultEducationBoard || DEFAULT_EDUCATION_BOARD
  );
  const [selectedClassId, setSelectedClassId] = useState(initialCat.id);
  const [selectedSubject, setSelectedSubject] = useState(initialCat.subjects[0]);

  const [subjectSearch, setSubjectSearch] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [source, setSource] = useState<QuestionSource>("Mixed All Sources");
  const [count, setCount] = useState<5 | 10 | 15 | 20 | 30 | 50>(10);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("Medium");
  const [evalMode, setEvalMode] = useState<"instant" | "exam">("instant");

  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const matchedCat =
      CURRICULUM_CATALOG.find((c) => c.label === defaultClassCourse) ||
      CURRICULUM_CATALOG.find((c) => c.id === "class-12-commerce") ||
      CURRICULUM_CATALOG[2];

    setSelectedClassLevel(matchedCat.classLevel);
    setSelectedStream(matchedCat.streams[0] || "All Streams");
    setSelectedCourseBoard(matchedCat.courseBoard);
    setSelectedEducationBoard(defaultEducationBoard || DEFAULT_EDUCATION_BOARD);
    setSelectedClassId(matchedCat.id);
    setSelectedSubject(matchedCat.subjects[0]);
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [open, defaultClassCourse, defaultEducationBoard, initialTopic]);

  // Courses/Categories matching current Class Level & Stream
  const matchingCatalogItems = useMemo(() => {
    const byLevel = CURRICULUM_CATALOG.filter(
      (c) => c.classLevel === selectedClassLevel
    );
    const byStream =
      selectedStream === "All Streams"
        ? byLevel
        : byLevel.filter((c) => c.streams.includes(selectedStream));
    if (byStream.length > 0) return byStream;
    if (byLevel.length > 0) return byLevel;
    return CURRICULUM_CATALOG;
  }, [selectedClassLevel, selectedStream]);

  // Available Course / Board options relevant to the selected Class Level & Stream
  const visibleCourseBoards = useMemo(() => {
    const boards = new Set<CourseBoardOption>();
    for (const c of matchingCatalogItems) {
      boards.add(c.courseBoard);
      if (c.group === "School (Class 6–12)") {
        boards.add("CBSE");
        boards.add("ICSE / ISC");
        boards.add("NIOS");
        boards.add("State Board");
      }
    }
    return COURSE_BOARD_OPTIONS.filter((b) => boards.has(b));
  }, [matchingCatalogItems]);

  const activeCategory = useMemo(() => {
    const exact = matchingCatalogItems.find(
      (c) => c.id === selectedClassId
    );
    if (exact) return exact;
    const byBoard = matchingCatalogItems.find(
      (c) =>
        c.courseBoard === selectedCourseBoard ||
        (selectedCourseBoard === "State Board" &&
          c.group === "School (Class 6–12)")
    );
    return byBoard || matchingCatalogItems[0] || CURRICULUM_CATALOG[0];
  }, [matchingCatalogItems, selectedClassId, selectedCourseBoard]);

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return activeCategory.subjects;
    return activeCategory.subjects.filter((s) => s.toLowerCase().includes(q));
  }, [activeCategory, subjectSearch]);

  const universalHits = useMemo(
    () => searchCurriculum(universalQuery, "All Streams", "", "All Levels"),
    [universalQuery]
  );

  const matchingBoards = useMemo(
    () =>
      universalQuery.trim()
        ? searchEducationBoards(universalQuery).slice(0, 8)
        : [],
    [universalQuery]
  );

  if (!open) return null;

  const syncSubjectForCategory = (catId: string) => {
    const cat = CURRICULUM_CATALOG.find((c) => c.id === catId);
    if (cat && !cat.subjects.includes(selectedSubject)) {
      setSelectedSubject(cat.subjects[0]);
    }
  };

  const handleSelectClassLevel = (
    level: Exclude<ClassLevelOption, "All Levels">
  ) => {
    setSelectedClassLevel(level);
    const levelMatches = CURRICULUM_CATALOG.filter((c) => c.classLevel === level);
    const withStream =
      selectedStream === "All Streams"
        ? levelMatches
        : levelMatches.filter((c) => c.streams.includes(selectedStream));
    const target = withStream[0] || levelMatches[0];
    if (target) {
      setSelectedClassId(target.id);
      setSelectedCourseBoard(target.courseBoard);
      if (withStream.length === 0 && target.streams[0]) {
        setSelectedStream(target.streams[0]);
      }
      setSelectedSubject(target.subjects[0]);
    }
  };

  const handleSelectStream = (stream: AcademicStream) => {
    setSelectedStream(stream);
    if (stream === "All Streams") return;
    const bothMatch = CURRICULUM_CATALOG.find(
      (c) => c.classLevel === selectedClassLevel && c.streams.includes(stream)
    );
    const anyMatch = CURRICULUM_CATALOG.find((c) => c.streams.includes(stream));
    const target = bothMatch || anyMatch;
    if (target) {
      setSelectedClassLevel(target.classLevel);
      setSelectedClassId(target.id);
      setSelectedCourseBoard(target.courseBoard);
      setSelectedSubject(target.subjects[0]);
    }
  };

  const handleSelectCourseBoard = (board: CourseBoardOption) => {
    setSelectedCourseBoard(board);
    const isSchoolBoardAlias =
      board === "State Board" || board === "ICSE / ISC" || board === "NIOS";
    const match =
      CURRICULUM_CATALOG.find(
        (c) =>
          c.classLevel === selectedClassLevel &&
          (selectedStream === "All Streams" ||
            c.streams.includes(selectedStream)) &&
          (c.courseBoard === board ||
            (isSchoolBoardAlias && c.group === "School (Class 6–12)"))
      ) ||
      CURRICULUM_CATALOG.find(
        (c) =>
          c.courseBoard === board ||
          (isSchoolBoardAlias && c.group === "School (Class 6–12)")
      );
    if (match) {
      setSelectedClassLevel(match.classLevel);
      setSelectedClassId(match.id);
      if (!match.streams.includes(selectedStream) && selectedStream !== "All Streams") {
        setSelectedStream(match.streams[0]);
      }
      syncSubjectForCategory(match.id);
    }

    if (board === "CBSE") {
      setSelectedEducationBoard(DEFAULT_EDUCATION_BOARD);
    } else if (board === "ICSE / ISC") {
      setSelectedEducationBoard("ICSE / ISC (CISCE)");
    } else if (board === "NIOS") {
      setSelectedEducationBoard("NIOS (National Institute of Open Schooling)");
    } else if (board === "State Board") {
      setSelectedEducationBoard((prev) =>
        prev.includes("CBSE") || prev.includes("ICSE") || prev.includes("NIOS")
          ? "Assam Board (SEBA / ASSEB / AHSEC)"
          : prev
      );
    } else if (board === "ICAI / CA") {
      setSelectedEducationBoard("ICAI / CA (Foundation / Inter / Final)");
    } else if (
      ["CUET", "JEE", "NEET", "UPSC", "SSC", "Banking"].includes(board)
    ) {
      const found = searchEducationBoards(board)[0];
      if (found) setSelectedEducationBoard(found.label);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;
    const effectiveBoard = selectedEducationBoard || selectedCourseBoard;
    const composedCourse = `${selectedClassLevel} · ${effectiveBoard}${
      selectedStream !== "All Streams" ? ` (${selectedStream})` : ""
    }`;
    onGenerate({
      classLevel: selectedClassLevel,
      stream: selectedStream,
      courseBoard: effectiveBoard,
      classCourse: composedCourse,
      subject: selectedSubject || activeCategory.subjects[0],
      topic: topic.trim(),
      source,
      count,
      difficulty,
      evalMode,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create MCQ Practice Test"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 animate-sheet-up">
        {/* Header + Universal Top Search Bar with Unclipped Dropdown */}
        <div
          ref={searchContainerRef}
          className="relative z-30 px-5 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold">
                Create MCQ Practice Test
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Select Class, Stream, Course/Board & Subject — up to 50 MCQs
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isGenerating}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close MCQ configurator"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Universal Live Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#06B6D4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={universalQuery}
              onFocus={() => setDropdownOpen(true)}
              onClick={() => setDropdownOpen(true)}
              onChange={(e) => {
                setUniversalQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search Stream, Course, Class, Board, or Subject (e.g. Class 12 Commerce, CA, NEET)..."
              className="w-full min-h-[46px] pl-10 pr-24 py-2 rounded-2xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {universalQuery && (
                <button
                  type="button"
                  onClick={() => setUniversalQuery("")}
                  className="px-2 py-1 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Toggle search dropdown"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    dropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Live Clickable Dropdown */}
            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-[#131A2A]/90">
                  <span className="text-[11px] font-semibold text-[#3B82F6] dark:text-[#38BDF8]">
                    Tap any Stream, Class, Course, or Subject to auto-fill
                  </span>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(false)}
                    className="text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto custom-scroll divide-y divide-slate-100 dark:divide-slate-800">
                  {matchingBoards.map((boardItem) => (
                    <button
                      key={`board-${boardItem.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedEducationBoard(
                          boardItem.id === "other-state-board"
                            ? OTHER_STATE_BOARD_PREFIX
                            : boardItem.label
                        );
                        if (boardItem.category === "State Board") {
                          setSelectedCourseBoard("State Board");
                        } else if (boardItem.id === "icse-isc") {
                          setSelectedCourseBoard("ICSE / ISC");
                        } else if (boardItem.id === "nios") {
                          setSelectedCourseBoard("NIOS");
                        } else if (boardItem.id === "cbse") {
                          setSelectedCourseBoard("CBSE");
                        }
                        setUniversalQuery("");
                        setDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#131A2A] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold truncate">
                          {boardItem.label}
                        </div>
                        <div className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                          {boardItem.category} · Tap to apply board
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#06B6D4] shrink-0">
                        Board
                      </span>
                    </button>
                  ))}

                  {universalHits.map((hit, idx) => {
                    const isSelected =
                      hit.classId === activeCategory.id &&
                      (hit.type !== "subject" || hit.subject === selectedSubject);
                    return (
                      <button
                        key={`${hit.type}-${hit.classId}-${hit.subject}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedClassLevel(hit.classLevel);
                          setSelectedStream(hit.streamTag);
                          setSelectedCourseBoard(hit.courseBoard);
                          setSelectedClassId(hit.classId);
                          setSelectedSubject(hit.subject);
                          setUniversalQuery("");
                          setDropdownOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#131A2A] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold truncate">
                            {hit.type === "stream"
                              ? `${hit.streamTag} Stream`
                              : hit.type === "classLevel"
                              ? hit.classLevel
                              : hit.type === "course"
                              ? hit.classLabel
                              : hit.subject}
                          </div>
                          <div className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                            {hit.type === "stream"
                              ? `Auto-select ${hit.classLevel} · ${hit.courseBoard}`
                              : hit.type === "classLevel"
                              ? `${hit.courseBoard} · ${hit.streamTag}`
                              : hit.type === "course"
                              ? `${hit.classLevel} · ${hit.streamTag}`
                              : `${hit.classLabel} · ${hit.streamTag}`}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#3B82F6] shrink-0 flex items-center gap-1">
                          {isSelected ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Active</span>
                            </>
                          ) : hit.type === "stream" ? (
                            "Stream"
                          ) : hit.type === "classLevel" ? (
                            "Class"
                          ) : hit.type === "course" ? (
                            "Course"
                          ) : (
                            "Subject"
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {universalQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setTopic(universalQuery.trim());
                        setUniversalQuery("");
                        setDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left bg-cyan-500/8 hover:bg-cyan-500/15 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#06B6D4] truncate">
                          Use &ldquo;{universalQuery.trim()}&rdquo; as custom Chapter / Topic
                        </div>
                        <div className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                          {selectedClassLevel} · {selectedCourseBoard} · {selectedSubject}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#06B6D4] shrink-0">
                        Apply
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable 6-Step Selector Form */}
        <form
          onSubmit={handleSubmit}
          onClick={() => {
            if (dropdownOpen) setDropdownOpen(false);
          }}
          className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5"
        >
          {/* 1. Class / Level */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
              1. Class / Level
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CLASS_LEVEL_OPTIONS.map((lvl) => {
                const active = selectedClassLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSelectClassLevel(lvl)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Stream */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
              2. Stream
            </label>
            <div className="flex flex-wrap gap-1.5">
              {STREAM_OPTIONS.map((stream) => {
                const active = selectedStream === stream;
                return (
                  <button
                    key={stream}
                    type="button"
                    onClick={() => handleSelectStream(stream)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#06B6D4] border-[#06B6D4] text-white"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    {stream}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Course / Board */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
              3. Course / Board
            </label>
            <div className="flex flex-wrap gap-1.5">
              {visibleCourseBoards.map((board) => {
                const active = selectedCourseBoard === board;
                return (
                  <button
                    key={board}
                    type="button"
                    onClick={() => handleSelectCourseBoard(board)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#6366F1] border-[#6366F1] text-white"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {board}
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <BoardSelector
                compact
                label="Select Specific Education Board / University / Exam"
                value={selectedEducationBoard}
                onChange={(nextBoard) => {
                  setSelectedEducationBoard(nextBoard);
                  if (nextBoard.includes("ICSE")) {
                    setSelectedCourseBoard("ICSE / ISC");
                  } else if (nextBoard.includes("NIOS")) {
                    setSelectedCourseBoard("NIOS");
                  } else if (nextBoard.includes("CBSE")) {
                    setSelectedCourseBoard("CBSE");
                  } else if (
                    nextBoard.includes("Board") ||
                    nextBoard.startsWith(OTHER_STATE_BOARD_PREFIX)
                  ) {
                    setSelectedCourseBoard("State Board");
                  }
                }}
              />
            </div>

            {matchingCatalogItems.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {matchingCatalogItems.map((cat) => {
                  const active = cat.id === activeCategory.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedClassId(cat.id);
                        if (cat.courseBoard !== "CBSE" || selectedCourseBoard !== "State Board") {
                          setSelectedCourseBoard(cat.courseBoard);
                        }
                        if (!cat.subjects.includes(selectedSubject)) {
                          setSelectedSubject(cat.subjects[0]);
                        }
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-blue-500/12 border-[#3B82F6] text-[#0F172A] dark:text-white"
                          : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300"
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{cat.label}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Subject & Chapter / Topic */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                4. Subject & Chapter / Topic
              </label>
              <input
                type="text"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder="Filter subjects..."
                className="w-36 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-xs focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredSubjects.map((subj) => {
                const active = subj === selectedSubject;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSelectedSubject(subj)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Optional chapter or topic (e.g., Partnership Firms, Cash Flow Statement, Thermodynamics)"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          {/* 5. Question Source */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
              5. Question Source
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SOURCES.map((src) => {
                const active = src === source;
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSource(src)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition cursor-pointer ${
                      active
                        ? "bg-blue-500/12 border-[#3B82F6] text-[#3B82F6] dark:text-[#38BDF8]"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300"
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Question Count (up to 50) & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
                6. Question Count
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COUNTS.map((c) => {
                  const active = c === count;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCount(c)}
                      className={`min-h-[40px] min-w-[46px] px-3 rounded-xl border text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                          : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-200"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
                Difficulty Level
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {DIFFICULTIES.map((diff) => {
                  const active = diff === difficulty;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#6366F1] border-[#6366F1] text-white"
                          : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-200"
                      }`}
                    >
                      {diff}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Evaluation Mode */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
              Evaluation Style
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEvalMode("instant")}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition cursor-pointer ${
                  evalMode === "instant"
                    ? "bg-white dark:bg-[#131A2A] text-[#0F172A] dark:text-white shadow-xs"
                    : "text-[#475569] dark:text-slate-400"
                }`}
              >
                Instant Explanations
              </button>
              <button
                type="button"
                onClick={() => setEvalMode("exam")}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition cursor-pointer ${
                  evalMode === "exam"
                    ? "bg-white dark:bg-[#131A2A] text-[#0F172A] dark:text-white shadow-xs"
                    : "text-[#475569] dark:text-slate-400"
                }`}
              >
                Post-Test Exam Mode
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-70 transition cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  AI Smart Study is preparing {count} {difficulty} MCQs...
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Start {count}-Question Practice Test</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
