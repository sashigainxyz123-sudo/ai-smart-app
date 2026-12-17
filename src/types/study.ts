export type ThemeMode = "dark" | "light" | "system";
export type AIMode = "fast" | "deep";
export type AuthType = "google" | "guest";

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  photoURL?: string;
  authType: AuthType;
  streakDays: number;
  lastActiveDate: string;
  quizzesTaken: number;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
}

export interface StudySettings {
  theme: ThemeMode;
  aiMode: AIMode;
  customPersona: string;
  academicProfile: string;
  educationBoard: string;
  language: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  data: string;
  size: number;
}

export type StudyFeatureMode =
  | "general"
  | "doubt"
  | "explainer"
  | "summarizer"
  | "homework";

export type MindMapLayout = "radial" | "topdown" | "horizontal" | "grid";
export type MindMapThemeId = "cyber" | "emerald" | "sunset" | "royal";

export interface MindMapChildNode {
  title: string;
  detail: string;
}

export interface MindMapBranch {
  title: string;
  summary: string;
  children: MindMapChildNode[];
}

export interface MindMapData {
  rootTitle: string;
  subtitle: string;
  recommendedLayout?: MindMapLayout;
  colorTheme?: MindMapThemeId;
  branches: MindMapBranch[];
}

export interface DiagramArtifact {
  title: string;
  caption: string;
  svgMarkup: string;
}

export interface ScheduleArtifact {
  planTitle: string;
  strategyTip: string;
  tasks: StudyTask[];
  saved?: boolean;
}

export interface MCQLaunchArtifact {
  testTitle: string;
  subject: string;
  classCourse: string;
  count: number;
  difficulty: QuizDifficulty;
  questions: MCQQuestion[];
  config: MCQConfig;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thought?: string;
  attachments?: ChatAttachment[];
  featureMode?: StudyFeatureMode;
  mindMap?: MindMapData;
  diagram?: DiagramArtifact;
  schedule?: ScheduleArtifact;
  mcqLaunch?: MCQLaunchArtifact;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  pinned: boolean;
  featureMode: StudyFeatureMode;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface SavedNote {
  id: string;
  title: string;
  subject: string;
  content: string;
  createdAt: number;
}

export interface MCQQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  subtopic: string;
  explanation: string;
  optionExplanations: string[];
}

export type QuestionSource =
  | "NCERT / Textbook"
  | "Previous Year Questions (PYQs)"
  | "Reference Books"
  | "Mixed All Sources";

export type QuizDifficulty = "Easy" | "Medium" | "Hard" | "Exam-Level";

export interface MCQConfig {
  classLevel?: string;
  stream?: string;
  courseBoard?: string;
  classCourse: string;
  subject: string;
  topic: string;
  source: QuestionSource;
  count: 5 | 10 | 15 | 20 | 30 | 50;
  difficulty: QuizDifficulty;
  evalMode: "instant" | "exam";
}

export interface MCQTestResult {
  id: string;
  testTitle: string;
  config: MCQConfig;
  questions: MCQQuestion[];
  answers: Record<number, number>;
  score: number;
  total: number;
  timeSpentSeconds: number;
  weakTopics: string[];
  createdAt: number;
}

export type RepeatSchedule = "once" | "daily" | "weekdays" | "custom";

export interface StudyTask {
  id: string;
  day: string;
  timeSlot: string;
  subject: string;
  topic: string;
  durationMinutes: number;
  priority: "High" | "Medium" | "Low";
  completed: boolean;
  date?: string;
  startTime?: string;
  endTime?: string;
  repeat?: RepeatSchedule;
  customDays?: string[];
  reminderEnabled?: boolean;
}

export interface ExamCountdown {
  id: string;
  examName: string;
  examDate: string;
}

export interface StudyPlan {
  planTitle: string;
  strategyTip: string;
  tasks: StudyTask[];
  updatedAt: number;
}
