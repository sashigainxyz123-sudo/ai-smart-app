import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { IndependentAIEngine } from "../services/independentAIEngine";
import type {
  ExamCountdown,
  RepeatSchedule,
  StudyPlan,
  StudySettings,
  StudyTask,
} from "../types/study";

interface StudyPlannerViewProps {
  settings: StudySettings;
  studyPlan: StudyPlan | null;
  exams: ExamCountdown[];
  reminderPermission: NotificationPermission | "unsupported";
  onRequestReminderPermission: () => Promise<NotificationPermission | "unsupported">;
  onTestReminder: () => void;
  onUpdatePlan: (plan: StudyPlan) => void;
  onUpdateExams: (exams: ExamCountdown[]) => void;
  onBackToChat: () => void;
}

const DAYS = [
  "All",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const SHORT_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const WEEKDAY_FROM_INDEX = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function getTodayDateISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function computeDurationMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 45;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return Math.max(5, Math.min(720, diff));
}

function deriveDayNameFromDate(dateStr: string, fallback: string): string {
  if (!dateStr) return fallback;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return WEEKDAY_FROM_INDEX[parsed.getDay()] || fallback;
}

export const StudyPlannerView: React.FC<StudyPlannerViewProps> = ({
  settings,
  studyPlan,
  exams,
  reminderPermission,
  onRequestReminderPermission,
  onTestReminder,
  onUpdatePlan,
  onUpdateExams,
  onBackToChat,
}) => {
  const [examNameInput, setExamNameInput] = useState("");
  const [examDateInput, setExamDateInput] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState(4);
  const [weakSubjects, setWeakSubjects] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState("All");

  // Add / Edit Task Form State (Native Phone Calendar + Clock + Repeat + Reminder)
  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskSubject, setTaskSubject] = useState("");
  const [taskTopic, setTaskTopic] = useState("");
  const [taskDate, setTaskDate] = useState<string>(getTodayDateISO);
  const [taskStartTime, setTaskStartTime] = useState("17:00");
  const [taskEndTime, setTaskEndTime] = useState("18:00");
  const [taskRepeat, setTaskRepeat] = useState<RepeatSchedule>("once");
  const [taskCustomDays, setTaskCustomDays] = useState<string[]>([
    "Mon",
    "Wed",
    "Fri",
  ]);
  const [taskPriority, setTaskPriority] = useState<"High" | "Medium" | "Low">(
    "Medium"
  );
  const [taskReminderEnabled, setTaskReminderEnabled] = useState(true);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskSubject("");
    setTaskTopic("");
    setTaskDate(getTodayDateISO());
    setTaskStartTime("17:00");
    setTaskEndTime("18:00");
    setTaskRepeat("once");
    setTaskCustomDays(["Mon", "Wed", "Fri"]);
    setTaskPriority("Medium");
    setTaskReminderEnabled(true);
  };

  const openNewTaskForm = () => {
    resetTaskForm();
    setFormOpen(true);
  };

  const openEditTaskForm = (task: StudyTask) => {
    setEditingTaskId(task.id);
    setTaskSubject(task.subject);
    setTaskTopic(task.topic);
    setTaskDate(task.date || getTodayDateISO());
    setTaskStartTime(task.startTime || "17:00");
    setTaskEndTime(task.endTime || "18:00");
    setTaskRepeat(task.repeat || "once");
    setTaskCustomDays(
      task.customDays && task.customDays.length > 0
        ? task.customDays
        : ["Mon", "Wed", "Fri"]
    );
    setTaskPriority(task.priority || "Medium");
    setTaskReminderEnabled(task.reminderEnabled !== false);
    setFormOpen(true);
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examNameInput.trim() || !examDateInput) return;
    const next: ExamCountdown = {
      id: `exam-${Date.now()}`,
      examName: examNameInput.trim(),
      examDate: examDateInput,
    };
    onUpdateExams([...exams, next]);
    setExamNameInput("");
    setExamDateInput("");
  };

  const getDaysRemaining = (dateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    const diff = Math.ceil(
      (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diff;
  };

  const handleGenerateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    const goal =
      examNameInput.trim() || exams[0]?.examName || settings.academicProfile;
    setIsGenerating(true);
    setError(null);
    try {
      const schedule = await IndependentAIEngine.generateTimetable(
        {
          examName: goal,
          examDate: examDateInput || exams[0]?.examDate || "",
          hoursPerDay,
          weakSubjects,
        },
        settings
      );
      onUpdatePlan({
        planTitle: schedule.planTitle || `${goal} Study Plan`,
        strategyTip: schedule.strategyTip || "",
        tasks: schedule.tasks,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI Smart Study Core Engine could not build the timetable. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleTask = (taskId: string) => {
    if (!studyPlan) return;
    onUpdatePlan({
      ...studyPlan,
      tasks: studyPlan.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    });
  };

  const deleteTask = (taskId: string) => {
    if (!studyPlan) return;
    onUpdatePlan({
      ...studyPlan,
      tasks: studyPlan.tasks.filter((t) => t.id !== taskId),
    });
    if (editingTaskId === taskId) {
      resetTaskForm();
      setFormOpen(false);
    }
  };

  const toggleTaskReminder = (taskId: string) => {
    if (!studyPlan) return;
    onUpdatePlan({
      ...studyPlan,
      tasks: studyPlan.tasks.map((t) =>
        t.id === taskId
          ? { ...t, reminderEnabled: t.reminderEnabled === false }
          : t
      ),
    });
  };

  const toggleCustomDay = (shortDay: string) => {
    setTaskCustomDays((prev) =>
      prev.includes(shortDay)
        ? prev.length > 1
          ? prev.filter((d) => d !== shortDay)
          : prev
        : [...prev, shortDay]
    );
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskSubject.trim() || !taskTopic.trim()) return;

    if (taskReminderEnabled && reminderPermission === "default") {
      void onRequestReminderPermission();
    }

    const durationMinutes = computeDurationMinutes(taskStartTime, taskEndTime);
    const formattedSlot = `${formatTime12h(taskStartTime)} – ${formatTime12h(
      taskEndTime
    )}`;
    const dayName = deriveDayNameFromDate(taskDate, "Monday");

    const builtTask: StudyTask = {
      id: editingTaskId || `task-${Date.now()}`,
      day: dayName,
      timeSlot: formattedSlot,
      subject: taskSubject.trim(),
      topic: taskTopic.trim(),
      durationMinutes,
      priority: taskPriority,
      completed: false,
      date: taskRepeat === "once" || taskDate ? taskDate : undefined,
      startTime: taskStartTime,
      endTime: taskEndTime,
      repeat: taskRepeat,
      customDays: taskRepeat === "custom" ? taskCustomDays : undefined,
      reminderEnabled: taskReminderEnabled,
    };

    const basePlan: StudyPlan = studyPlan || {
      planTitle: "Personal Study Schedule",
      strategyTip: "Stay consistent with short daily revision blocks.",
      tasks: [],
      updatedAt: Date.now(),
    };

    const updatedTasks = editingTaskId
      ? basePlan.tasks.map((t) =>
          t.id === editingTaskId ? { ...builtTask, completed: t.completed } : t
        )
      : [builtTask, ...basePlan.tasks];

    onUpdatePlan({
      ...basePlan,
      tasks: updatedTasks,
      updatedAt: Date.now(),
    });

    resetTaskForm();
    setFormOpen(false);
  };

  const filteredTasks = useMemo(() => {
    if (!studyPlan) return [];
    if (selectedDay === "All") return studyPlan.tasks;
    const prefix = selectedDay.toLowerCase().slice(0, 3);
    return studyPlan.tasks.filter((t) => {
      if (t.repeat === "daily") return true;
      if (t.repeat === "weekdays") {
        return !["sat", "sun"].includes(prefix);
      }
      if (t.repeat === "custom" && t.customDays) {
        return t.customDays.some((d) => d.toLowerCase() === prefix);
      }
      return t.day.toLowerCase().startsWith(prefix);
    });
  }, [selectedDay, studyPlan]);

  const completedCount =
    studyPlan?.tasks.filter((t) => t.completed).length || 0;
  const totalTasks = studyPlan?.tasks.length || 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 sm:px-6 py-5">
      <div className="mx-auto w-full max-w-4xl space-y-6 pb-8">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                Smart Study Timetable &amp; Planner
              </h1>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Schedule study sessions with date, time, repeat rules, and live reminders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {reminderPermission === "default" && (
              <button
                type="button"
                onClick={() => void onRequestReminderPermission()}
                className="min-h-[38px] px-3 rounded-xl bg-cyan-500/12 border border-[#06B6D4]/35 text-[#06B6D4] dark:text-[#38BDF8] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Enable Alerts</span>
              </button>
            )}
            <button
              type="button"
              onClick={onTestReminder}
              className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:border-[#3B82F6] flex items-center gap-1.5 cursor-pointer"
              title="Preview notification sound & toast"
            >
              <BellRing className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Test Alert</span>
            </button>
          </div>
        </div>

        {/* Exam Countdown Tracker */}
        <section className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#06B6D4]" />
            <span>Exam Countdown Tracker</span>
          </h2>

          {exams.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {exams.map((ex) => {
                const days = getDaysRemaining(ex.examDate);
                return (
                  <div
                    key={ex.id}
                    className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {ex.examName}
                      </div>
                      <div className="text-xs text-[#475569] dark:text-slate-400">
                        {ex.examDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="font-display text-lg font-bold tabular-nums text-[#3B82F6]">
                          {days >= 0 ? `${days}d` : "Done"}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {days >= 0 ? "left" : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateExams(exams.filter((item) => item.id !== ex.id))
                        }
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        aria-label={`Delete ${ex.examName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleAddExam}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input
              type="text"
              value={examNameInput}
              onChange={(e) => setExamNameInput(e.target.value)}
              placeholder="Exam name (e.g., CBSE Physics Board)"
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
            />
            <input
              type="date"
              value={examDateInput}
              onChange={(e) => setExamDateInput(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Countdown</span>
            </button>
          </form>
        </section>

        {/* AI Timetable Generator */}
        <section className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              <span>AI Study Schedule Generator</span>
            </h2>
            <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
              Builds a tailored weekly timetable for {settings.academicProfile} ({settings.educationBoard})
            </p>
          </div>

          <form
            onSubmit={handleGenerateTimetable}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                Hours per Day ({hoursPerDay}h)
              </label>
              <input
                type="range"
                min={1}
                max={12}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="w-full accent-[#3B82F6]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                Priority / Weak Subjects
              </label>
              <input
                type="text"
                value={weakSubjects}
                onChange={(e) => setWeakSubjects(e.target.value)}
                placeholder="e.g., Organic Chemistry, Calculus, Accountancy"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            {error && (
              <div className="sm:col-span-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isGenerating}
              className="sm:col-span-3 min-h-[46px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building Personalized Weekly Schedule...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Smart Study Timetable</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Study Tasks & Calendar/Clock Scheduler */}
        <section className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">
                {studyPlan ? studyPlan.planTitle : "Study Tasks & Reminders"}
              </h2>
              {studyPlan?.strategyTip && (
                <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                  {studyPlan.strategyTip}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {totalTasks > 0 && (
                <div className="text-xs font-semibold tabular-nums text-[#06B6D4]">
                  {completedCount} / {totalTasks} done
                </div>
              )}
              <button
                type="button"
                onClick={() => (formOpen && !editingTaskId ? setFormOpen(false) : openNewTaskForm())}
                className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#3B82F6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add Task</span>
              </button>
            </div>
          </div>

          {/* Native Phone Calendar + Clock Add / Edit Task Form */}
          {formOpen && (
            <form
              onSubmit={handleSaveTask}
              className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-[#3B82F6]/35 p-4 space-y-3.5 animate-fade-up"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                  {editingTaskId ? "Edit Study Session" : "Schedule Study Session"}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    resetTaskForm();
                    setFormOpen(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  aria-label="Close form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={taskSubject}
                    onChange={(e) => setTaskSubject(e.target.value)}
                    placeholder="e.g., Microeconomics"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Topic / Chapter
                  </label>
                  <input
                    type="text"
                    required
                    value={taskTopic}
                    onChange={(e) => setTaskTopic(e.target.value)}
                    placeholder="e.g., Chapter 4 Revision & Numericals"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              {/* Native Phone Date Picker & Clock Start/End Time Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={taskStartTime}
                    onChange={(e) => setTaskStartTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    End Time ({computeDurationMinutes(taskStartTime, taskEndTime)} min)
                  </label>
                  <input
                    type="time"
                    value={taskEndTime}
                    onChange={(e) => setTaskEndTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              {/* Repeat & Priority */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Repeat Schedule
                  </label>
                  <select
                    value={taskRepeat}
                    onChange={(e) =>
                      setTaskRepeat(e.target.value as RepeatSchedule)
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="once">Once (Selected Date)</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays (Mon–Fri)</option>
                    <option value="custom">Custom Days</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(
                        e.target.value as "High" | "Medium" | "Low"
                      )
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low Priority</option>
                  </select>
                </div>
              </div>

              {/* Custom Days Multi-Toggle */}
              {taskRepeat === "custom" && (
                <div>
                  <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                    Select Days
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SHORT_WEEKDAYS.map((wd) => {
                      const active = taskCustomDays.includes(wd);
                      return (
                        <button
                          key={wd}
                          type="button"
                          onClick={() => toggleCustomDay(wd)}
                          className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                              : "bg-white dark:bg-[#131A2A] border-slate-200 dark:border-slate-800 text-[#475569] dark:text-slate-300"
                          }`}
                        >
                          {wd}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Reminder Switch & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taskReminderEnabled}
                    onChange={(e) => setTaskReminderEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#06B6D4] rounded"
                  />
                  <Bell className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Remind me at start time (sound + notification)</span>
                </label>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      resetTaskForm();
                      setFormOpen(false);
                    }}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-xs font-semibold cursor-pointer"
                  >
                    {editingTaskId ? "Update Task" : "Save Session"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Day Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  selectedDay === day
                    ? "bg-[#3B82F6] text-white"
                    : "bg-slate-100 dark:bg-[#0B0F19] text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white"
                }`}
              >
                {day === "All" ? "All Days" : day.slice(0, 3)}
              </button>
            ))}
          </div>

          {/* Task Rows */}
          {filteredTasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No study tasks for this filter yet. Tap Add Task or Generate Smart Study Timetable above.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((task) => {
                const repeatLabel =
                  task.repeat === "daily"
                    ? "Daily"
                    : task.repeat === "weekdays"
                    ? "Weekdays"
                    : task.repeat === "custom" && task.customDays?.length
                    ? task.customDays.join(", ")
                    : task.date || task.day;

                return (
                  <div
                    key={task.id}
                    className="py-3 flex items-center gap-2.5 sm:gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82F6] hover:bg-blue-500/10 cursor-pointer shrink-0"
                      aria-label={
                        task.completed ? "Mark incomplete" : "Mark complete"
                      }
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-400" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          task.completed ? "line-through text-slate-400" : ""
                        }`}
                      >
                        {task.subject} · {task.topic}
                      </div>
                      <div className="text-xs text-[#475569] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Repeat className="w-3 h-3 text-[#06B6D4]" />
                          {repeatLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.timeSlot}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {task.durationMinutes} min
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === "High"
                              ? "text-rose-500 font-medium"
                              : task.priority === "Medium"
                              ? "text-amber-500 font-medium"
                              : "text-slate-400"
                          }
                        >
                          {task.priority}
                        </span>
                      </div>
                    </div>

                    {task.startTime && (
                      <button
                        type="button"
                        onClick={() => toggleTaskReminder(task.id)}
                        className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition cursor-pointer shrink-0 ${
                          task.reminderEnabled !== false
                            ? "text-[#06B6D4] hover:bg-cyan-500/10"
                            : "text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                        aria-label={
                          task.reminderEnabled !== false
                            ? "Mute reminder"
                            : "Enable reminder"
                        }
                        title={
                          task.reminderEnabled !== false
                            ? "Reminder On"
                            : "Reminder Muted"
                        }
                      >
                        {task.reminderEnabled !== false ? (
                          <Bell className="w-4 h-4" />
                        ) : (
                          <BellOff className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditTaskForm(task)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-[#3B82F6] hover:bg-blue-500/10 cursor-pointer shrink-0"
                      aria-label="Edit task"
                      title="Edit schedule & reminder"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
