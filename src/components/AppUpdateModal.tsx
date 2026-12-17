import React from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Rocket,
  Sparkles,
} from "lucide-react";
import type { RemoteVersionManifest } from "../utils/appVersion";

interface AppUpdateModalProps {
  open: boolean;
  currentVersion: string;
  updateInfo: RemoteVersionManifest | null;
  onUpdateNow: () => void;
  onAskLater: () => void;
}

function normalizeReleaseNotes(notes?: string[] | string): string[] {
  if (!notes) {
    return [
      "Faster study responses and improved reliability",
      "Bug fixes and smoother mobile experience",
    ];
  }
  if (Array.isArray(notes)) {
    const cleaned = notes.map((n) => n.trim()).filter(Boolean);
    return cleaned.length > 0
      ? cleaned
      : ["Performance improvements and latest study tools"];
  }
  const split = notes
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
  return split.length > 0
    ? split
    : ["Performance improvements and latest study tools"];
}

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({
  open,
  currentVersion,
  updateInfo,
  onUpdateNow,
  onAskLater,
}) => {
  if (!open || !updateInfo) return null;

  const releaseItems = normalizeReleaseNotes(updateInfo.releaseNotes);
  const formattedSize =
    Number.isFinite(updateInfo.sizeMB) && updateInfo.sizeMB > 0
      ? `${Number(updateInfo.sizeMB).toFixed(1)} MB`
      : "Update Package";
  const hasDownloadUrl = Boolean(
    updateInfo.downloadUrl && updateInfo.downloadUrl.trim().length > 0
  );

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI Smart Study App Update Available"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sheet-up">
        {/* Top Banner */}
        <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-[#06B6D4]/15 via-[#3B82F6]/12 to-[#6366F1]/18 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white flex items-center justify-center shadow-lg shrink-0">
              <Rocket className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#06B6D4] dark:text-[#38BDF8]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Update Available</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white mt-0.5 leading-snug">
                AI Smart Study v{updateInfo.version.replace(/^v/i, "")}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-lg bg-white/80 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300 font-medium">
                  v{currentVersion} → v{updateInfo.version.replace(/^v/i, "")}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-700 dark:text-[#38BDF8] font-semibold">
                  {formattedSize}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Release Notes */}
        <div className="px-6 py-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-2.5">
            What&apos;s New
          </div>
          <div className="max-h-48 overflow-y-auto custom-scroll rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            {releaseItems.map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="mt-5 flex flex-col sm:flex-row-reverse gap-2.5">
            {hasDownloadUrl ? (
              <a
                href={updateInfo.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                onClick={onUpdateNow}
                className="flex-1 min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] hover:brightness-110 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Update Now</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onUpdateNow}
                className="flex-1 min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] hover:brightness-110 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Update Now</span>
              </button>
            )}

            <button
              type="button"
              onClick={onAskLater}
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Clock className="w-4 h-4 text-slate-400" />
              <span>Ask Me Later</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface UpdatingToastProps {
  visible: boolean;
  targetVersion?: string;
}

export const UpdatingToast: React.FC<UpdatingToastProps> = ({
  visible,
  targetVersion,
}) => {
  if (!visible) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-70 flex items-center gap-2.5 rounded-2xl bg-[#0F172A] dark:bg-[#1E293B] text-white border border-cyan-500/35 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-2xl"
      role="status"
      aria-live="polite"
    >
      <RefreshCw className="w-4 h-4 text-[#06B6D4] animate-spin shrink-0" />
      <span>
        Updating{targetVersion ? ` to v${targetVersion.replace(/^v/i, "")}` : ""}...
      </span>
    </div>
  );
};
