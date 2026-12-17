import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Mail,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { UpdateCheckState } from "../hooks/useAppUpdater";
import {
  CURRICULUM_CATALOG,
  LANGUAGE_OPTIONS,
  PERSONA_PRESETS,
} from "../data/curriculum";
import { SUPPORT_EMAIL, type LegalDocId } from "../data/legalDocuments";
import type { StudySettings, ThemeMode } from "../types/study";
import { BoardSelector } from "./BoardSelector";
import { LegalDocumentModal } from "./LegalDocumentModal";

interface SettingsModalProps {
  open: boolean;
  settings: StudySettings;
  currentVersion: string;
  updateCheckState: UpdateCheckState;
  onCheckForUpdates: () => void;
  onUpdate: (next: StudySettings) => void;
  onClearAllData: () => Promise<void> | void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  currentVersion,
  updateCheckState,
  onCheckForUpdates,
  onUpdate,
  onClearAllData,
  onClose,
}) => {
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocId | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (!open) return null;

  const themeOptions: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: "dark", label: "Dark", icon: <Moon className="w-4 h-4" /> },
    { id: "light", label: "Light", icon: <Sun className="w-4 h-4" /> },
    { id: "system", label: "System", icon: <Monitor className="w-4 h-4" /> },
  ];

  const handleCopySupport = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard may be restricted in some webviews
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      await onClearAllData();
      setConfirmDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Personalization, Settings, and Legal Privacy"
      >
        <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto custom-scroll rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 animate-sheet-up">
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold">
                Settings &amp; Legal Privacy
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Personalize AI Smart Study and manage privacy &amp; data controls
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close settings"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-6">
            {/* Theme Toggle */}
            <div>
              <div className="text-xs font-semibold text-[#475569] dark:text-slate-300 mb-2">
                Appearance Theme
              </div>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
                {themeOptions.map((opt) => {
                  const active = settings.theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdate({ ...settings, theme: opt.id })}
                      className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-white dark:bg-[#131A2A] text-[#0F172A] dark:text-white shadow-sm"
                          : "text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white"
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Education Board / University / Exam Selector */}
            <BoardSelector
              label="Education Board / University / Exam"
              value={settings.educationBoard}
              onChange={(nextBoard) =>
                onUpdate({ ...settings, educationBoard: nextBoard })
              }
            />

            {/* Default Academic Profile */}
            <div>
              <label
                htmlFor="default-academic-profile"
                className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-2"
              >
                Default Class / Stream / Course
              </label>
              <select
                id="default-academic-profile"
                value={settings.academicProfile}
                onChange={(e) =>
                  onUpdate({ ...settings, academicProfile: e.target.value })
                }
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
              >
                {CURRICULUM_CATALOG.map((cat) => (
                  <option key={cat.id} value={cat.label}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Preference */}
            <div>
              <label
                htmlFor="language-preference"
                className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-2"
              >
                Explanation Language
              </label>
              <select
                id="language-preference"
                value={settings.language}
                onChange={(e) =>
                  onUpdate({ ...settings, language: e.target.value })
                }
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom AI Study Persona */}
            <div>
              <label
                htmlFor="custom-persona"
                className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-2"
              >
                Custom AI Smart Study Persona
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {PERSONA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdate({ ...settings, customPersona: preset.prompt })
                    }
                    className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                      settings.customPersona === preset.prompt
                        ? "bg-blue-500/12 border-[#3B82F6] text-[#3B82F6] dark:text-[#38BDF8]"
                        : "bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <textarea
                id="custom-persona"
                rows={3}
                value={settings.customPersona}
                onChange={(e) =>
                  onUpdate({ ...settings, customPersona: e.target.value })
                }
                placeholder="e.g., Explain step-by-step like a friendly senior, highlight NCERT keywords, and give 1 memory trick at the end."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6] resize-none"
              />
            </div>

            {/* Legal & Privacy Section */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                  Legal &amp; Privacy
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  DPDP Act &amp; Google OAuth compliance, student safety, and account erasure
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("terms")}
                  className="w-full min-h-[46px] px-3.5 flex items-center justify-between text-left hover:bg-slate-100/80 dark:hover:bg-[#131A2A] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                    <FileText className="w-4 h-4 text-[#3B82F6]" />
                    <span>Terms &amp; Conditions</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("privacy")}
                  className="w-full min-h-[46px] px-3.5 flex items-center justify-between text-left hover:bg-slate-100/80 dark:hover:bg-[#131A2A] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                    <ShieldCheck className="w-4 h-4 text-[#06B6D4]" />
                    <span>Privacy Policy (DPDP &amp; Google OAuth)</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("disclaimer")}
                  className="w-full min-h-[46px] px-3.5 flex items-center justify-between text-left hover:bg-slate-100/80 dark:hover:bg-[#131A2A] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>AI Academic Accuracy Disclaimer</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Contact / Grievance Support */}
              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 px-3.5 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-[#06B6D4] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">
                      Contact / Grievance Support
                    </div>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="text-xs text-[#3B82F6] dark:text-[#38BDF8] hover:underline truncate block"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopySupport}
                  className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:border-[#3B82F6] transition cursor-pointer shrink-0"
                  aria-label="Copy support email"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* App Version & Manual Update Check */}
              <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 px-3.5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold">
                    AI Smart Study v{currentVersion}
                  </div>
                  <div className="text-[11px] text-[#475569] dark:text-slate-400">
                    {updateCheckState === "up-to-date"
                      ? "You are on the latest version"
                      : updateCheckState === "error"
                        ? "Unable to reach update server"
                        : "Check for new features or APK releases"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={updateCheckState === "checking"}
                  onClick={onCheckForUpdates}
                  className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:border-[#3B82F6] transition cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#06B6D4] ${
                      updateCheckState === "checking" ? "animate-spin" : ""
                    }`}
                  />
                  <span>
                    {updateCheckState === "checking"
                      ? "Checking..."
                      : "Check Updates"}
                  </span>
                </button>
              </div>

              {/* Clear All Study Data / Delete Account */}
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-full min-h-[46px] px-4 flex items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100/80 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear All Study Data / Delete Account</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      {/* Confirmation Dialog for Permanent Erasure */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm Account and Data Deletion"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mb-3.5">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              Clear All Data &amp; Delete Account?
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              This permanently removes your signed-in profile, study chat history, saved notes, timetables, exam countdowns, and MCQ quiz scores from this device and signs you out. This action cannot be undone.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-70"
              >
                {isDeleting ? "Deleting..." : "Delete Everything"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legal Reader Modal */}
      <LegalDocumentModal
        open={activeLegalDoc !== null}
        docId={activeLegalDoc || "terms"}
        onSelectDoc={setActiveLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
      />
    </>
  );
};
