import React, { useEffect, useMemo, useRef, useState } from "react";
import { Brain, Menu, WifiOff, Zap } from "lucide-react";
import { DiamondLogo } from "./components/DiamondLogo";
import { LoginScreen } from "./components/LoginScreen";
import { MCQConfigModal } from "./components/MCQConfigModal";
import { MCQQuizRunner } from "./components/MCQQuizRunner";
import {
  type ActiveScreen,
  NavigationDrawer,
} from "./components/NavigationDrawer";
import { ProfileSheet } from "./components/ProfileSheet";
import { SavedLibraryView } from "./components/SavedLibraryView";
import { SettingsModal } from "./components/SettingsModal";
import { SplashScreen } from "./components/SplashScreen";
import { StudyChatView } from "./components/StudyChatView";
import { StudyPlannerView } from "./components/StudyPlannerView";
import { StudyReminderToast } from "./components/StudyReminderToast";
import { AppUpdateModal, UpdatingToast } from "./components/AppUpdateModal";
import { CURRICULUM_CATALOG, DEFAULT_EDUCATION_BOARD } from "./data/curriculum";
import { checkGoogleRedirectResult, signOutFirebase } from "./firebase";
import { useAppUpdater } from "./hooks/useAppUpdater";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useOnlineStatus } from "./hooks/usePWAInstall";
import { useStudyReminders } from "./hooks/useStudyReminders";
import type {
  ChatAttachment,
  ChatMessage,
  ChatSession,
  ExamCountdown,
  MCQConfig,
  MCQLaunchArtifact,
  MCQQuestion,
  MCQTestResult,
  QuestionSource,
  QuizDifficulty,
  SavedNote,
  ScheduleArtifact,
  StudyFeatureMode,
  StudyPlan,
  StudySettings,
  UserProfile,
} from "./types/study";
import {
  classifyStudyIntent,
  IndependentAIEngine,
  type IntentTaskType,
  normalizeStudyError,
  requestDiagram,
  requestMCQTest,
  requestMindMap,
  requestTimetable,
  streamStudyChat,
} from "./services/independentAIEngine";

const DEFAULT_SETTINGS: StudySettings = {
  theme: "dark",
  aiMode: "fast",
  customPersona: "",
  academicProfile:
    CURRICULUM_CATALOG.find((c) => c.id === "class-12-commerce")?.label ||
    CURRICULUM_CATALOG[2].label,
  educationBoard: DEFAULT_EDUCATION_BOARD,
  language: "English",
};

