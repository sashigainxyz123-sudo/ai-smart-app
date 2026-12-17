import { useCallback, useEffect, useRef, useState } from "react";
import type { StudyPlan, StudyTask } from "../types/study";

const FIRED_REMINDERS_KEY = "ai_smart_study_fired_reminders_v1";
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export interface ActiveStudyReminder {
  id: string;
  task: StudyTask;
  triggeredAt: number;
  isTest?: boolean;
}

function getLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLocalTimeString(d: Date): string {
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function playGentleStudyChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.04);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.03);
    };

    playTone(587.33, 0, 0.28); // D5
    playTone(880.0, 0.18, 0.42); // A5
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1000);
  } catch {
    // Audio playback may be blocked prior to user gesture
  }
}

function taskMatchesMoment(task: StudyTask, now: Date): boolean {
  if (task.completed || task.reminderEnabled === false || !task.startTime) {
    return false;
  }

  const todayStr = getLocalDateString(now);
  const nowHHmm = getLocalTimeString(now);
  if (task.startTime !== nowHHmm) {
    return false;
  }

  const shortDay = DAY_NAMES[now.getDay()];
  const repeat = task.repeat || "once";

  if (repeat === "daily") {
    return !task.date || todayStr >= task.date;
  }
  if (repeat === "weekdays") {
    const isWeekday = now.getDay() >= 1 && now.getDay() <= 5;
    return isWeekday && (!task.date || todayStr >= task.date);
  }
  if (repeat === "custom") {
    const matchesCustom = Boolean(task.customDays?.includes(shortDay));
    return matchesCustom && (!task.date || todayStr >= task.date);
  }

  // "once"
  if (task.date) {
    return task.date === todayStr;
  }
  return task.day.toLowerCase().startsWith(shortDay.toLowerCase());
}

export function useStudyReminders(
  studyPlan: StudyPlan | null,
  onMarkTaskCompleted: (taskId: string) => void
) {
  const [activeReminder, setActiveReminder] =
    useState<ActiveStudyReminder | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });

  const snoozedRef = useRef<Array<{ task: StudyTask; fireAt: number }>>([]);
  const studyPlanRef = useRef(studyPlan);
  studyPlanRef.current = studyPlan;

  const fireAlert = useCallback((task: StudyTask, isTest = false) => {
    playGentleStudyChime();
    setActiveReminder({
      id: `${task.id}-${Date.now()}`,
      task,
      triggeredAt: Date.now(),
      isTest,
    });

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        const body = `${task.subject}: ${task.topic}${
          task.timeSlot ? ` (${task.timeSlot})` : ""
        }`;
        new Notification("AI Smart Study Reminder", {
          body,
          icon: "/pwa-192x192.png",
          tag: `study-reminder-${task.id}`,
        });
      } catch {
        // Ignore platform Notification constructor failure in restricted webviews
      }
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermissionStatus("unsupported");
      return "unsupported" as const;
    }
    try {
      const result = await Notification.requestPermission();
      setPermissionStatus(result);
      return result;
    } catch {
      return Notification.permission;
    }
  }, []);

  const triggerTestReminder = useCallback(() => {
    const sampleTask: StudyTask = {
      id: "test-reminder",
      day: DAY_NAMES[new Date().getDay()],
      timeSlot: "Right Now",
      subject: "Study Reminder Active",
      topic: "Your scheduled study alerts will chime & notify on time.",
      durationMinutes: 45,
      priority: "High",
      completed: false,
    };
    fireAlert(sampleTask, true);
  }, [fireAlert]);

  const dismissReminder = useCallback(() => {
    setActiveReminder(null);
  }, []);

  const snoozeReminder = useCallback((minutes = 5) => {
    setActiveReminder((current) => {
      if (current && !current.isTest) {
        snoozedRef.current.push({
          task: current.task,
          fireAt: Date.now() + minutes * 60 * 1000,
        });
      }
      return null;
    });
  }, []);

  const markReminderDone = useCallback(() => {
    setActiveReminder((current) => {
      if (current && !current.isTest) {
        onMarkTaskCompleted(current.task.id);
      }
      return null;
    });
  }, [onMarkTaskCompleted]);

  useEffect(() => {
    const readFiredMap = (): Record<string, number> => {
      try {
        const raw = localStorage.getItem(FIRED_REMINDERS_KEY);
        return raw ? (JSON.parse(raw) as Record<string, number>) : {};
      } catch {
        return {};
      }
    };

    const writeFiredMap = (map: Record<string, number>) => {
      try {
        // Keep only recent 24h keys
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        const pruned: Record<string, number> = {};
        for (const [k, ts] of Object.entries(map)) {
          if (ts >= cutoff) pruned[k] = ts;
        }
        localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(pruned));
      } catch {
        // ignore storage failure
      }
    };

    const checkSchedule = () => {
      const now = new Date();
      const nowMs = now.getTime();

      // 1. Check any snoozed reminders first
      if (snoozedRef.current.length > 0) {
        const due = snoozedRef.current.filter((s) => s.fireAt <= nowMs);
        if (due.length > 0) {
          snoozedRef.current = snoozedRef.current.filter(
            (s) => s.fireAt > nowMs
          );
          fireAlert(due[0].task);
          return;
        }
      }

      // 2. Check scheduled tasks for exact HH:mm match
      const tasks = studyPlanRef.current?.tasks || [];
      if (tasks.length === 0) return;

      const todayStr = getLocalDateString(now);
      const firedMap = readFiredMap();

      for (const task of tasks) {
        if (!taskMatchesMoment(task, now)) continue;
        const dedupKey = `${task.id}__${todayStr}__${task.startTime}`;
        if (firedMap[dedupKey]) continue;

        firedMap[dedupKey] = nowMs;
        writeFiredMap(firedMap);
        fireAlert(task);
        break;
      }
    };

    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 15000);
    return () => window.clearInterval(intervalId);
  }, [fireAlert]);

  return {
    activeReminder,
    permissionStatus,
    requestPermission,
    triggerTestReminder,
    dismissReminder,
    snoozeReminder,
    markReminderDone,
  };
}
