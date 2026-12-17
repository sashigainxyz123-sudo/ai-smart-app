import React from "react";
import { AlertTriangle, FileText, Mail, ShieldCheck, X } from "lucide-react";
import {
  LEGAL_DOCUMENTS,
  SUPPORT_EMAIL,
  type LegalDocId,
} from "../data/legalDocuments";

interface LegalDocumentModalProps {
  open: boolean;
  docId: LegalDocId;
  onSelectDoc: (docId: LegalDocId) => void;
  onClose: () => void;
}

export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({
  open,
  docId,
  onSelectDoc,
  onClose,
}) => {
  if (!open) return null;

  const doc = LEGAL_DOCUMENTS[docId];
  const tabs: LegalDocId[] = ["terms", "privacy", "disclaimer"];

  const renderDocIcon = (id: LegalDocId) => {
    if (id === "privacy") return <ShieldCheck className="w-5 h-5 text-[#06B6D4]" />;
    if (id === "disclaimer") return <AlertTriangle className="w-5 h-5 text-amber-500" />;
    return <FileText className="w-5 h-5 text-[#3B82F6]" />;
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sheet-up">
        {/* Top Handle & Header */}
        <div className="shrink-0 px-5 pt-3 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19]/80">
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                {renderDocIcon(doc.id)}
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#06B6D4]">
                  {doc.badge}
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white leading-snug">
                  {doc.title}
                </h2>
                <p className="text-[11px] text-[#475569] dark:text-slate-400">
                  Last Updated: {doc.lastUpdated} · AI Smart Study
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Close legal document"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Switch Tabs */}
          <div className="mt-3.5 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800">
            {tabs.map((id) => {
              const active = id === doc.id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectDoc(id)}
                  className={`min-h-[38px] px-2 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer truncate ${
                    active
                      ? "bg-white dark:bg-[#0B0F19] text-[#0F172A] dark:text-white shadow-sm"
                      : "text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white"
                  }`}
                >
                  {LEGAL_DOCUMENTS[id].shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Document Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-5 py-5 space-y-5">
          <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/50 p-3.5 text-xs sm:text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
            {doc.summary}
          </div>

          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                {section.heading}
              </h3>
              {section.body.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-1.5 pl-4 list-disc text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                  {section.bullets.map((bullet, bIdx) => (
                    <li key={bIdx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-[#06B6D4] shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-[#0F172A] dark:text-white">
                  Contact & Grievance Support
                </div>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-[#3B82F6] dark:text-[#38BDF8] hover:underline"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>
            </div>
            <span className="text-[11px] text-slate-400">
              AI Smart Study Compliance
            </span>
          </div>
        </div>

        {/* Footer Button */}
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2A]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold hover:opacity-95 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