function createEmptySession(): ChatSession {
  const now = Date.now();
  return {
    id: `chat-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Study Session",
    pinned: false,
    featureMode: "general",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function snapQuestionCount(raw?: number): 5 | 10 | 15 | 20 | 30 | 50 {
  if (!raw || Number.isNaN(raw)) return 10;
  if (raw >= 40) return 50;
  if (raw >= 25) return 30;
  if (raw >= 18) return 20;
  if (raw >= 13) return 15;
  if (raw >= 8) return 10;
  return 5;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useLocalStorage<UserProfile | null>(
    "aiss_user_v1",
    null
  );
  const [storedSettings, setSettings] = useLocalStorage<StudySettings>(
    "aiss_settings_v1",
    DEFAULT_SETTINGS
  );
  const settings: StudySettings = {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
  };

  const [sessions, setSessions] = useLocalStorage<ChatSession[]>(
    "aiss_sessions_v1",
    [createEmptySession()]
  );
  const [activeSessionId, setActiveSessionId] = useLocalStorage<string>(
    "aiss_active_session_v1",
    sessions[0]?.id || ""
  );
  const [savedNotes, setSavedNotes] = useLocalStorage<SavedNote[]>(
    "aiss_notes_v1",
    []
  );
  const [testResults, setTestResults] = useLocalStorage<MCQTestResult[]>(
    "aiss_tests_v1",
    []
  );
  const [studyPlan, setStudyPlan] = useLocalStorage<StudyPlan | null>(
    "aiss_plan_v1",
    null
  );
  const [exams, setExams] = useLocalStorage<ExamCountdown[]>(
    "aiss_exams_v1",
    []
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>("chat");

  // Streaming & Intent Execution State
  const [isStreaming, setIsStreaming] = useState(false);
  const [activityStatus, setActivityStatus] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // MCQ Quiz State
  const [mcqModalOpen, setMcqModalOpen] = useState(false);
  const [mcqInitialTopic, setMcqInitialTopic] = useState("");
  const [isGeneratingMCQ, setIsGeneratingMCQ] = useState(false);
  const [mcqError, setMcqError] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<{
    testTitle: string;
    config: MCQConfig;
    questions: MCQQuestion[];
  } | null>(null);

  const isOnline = useOnlineStatus();

  const {
    currentVersion,
    updateInfo,
    modalOpen: updateModalOpen,
    isSeamlessUpdating,
    checkState: updateCheckState,
    checkForUpdates,
    handleUpdateNow,
    handleAskLater,
  } = useAppUpdater();

  const {
    activeReminder,
    permissionStatus: reminderPermission,
    requestPermission: requestReminderPermission,
    triggerTestReminder,
    dismissReminder,
    snoozeReminder,
    markReminderDone,
  } = useStudyReminders(studyPlan, (taskId) => {
    setStudyPlan((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, completed: true } : t
            ),
          }
        : prev
    );
  });

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (isDark: boolean) => {
      if (isDark) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute("content", isDark ? "#0B0F19" : "#F8FAFC");
      }
    };

    if (settings.theme === "system") {
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      apply(mql.matches);
      const onChange = (e: MediaQueryListEvent) => apply(e.matches);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    } else {
      apply(settings.theme === "dark");
    }
  }, [settings.theme]);

  // Complete redirect-based Google sign-in / upgrade if returning from mobile OAuth
  useEffect(() => {
    let active = true;
    checkGoogleRedirectResult().then((fbUser) => {
      if (!active || !fbUser) return;
      const today = new Date().toISOString().slice(0, 10);
      setUser((prev) => ({
        id: fbUser.uid,
        name: fbUser.displayName || prev?.name || fbUser.email?.split("@")[0] || "Student",
        email: fbUser.email || prev?.email,
        photoURL: fbUser.photoURL || prev?.photoURL,
        authType: "google",
        streakDays: prev?.streakDays ?? 1,
        lastActiveDate: prev?.lastActiveDate ?? today,
        quizzesTaken: prev?.quizzesTaken ?? 0,
        totalQuestionsAnswered: prev?.totalQuestionsAnswered ?? 0,
        totalCorrectAnswers: prev?.totalCorrectAnswers ?? 0,
      }));
    });
    return () => {
      active = false;
    };
  }, [setUser]);

  // Update daily study streak
  useEffect(() => {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    if (user.lastActiveDate === today) return;

    const prevDate = new Date(user.lastActiveDate + "T00:00:00");
    const currDate = new Date(today + "T00:00:00");
    const diffDays = Math.round(
      (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    const nextStreak = diffDays === 1 ? user.streakDays + 1 : 1;
    setUser({
      ...user,
      streakDays: nextStreak,
      lastActiveDate: today,
    });
  }, [user, setUser]);

  const activeSession = useMemo(() => {
    return (
      sessions.find((s) => s.id === activeSessionId) ||
      sessions[0] ||
      createEmptySession()
    );
  }, [sessions, activeSessionId]);

  const updateAssistantMessage = (
    targetSessionId: string,
    assistantMsgId: string,
    updater: (msg: ChatMessage) => ChatMessage
  ) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              updatedAt: Date.now(),
              messages: s.messages.map((m) =>
                m.id === assistantMsgId ? updater(m) : m
              ),
            }
          : s
      )
    );
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
      setActivityStatus(null);
    }
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveSessionId(existingEmpty.id);
    } else {
      const created = createEmptySession();
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
    }
    setActiveScreen("chat");
    setActiveQuiz(null);
    setChatError(null);
  };

  const executeAssistantTurn = async (
    targetSessionId: string,
    historyUpToUser: ChatMessage[],
    featureMode: StudyFeatureMode
  ) => {
    const assistantMsgId = `msg-${Date.now()}-a`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      thought: "",
      createdAt: Date.now() + 1,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              updatedAt: Date.now(),
              messages: [...historyUpToUser, assistantMsg],
            }
          : s
      )
    );

    setIsStreaming(true);
    setActivityStatus(
      settings.aiMode === "deep" ? "Thinking deeply..." : "Understanding request..."
    );
    const controller = new AbortController();
    abortRef.current = controller;

    const latestUserMsg = historyUpToUser[historyUpToUser.length - 1];
    const hasAttachments = Boolean(
      latestUserMsg?.attachments && latestUserMsg.attachments.length > 0
    );

    let accumulatedText = "";
    let accumulatedThought = "";

    try {
      // Multi-Intent Routing for natural-language combined commands when no media attachments
      const shouldClassify =
        featureMode === "general" &&
        !hasAttachments &&
        latestUserMsg.content.trim().length > 0;

      const intentResult = shouldClassify
        ? await classifyStudyIntent(
            latestUserMsg.content,
            settings,
            historyUpToUser.slice(0, -1),
            controller.signal
          )
        : { intent: "chat_tutor" as const, tasks: ["text_answer"] as IntentTaskType[] };

      const tasks: IntentTaskType[] =
        intentResult.tasks && intentResult.tasks.length > 0
          ? intentResult.tasks
          : intentResult.intent === "chat_tutor"
            ? ["text_answer"]
            : [intentResult.intent];

      const hasTextTask = tasks.includes("text_answer");
      const artifactTasks = tasks.filter((t) => t !== "text_answer");
      const isSinglePureMCQ =
        tasks.length === 1 && tasks[0] === "mcq_test";

      // 1. Stream Markdown explanation / summary / notes first when requested
      if (hasTextTask) {
        setActivityStatus(
          settings.aiMode === "deep" ? "Thinking deeply..." : "Writing solution..."
        );
        const extraDirective =
          artifactTasks.length > 0
            ? [
                `MULTI-PART REQUEST: You are completing the written part while the interactive component(s) [${artifactTasks.join(
                  ", "
                )}] are generated and attached automatically below your reply.`,
                intentResult.textTaskFocus
                  ? `Specific Written Focus: ${intentResult.textTaskFocus}`
                  : "",
                "Do NOT say you cannot create a mind map, diagram, timetable, or quiz, and do NOT print raw practice MCQ lists in text if an interactive MCQ quiz is already being attached below.",
              ]
                .filter(Boolean)
                .join(" ")
            : undefined;

        await streamStudyChat(historyUpToUser, settings, featureMode, {
          signal: controller.signal,
          extraSystemDirective: extraDirective,
          onThoughtDelta: (chunk) => {
            accumulatedThought += chunk;
            updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
              ...m,
              thought: accumulatedThought,
            }));
          },
          onTextDelta: (chunk) => {
            accumulatedText += chunk;
            updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
              ...m,
              content: accumulatedText,
            }));
          },
        });
      }

      // 2. Generate all requested visual / quiz / schedule artifacts into the SAME reply
      if (artifactTasks.length > 0) {
        const artifactLabels: string[] = [];
        if (artifactTasks.includes("mind_map")) artifactLabels.push("Mind Map");
        if (artifactTasks.includes("diagram_image")) artifactLabels.push("Diagram");
        if (artifactTasks.includes("study_schedule")) artifactLabels.push("Study Plan");
        if (artifactTasks.includes("mcq_test")) artifactLabels.push("MCQ Quiz");
        setActivityStatus(`Building ${artifactLabels.join(" & ")}...`);

        const baseTopic =
          intentResult.topicTitle || latestUserMsg.content;

        const artifactPromises: Array<Promise<void>> = [];

        if (artifactTasks.includes("mind_map")) {
          artifactPromises.push(
            requestMindMap(baseTopic, settings, controller.signal).then(
              (mindMap) => {
                updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
                  ...m,
                  mindMap,
                }));
              }
            )
          );
        }

        if (artifactTasks.includes("diagram_image")) {
          const diagTopic = intentResult.diagramTopic || baseTopic;
          artifactPromises.push(
            requestDiagram(diagTopic, settings, controller.signal).then(
              (diagram) => {
                updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
                  ...m,
                  diagram,
                }));
              }
            )
          );
        }

        if (artifactTasks.includes("study_schedule")) {
          const sp = intentResult.scheduleParams || {};
          artifactPromises.push(
            requestTimetable(
              {
                examName:
                  sp.examName ||
                  `${settings.academicProfile} (${settings.educationBoard})`,
                hoursPerDay: sp.hoursPerDay || 4,
                weakSubjects: sp.weakSubjects || latestUserMsg.content,
              },
              settings,
              controller.signal
            ).then((schedule) => {
              updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
                ...m,
                schedule,
              }));
            })
          );
        }

        if (artifactTasks.includes("mcq_test")) {
          const p = intentResult.mcqParams || {};
          const requestedCount = snapQuestionCount(p.count);
          const validSources: QuestionSource[] = [
            "NCERT / Textbook",
            "Previous Year Questions (PYQs)",
            "Reference Books",
            "Mixed All Sources",
          ];
          const validDifficulties: QuizDifficulty[] = [
            "Easy",
            "Medium",
            "Hard",
            "Exam-Level",
          ];
          const explicitBoard = p.courseBoard?.trim();
          const resolvedBoard = explicitBoard || settings.educationBoard;
          const explicitClass = p.classLevel?.trim();
          const resolvedCourse = explicitClass
            ? `${explicitClass} · ${resolvedBoard}`
            : `${settings.academicProfile} · ${resolvedBoard}`;
          const inferredStream =
            p.stream ||
            settings.academicProfile.match(
              /(Commerce|Science|Arts|Humanities|Engineering|Medical|Management|Law)/i
            )?.[1] ||
            undefined;

          const mcqConfig: MCQConfig = {
            classLevel: explicitClass || undefined,
            stream: inferredStream,
            courseBoard: resolvedBoard,
            classCourse: resolvedCourse,
            subject: p.subject || "General Studies",
            topic: p.topic || baseTopic || "",
            source: validSources.includes(p.source as QuestionSource)
              ? (p.source as QuestionSource)
              : "Mixed All Sources",
            count: requestedCount,
            difficulty: validDifficulties.includes(p.difficulty as QuizDifficulty)
              ? (p.difficulty as QuizDifficulty)
              : "Medium",
            evalMode: "instant",
          };

          artifactPromises.push(
            requestMCQTest(mcqConfig, settings, controller.signal).then((data) => {
              const launchArtifact: MCQLaunchArtifact = {
                testTitle: data.testTitle,
                subject: mcqConfig.subject,
                classCourse: mcqConfig.classCourse,
                count: data.questions.length,
                difficulty: mcqConfig.difficulty,
                questions: data.questions,
                config: mcqConfig,
              };
              updateAssistantMessage(targetSessionId, assistantMsgId, (m) => ({
                ...m,
                mcqLaunch: launchArtifact,
              }));
              // Auto-launch full-screen quiz ONLY for standalone single-intent quiz commands;
              // for combined commands ("notes and 10 MCQs"), keep the clickable quiz card inline!
              if (isSinglePureMCQ) {
                setActiveQuiz({
                  testTitle: data.testTitle,
                  config: mcqConfig,
                  questions: data.questions,
                });
              }
            })
          );
        }

        await Promise.all(artifactPromises);

        // Ensure a helpful summary header exists when no text_answer preceded the artifact(s)
        if (!hasTextTask && !accumulatedText.trim()) {
          updateAssistantMessage(targetSessionId, assistantMsgId, (m) => {
            if (m.content.trim()) return m;
            const createdParts: string[] = [];
            if (m.mindMap) {
              createdParts.push(
                `interactive Mind Map for **${m.mindMap.rootTitle}**`
              );
            }
            if (m.diagram) {
              createdParts.push(
                `labelled study diagram for **${m.diagram.title}**`
              );
            }
            if (m.schedule) {
              createdParts.push(`**${m.schedule.planTitle}**`);
            }
            if (m.mcqLaunch) {
              createdParts.push(
                `**${m.mcqLaunch.testTitle}** (${m.mcqLaunch.questions.length} ${m.mcqLaunch.difficulty} MCQs)`
              );
            }
            const summaryLine =
              createdParts.length > 0
                ? `Here is your ${createdParts.join(" and ")}.`
                : m.content;
            return { ...m, content: summaryLine };
          });
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        // Keep partially streamed text; only drop the assistant bubble if nothing arrived yet
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.filter(
                    (m) =>
                      m.id !== assistantMsgId ||
                      m.content.trim().length > 0 ||
                      Boolean(m.mindMap || m.diagram || m.schedule || m.mcqLaunch)
                  ),
                }
              : s
          )
        );
      } else {
        const friendlyErr = normalizeStudyError(
          err,
          "AI Smart Study encountered a temporary connection issue. Please tap Retry."
        );
        setChatError(friendlyErr.message);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.filter(
                    (m) =>
                      m.id !== assistantMsgId || m.content.trim().length > 0
                  ),
                }
              : s
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setActivityStatus(null);
      abortRef.current = null;
    }
  };

  const handleSendMessage = async (
    text: string,
    attachments: ChatAttachment[],
    featureMode: StudyFeatureMode
  ) => {
    if (isStreaming || abortRef.current) {
      abortRef.current?.abort();
      IndependentAIEngine.cancelPendingRequests();
    }
    setChatError(null);
    const targetSessionId = activeSession.id;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: text,
      attachments: attachments.length > 0 ? attachments : undefined,
      featureMode,
      createdAt: Date.now(),
    };

    const derivedTitle =
      activeSession.messages.length === 0
        ? (text || attachments[0]?.name || "Study Question")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 44)
        : activeSession.title;

    const updatedHistory = [...activeSession.messages, userMsg];

    setSessions((prev) => {
      const exists = prev.some((s) => s.id === targetSessionId);
      const nextList = exists ? prev : [activeSession, ...prev];
      return nextList.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title: derivedTitle,
              featureMode,
              updatedAt: Date.now(),
              messages: updatedHistory,
            }
          : s
      );
    });

    await executeAssistantTurn(targetSessionId, updatedHistory, featureMode);
  };

  const handleEditAndResubmit = async (messageId: string, newContent: string) => {
    const cleaned = newContent.trim();
    if (!cleaned) return;
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
      setActivityStatus(null);
    }
    setChatError(null);

    const targetSessionId = activeSession.id;
    const msgIndex = activeSession.messages.findIndex((m) => m.id === messageId);
    if (msgIndex === -1) return;

    const targetMsg = activeSession.messages[msgIndex];
    const updatedUserMsg: ChatMessage = {
      ...targetMsg,
      content: cleaned,
    };
    const truncatedHistory = [
      ...activeSession.messages.slice(0, msgIndex),
      updatedUserMsg,
    ];

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              updatedAt: Date.now(),
              messages: truncatedHistory,
            }
          : s
      )
    );

    await executeAssistantTurn(
      targetSessionId,
      truncatedHistory,
      targetMsg.featureMode || activeSession.featureMode
    );
  };

  const handleAppendVoiceTurn = (question: string, answer: string) => {
    const q = question.trim();
    const a = answer.trim();
    if (!q || !a) return;

    const targetSessionId = activeSession.id;
    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `msg-${now}-vu`,
      role: "user",
      content: q,
      featureMode: "general",
      createdAt: now,
    };
    const assistantMsg: ChatMessage = {
      id: `msg-${now + 1}-va`,
      role: "assistant",
      content: a,
      createdAt: now + 1,
    };

    setSessions((prev) => {
      const exists = prev.some((s) => s.id === targetSessionId);
      const list = exists ? prev : [activeSession, ...prev];
      return list.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title:
                s.messages.length === 0 ? q.slice(0, 44) : s.title,
              updatedAt: now + 1,
              messages: [...s.messages, userMsg, assistantMsg],
            }
          : s
      );
    });
  };

  const handleRetryLast = async () => {
    if (isStreaming || activeSession.messages.length === 0) return;
    setChatError(null);
    const lastUserIdx = [...activeSession.messages]
      .reverse()
      .findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const cutoff = activeSession.messages.length - lastUserIdx;
    const historyUpToUser = activeSession.messages.slice(0, cutoff);
    const lastUser = historyUpToUser[historyUpToUser.length - 1];
    await executeAssistantTurn(
      activeSession.id,
      historyUpToUser,
      lastUser.featureMode || activeSession.featureMode
    );
  };

  const handleGenerateMCQ = async (config: MCQConfig) => {
    setIsGeneratingMCQ(true);
    setMcqError(null);
    try {
      const data = await requestMCQTest(config, settings);
      setActiveQuiz({
        testTitle: data.testTitle || `${config.subject} Practice Test`,
        config,
        questions: data.questions,
      });
      setMcqModalOpen(false);
      setActiveScreen("chat");
    } catch (err) {
      setMcqError(
        err instanceof Error ? err.message : "Could not generate MCQ test."
      );
    } finally {
      setIsGeneratingMCQ(false);
    }
  };

  const handleFinishTest = (result: MCQTestResult) => {
    setTestResults((prev) => [result, ...prev]);
    if (user) {
      setUser({
        ...user,
        quizzesTaken: user.quizzesTaken + 1,
        totalQuestionsAnswered: user.totalQuestionsAnswered + result.total,
        totalCorrectAnswers: user.totalCorrectAnswers + result.score,
      });
    }
  };

  const handleExplainWeakTopics = (weakTopics: string[], subject: string) => {
    setActiveQuiz(null);
    setActiveScreen("chat");
    const created = createEmptySession();
    created.title = `Weak Topics: ${subject}`.slice(0, 44);

    const prompt = `Explain these weak topics from my ${subject} test: ${weakTopics.join(
      ", "
    )}`;
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: prompt,
      featureMode: "explainer",
      createdAt: Date.now(),
    };

    created.messages = [userMsg];
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);

    window.setTimeout(() => {
      void executeAssistantTurn(created.id, [userMsg], "explainer");
    }, 30);
  };

  const handleSaveScheduleToPlanner = (
    messageId: string,
    schedule: ScheduleArtifact
  ) => {
    setStudyPlan({
      planTitle: schedule.planTitle,
      strategyTip: schedule.strategyTip,
      tasks: schedule.tasks,
      updatedAt: Date.now(),
    });
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId && m.schedule
                  ? { ...m, schedule: { ...m.schedule, saved: true } }
                  : m
              ),
            }
          : s
      )
    );
  };

  const handleClearAllData = async () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActivityStatus(null);
    setChatError(null);

    if (user?.authType === "google") {
      await signOutFirebase();
    }

    try {
      [
        "aiss_user_v1",
        "aiss_settings_v1",
        "aiss_sessions_v1",
        "aiss_active_session_v1",
        "aiss_notes_v1",
        "aiss_tests_v1",
        "aiss_plan_v1",
        "aiss_exams_v1",
      ].forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Ignore storage removal errors in restricted modes
    }

    const freshSession = createEmptySession();
    setSettings(DEFAULT_SETTINGS);
    setSessions([freshSession]);
    setActiveSessionId(freshSession.id);
    setSavedNotes([]);
    setTestResults([]);
    setStudyPlan(null);
    setExams([]);
    setActiveQuiz(null);
    setActiveScreen("chat");
    setSettingsOpen(false);
    setDrawerOpen(false);
    setProfileOpen(false);
    setUser(null);
  };

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (!user) {
    return (
      <>
        <LoginScreen
          educationBoard={settings.educationBoard}
          onChangeBoard={(board) =>
            setSettings({ ...settings, educationBoard: board })
          }
          onLogin={(profile) => setUser(profile)}
        />
        <AppUpdateModal
          open={updateModalOpen}
          currentVersion={currentVersion}
          updateInfo={updateInfo}
          onUpdateNow={handleUpdateNow}
          onAskLater={handleAskLater}
        />
        <UpdatingToast
          visible={isSeamlessUpdating}
          targetVersion={updateInfo?.version}
        />
      </>
    );
  }

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-[#F8FAFC] overflow-hidden">
      {/* Compact Android-Style Top Header Bar (56px) */}
      <header className="shrink-0 h-14 px-2 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19] flex items-center justify-between gap-2 z-30">
        {/* Left Corner: 3-line Hamburger Menu */}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-[#131A2A] transition cursor-pointer shrink-0"
          aria-label="Open menu drawer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Center: AI Smart Study Diamond + Branding + Mode Switcher */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              setActiveQuiz(null);
              setActiveScreen("chat");
            }}
            className="flex items-center gap-2 font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate cursor-pointer"
          >
            <DiamondLogo size={30} variant="icon" animate3D className="shrink-0" />
            <span className="truncate">AI Smart Study</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSettings({
                ...settings,
                aiMode: settings.aiMode === "fast" ? "deep" : "fast",
              })
            }
            title={
              settings.aiMode === "deep"
                ? "AI Smart Study — Deep Study Mode"
                : "AI Smart Study — Instant Mode"
            }
            className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1 border transition cursor-pointer shrink-0 whitespace-nowrap ${
              settings.aiMode === "deep"
                ? "bg-indigo-500/12 border-indigo-500/35 text-indigo-600 dark:text-[#38BDF8]"
                : "bg-cyan-500/12 border-cyan-500/35 text-cyan-700 dark:text-[#06B6D4]"
            }`}
          >
            {settings.aiMode === "deep" ? (
              <>
                <Brain className="w-3 h-3" />
                <span>Deep Study</span>
              </>
            ) : (
              <>
                <Zap className="w-3 h-3" />
                <span>Instant</span>
              </>
            )}
          </button>
        </div>

        {/* Right Corner: User Profile Avatar */}
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl hover:bg-slate-100 dark:hover:bg-[#131A2A] transition cursor-pointer shrink-0"
          aria-label="Open user profile"
        >
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shadow-xs border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white font-display font-bold text-xs flex items-center justify-center shadow-xs">
              {user.name.charAt(0).toUpperCase()}
            </div>
          )}
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeQuiz ? (
          <MCQQuizRunner
            testTitle={activeQuiz.testTitle}
            config={activeQuiz.config}
            questions={activeQuiz.questions}
            onFinishTest={handleFinishTest}
            onAskWeakTopics={handleExplainWeakTopics}
            onExit={() => setActiveQuiz(null)}
          />
        ) : activeScreen === "planner" ? (
          <StudyPlannerView
            settings={settings}
            studyPlan={studyPlan}
            exams={exams}
            reminderPermission={reminderPermission}
            onRequestReminderPermission={requestReminderPermission}
            onTestReminder={triggerTestReminder}
            onUpdatePlan={setStudyPlan}
            onUpdateExams={setExams}
            onBackToChat={() => setActiveScreen("chat")}
          />
        ) : activeScreen === "library" ? (
          <SavedLibraryView
            notes={savedNotes}
            testResults={testResults}
            onDeleteNote={(id) =>
              setSavedNotes((prev) => prev.filter((n) => n.id !== id))
            }
            onDeleteTestResult={(id) =>
              setTestResults((prev) => prev.filter((t) => t.id !== id))
            }
            onExplainWeakTopics={handleExplainWeakTopics}
            onBackToChat={() => setActiveScreen("chat")}
          />
        ) : (
          <StudyChatView
            user={user}
            settings={settings}
            session={activeSession}
            isStreaming={isStreaming}
            activityStatus={activityStatus}
            errorMessage={chatError}
            onSendMessage={handleSendMessage}
            onStopStreaming={() => {
              abortRef.current?.abort();
              setIsStreaming(false);
              setActivityStatus(null);
            }}
            onOpenMCQModal={(prefillTopic) => {
              setMcqInitialTopic(prefillTopic || "");
              setMcqError(null);
              setMcqModalOpen(true);
            }}
            onLaunchMCQFromChat={(artifact) => {
              setActiveQuiz({
                testTitle: artifact.testTitle,
                config: artifact.config,
                questions: artifact.questions,
              });
            }}
            onSaveScheduleToPlanner={handleSaveScheduleToPlanner}
            onSaveNote={(title, subject, content) => {
              setSavedNotes((prev) => [
                {
                  id: `note-${Date.now()}`,
                  title,
                  subject,
                  content,
                  createdAt: Date.now(),
                },
                ...prev,
              ]);
            }}
            onClearError={() => setChatError(null)}
            onRetryLast={handleRetryLast}
            onEditAndResubmit={handleEditAndResubmit}
            onAppendVoiceTurn={handleAppendVoiceTurn}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      {/* Offline Mode Toast */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline · Viewing saved notes & chat history</span>
        </div>
      )}

      {/* Left Slide-Out Navigation Drawer */}
      <NavigationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        sessions={sessions}
        activeSessionId={activeSession.id}
        activeScreen={activeScreen}
        onNewChat={handleNewChat}
        onSelectChat={(id) => {
          setActiveSessionId(id);
          setActiveScreen("chat");
          setActiveQuiz(null);
        }}
        onTogglePinChat={(id) =>
          setSessions((prev) =>
            prev.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s))
          )
        }
        onRenameChat={(id, title) =>
          setSessions((prev) =>
            prev.map((s) => (s.id === id ? { ...s, title } : s))
          )
        }
        onDeleteChat={(id) => {
          setSessions((prev) => {
            const remaining = prev.filter((s) => s.id !== id);
            if (remaining.length === 0) {
              const fresh = createEmptySession();
              setActiveSessionId(fresh.id);
              return [fresh];
            }
            if (id === activeSession.id) {
              setActiveSessionId(remaining[0].id);
            }
            return remaining;
          });
        }}
        onNavigate={(screen) => {
          setActiveQuiz(null);
          setActiveScreen(screen);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* User Profile Sheet */}
      <ProfileSheet
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onUpdateUser={setUser}
        onLogout={() => {
          setProfileOpen(false);
          setUser(null);
        }}
      />

      {/* Personalization & Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        currentVersion={currentVersion}
        updateCheckState={updateCheckState}
        onCheckForUpdates={() => {
          void checkForUpdates(true);
        }}
        onUpdate={setSettings}
        onClearAllData={handleClearAllData}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Interactive MCQ Test Configurator Modal */}
      <MCQConfigModal
        open={mcqModalOpen}
        defaultClassCourse={settings.academicProfile}
        defaultEducationBoard={settings.educationBoard}
        initialTopic={mcqInitialTopic}
        isGenerating={isGeneratingMCQ}
        error={mcqError}
        onClose={() => setMcqModalOpen(false)}
        onGenerate={handleGenerateMCQ}
      />
      {/* Active Study Reminder Toast */}
      <StudyReminderToast
        reminder={activeReminder}
        onDismiss={dismissReminder}
        onSnooze={() => snoozeReminder(5)}
        onMarkDone={markReminderDone}
      />

      {/* In-App Update Manager Popup & Seamless Sync Toast */}
      <AppUpdateModal
        open={updateModalOpen}
        currentVersion={currentVersion}
        updateInfo={updateInfo}
        onUpdateNow={handleUpdateNow}
        onAskLater={handleAskLater}
      />
      <UpdatingToast
        visible={isSeamlessUpdating}
        targetVersion={updateInfo?.version}
      />
    </div>
  );
}
