import React, { useMemo, useState } from "react";
import { Check, ChevronDown, GraduationCap, Search, X } from "lucide-react";
import {
  type EducationBoardItem,
  OTHER_STATE_BOARD_ID,
  OTHER_STATE_BOARD_PREFIX,
  extractOtherStateBoardName,
  formatOtherStateBoard,
  isOtherStateBoard,
  searchEducationBoards,
} from "../data/curriculum";

interface BoardSelectorProps {
  value: string;
  onChange: (nextBoard: string) => void;
  label?: string;
  compact?: boolean;
}

const CATEGORIES: Array<"All" | EducationBoardItem["category"]> = [
  "All",
  "National",
  "State Board",
  "University & Competitive",
];

export const BoardSelector: React.FC<BoardSelectorProps> = ({
  value,
  onChange,
  label = "Education Board / University / Exam",
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | EducationBoardItem["category"]>("All");

  const isCustomOther = isOtherStateBoard(value);
  const customBoardText = extractOtherStateBoardName(value);

  const filteredBoards = useMemo(
    () => searchEducationBoards(query, category),
    [query, category]
  );

  const handleSelectBoard = (item: EducationBoardItem) => {
    if (item.id === OTHER_STATE_BOARD_ID) {
      onChange(formatOtherStateBoard(customBoardText));
    } else {
      onChange(item.label);
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300">
          {label}
        </label>
      )}

      {/* Selected Board Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${
          compact ? "min-h-[42px] px-3 py-2" : "min-h-[46px] px-3.5 py-2.5"
        } rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 hover:border-[#3B82F6] text-left flex items-center justify-between gap-2 transition cursor-pointer`}
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 min-w-0">
          <GraduationCap className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <span className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-white truncate">
            {value || "CBSE (Central Board of Secondary Education)"}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Expandable Searchable Board List */}
      {open && (
        <div className="rounded-2xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-[#131A2A]/70">
            <div className="relative">
              <Search className="w-4 h-4 text-[#06B6D4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search board (e.g., Assam, SEBA, AHSEC, ICSE, Maharashtra, ICAI)..."
                autoFocus
                className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-[#3B82F6]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear board search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#3B82F6] text-white"
                        : "bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto custom-scroll divide-y divide-slate-100 dark:divide-slate-800">
            {filteredBoards.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                No board matched &ldquo;{query}&rdquo;. Try selecting &ldquo;Other State Board&rdquo;.
              </div>
            ) : (
              filteredBoards.map((item) => {
                const selected =
                  item.id === OTHER_STATE_BOARD_ID
                    ? isCustomOther
                    : value === item.label;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectBoard(item)}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      selected
                        ? "bg-blue-500/10 text-[#3B82F6] dark:text-[#38BDF8]"
                        : "hover:bg-slate-50 dark:hover:bg-[#131A2A] text-[#0F172A] dark:text-slate-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.category}
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 shrink-0 text-[#06B6D4]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Custom State Board Text Input when "Other State Board" is active */}
      {isCustomOther && (
        <div className="pt-1">
          <input
            type="text"
            value={customBoardText}
            onChange={(e) => onChange(formatOtherStateBoard(e.target.value))}
            placeholder={`Enter your ${OTHER_STATE_BOARD_PREFIX} name (e.g., Telangana TS BIE, JKBOSE, MBOSE)...`}
            maxLength={64}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-[#06B6D4]/60 text-xs sm:text-sm focus:outline-none focus:border-[#3B82F6]"
          />
        </div>
      )}
    </div>
  );
};
