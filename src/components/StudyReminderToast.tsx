import React from "react";
import { BellRing, Check, Clock, X } from "lucide-react";
import type { ActiveStudyReminder } from "../hooks/useStudyReminders";

interface StudyReminderToastProps {
  reminder: ActiveStudyReminder | null;
  onDismiss: () => void;
  onSnooze: () => void;
  onMarkDone: () => void;
}

export const StudyReminderToast: React.FC<StudyReminderToastProps> = ({
  reminder,
  onDismiss,
  onSnooze,
  onMarkDone,
}) => {
  if (!reminder) return null;

  return (
    <div
      className="fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-3xl bg-white dark:bg-[#131A2A] border-2 border-[#06B6D4] shadow-2xl p-4 animate-fade-up"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white flex items-center justify-center shrink-0 shadow-sm">
          <BellRing className="w-5 h-5 animate-bounce" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#06B6D4]">
              {reminder.isTest ? "Reminder Preview" : "Time to Study"}
            </span>
            <button
              type="button"
              onClick={onDismiss}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              aria-label="Dismiss reminder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="font-display text-sm font-bold text-[#0F172A] dark:text-white truncate mt-0.5">
            {reminder.task.subject}
          </h4>
          <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5 leading-snug">
            {reminder.task.topic}
          </p>

          {reminder.task.timeSlot && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#3B82F6] dark:text-[#38BDF8] tabular-nums">
              <Clock className="w-3 h-3" />
              <span>{reminder.task.timeSlot}</span>
            </div>
          )}

          {!reminder.isTest && (
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={onMarkDone}
                className="min-h-[34px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark Done</span>
              </button>
              <button
                type="button"
                onClick={onSnooze}
                className="min-h-[34px] px-3 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:border-[#3B82F6] cursor-pointer"
              >
                Snooze 5m
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
