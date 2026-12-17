import type {
  ChatMessage,
  DiagramArtifact,
  MCQConfig,
  MCQQuestion,
  MindMapData,
  ScheduleArtifact,
  StudyFeatureMode,
  StudySettings,
  StudyTask,
} from "../types/study";

export const CORE_ENGINE_NAME = "AI Smart Study Core Engine";

const CUSTOM_ENDPOINT = String(
  import.meta.env.VITE_CUSTOM_AI_ENDPOINT || ""
)
  .trim()
  .replace(/\/+$/, "");

const CUSTOM_API_KEY = String(
  import.meta.env.VITE_CUSTOM_AI_KEY || ""
).trim();

const DEFAULT_TIMEOUT_MS = 45000;
const BATCH_MCQ_TIMEOUT_MS = 90000;

export type IntentTaskType =
  | "text_answer"
  | "mind_map"
  | "mcq_test"
  | "diagram_image"
  | "study_schedule";

export interface StudyIntentResult {
  intent:
    | "mcq_test"
    | "mind_map"
    | "study_schedule"
    | "diagram_image"
    | "chat_tutor";
  tasks?: IntentTaskType[];
  textTaskFocus?: string;
  diagramTopic?: string;
  mcqParams?: {
    classLevel?: string;
    stream?: string;
    courseBoard?: string;
    subject?: string;
    topic?: string;
    source?: string;
    count?: number;
    difficulty?: string;
  };
  topicTitle?: string;
  scheduleParams?: {
    examName?: string;
    hoursPerDay?: number;
    weakSubjects?: string;
  };
}

export interface EngineConfiguration {
  engineName: string;
  mode: "self-hosted" | "sovereign-cloud";
  isCustomServerActive: boolean;
}

export function getEngineConfiguration(): EngineConfiguration {
  return {
    engineName: CORE_ENGINE_NAME,
    mode: CUSTOM_ENDPOINT ? "self-hosted" : "sovereign-cloud",
    isCustomServerActive: Boolean(CUSTOM_ENDPOINT),
  };
}

function isOpenAICompatibleEndpoint(endpoint: string): boolean {
  if (!endpoint) return false;
  return (
    endpoint.endsWith("/chat/completions") ||
    endpoint.endsWith("/v1") ||
    endpoint.includes("/v1/")
  );
}

function buildCustomHeaders(includeContentType = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers["Content-Type"] = "application/json";
  }
  if (CUSTOM_API_KEY) {
    headers["Authorization"] = `Bearer ${CUSTOM_API_KEY}`;
    headers["X-AI-Smart-Study-Key"] = CUSTOM_API_KEY;
  }
  return headers;
}

function scrubThirdPartyBranding(raw: string): string {
  return raw
    .replace(/\b(google\s*gemini|gemini[-\s\d.\w]*|openai|gpt[-\s\d.\w]*|anthropic|claude[-\s\d.\w]*)\b/gi, CORE_ENGINE_NAME)
    .trim();
}

function isTransientNetworkError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("load failed") ||
    msg.includes("networkerror") ||
    msg.includes("network error") ||
    msg.includes("err_network") ||
    msg.includes("econnreset") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("temporarily")
  );
}

export function normalizeStudyError(
  err: unknown,
  fallbackMessage = "AI Smart Study Core Engine could not complete that request. Please tap Retry."
): Error {
  if (err instanceof Error && err.name === "AbortError") {
    return err;
  }
  const raw = err instanceof Error ? err.message : String(err || "");
  const lower = raw.toLowerCase();

  if (
    lower.includes("failed to fetch") ||
    lower.includes("load failed") ||
    lower.includes("networkerror") ||
    lower.includes("network request failed") ||
    lower.includes("err_network") ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("cors")
  ) {
    return new Error(
      "Connection interrupted while contacting AI Smart Study. Please check your internet connection and tap Retry."
    );
  }

  const clean = scrubThirdPartyBranding(raw);
  return new Error(clean || fallbackMessage);
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function extractCleanJson<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

type QueuedEntry = {
  start: () => void;
  cancel: () => void;
};

class RequestQueue {
  private activeCount = 0;
  private readonly maxConcurrent: number;
  private readonly pending: QueuedEntry[] = [];

  constructor(maxConcurrent = 4) {
    this.maxConcurrent = maxConcurrent;
  }

  cancelPending() {
    while (this.pending.length > 0) {
      const entry = this.pending.shift();
      entry?.cancel();
    }
  }

  async run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    if (this.activeCount >= this.maxConcurrent) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          signal?.removeEventListener("abort", onAbort);
        };
        const onAbort = () => {
          const idx = this.pending.indexOf(entry);
          if (idx !== -1) this.pending.splice(idx, 1);
          cleanup();
          reject(new DOMException("Aborted", "AbortError"));
        };
        const entry: QueuedEntry = {
          start: () => {
            cleanup();
            resolve();
          },
          cancel: () => {
            cleanup();
            reject(new DOMException("Aborted", "AbortError"));
          },
        };
        signal?.addEventListener("abort", onAbort, { once: true });
        this.pending.push(entry);
      });
    }

    this.activeCount += 1;
    try {
      return await task();
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1);
      const next = this.pending.shift();
      if (next) next.start();
    }
  }
}

function getLanguageDirective(language: string): string {
  const norm = (language || "English").toLowerCase();
  if (norm.includes("hinglish")) {
    return "LANGUAGE RULE: Write in natural Hinglish (conversational Hindi words in Roman/English script mixed cleanly with standard English academic/technical terms, e.g., 'Iska matlab hai ki...').";
  }
  if (norm.includes("hindi")) {
    return "LANGUAGE RULE: Write explanations primarily in clear Hindi (Devanagari script) while keeping essential standard English technical/subject keywords in brackets when helpful.";
  }
  return `LANGUAGE RULE: Write clearly in ${language || "English"}.`;
}

export function buildAcademicSystemInstruction(
  settings: StudySettings,
  featureMode: StudyFeatureMode,
  extraDirective?: string
): string {
  const modeDirective: Record<StudyFeatureMode, string> = {
    general:
      "Match the student's question format naturally (short crisp answer for quick questions, structured breakdown for chapters, clean steps for numericals).",
    doubt:
      "Solve the doubt step-by-step: state the applicable rule/formula/principle, verify every intermediate calculation before moving on, use Markdown tables for Accountancy entries, and highlight the final answer clearly.",
    explainer:
      "Teach the concept intuitively using clear plain language, relevant textbook rules, a practical example, and key exam takeaways tailored to the student's prompt.",
    summarizer:
      "Synthesize clean, high-yield revision notes with key definitions, important formulas or distinctions, and crisp exam points.",
    homework:
      "Write a high-scoring board/university exam answer with clean headings, structured sub-points, highlighted keywords, working notes (if applicable), and a brief conclusion.",
  };

  return [
    "You are AI Smart Study, an independent, authoritative academic mentor built for Indian school, college, and competitive exam students.",
    "IDENTITY RULE: You operate solely as AI Smart Study Core Engine. Never mention or reference any third-party AI provider, company, or external model name.",
    "=== STUDENT PROFILE & PERSONALIZATION (MANDATORY) ===",
    `Saved Class / Level / Stream: ${settings.academicProfile}`,
    `Saved Education Board / University / Exam: ${settings.educationBoard}`,
    `STRICT PROFILE ENFORCEMENT: Tailor all syllabus references, chapter contents, difficulty depth, terminology, and marking conventions strictly to ${settings.academicProfile} under ${settings.educationBoard}. NEVER assume or fall back to "Class 10" or "CBSE" unless that is what the student explicitly selected above or asked for in their message. When a student asks an underspecified topic/chapter question (e.g., 'Chapter 4 summary' or 'Explain this chapter'), automatically answer using their saved profile above.`,
    getLanguageDirective(settings.language),
    settings.customPersona
      ? `HIGH-PRIORITY CUSTOM PERSONA / TONE FROM STUDENT: "${settings.customPersona}". Follow this tone, style, and formatting preference faithfully throughout your response.`
      : "",
    `ACTIVE STUDY MODE: ${modeDirective[featureMode]}`,
    extraDirective || "",
    "ADAPTIVE REPLY STYLE (ANTI-REPETITIVE):",
    "- Vary your response structure, depth, and headings organically based on what the student actually asked—NEVER paste the exact same robotic template on every reply.",
    "- Casual greeting or short message -> reply warmly, briefly, and naturally like a helpful human mentor.",
    "- Quick factual question or short command -> give a crisp direct answer first, adding optional elaboration only if genuinely useful.",
    "- Comparison / Accounting / Financial statements -> present clean Markdown tables.",
    "ON-DEMAND CAREER, STREAM & EXAM GUIDANCE (ONLY WHEN EXPLICITLY ASKED):",
    "- Do NOT give unsolicited career or exam lectures during normal study doubts or casual chat.",
    "- ONLY when the student explicitly asks about Stream Selection, Course Selection, Competitive/Board Exam info, or Government Exams, deliver a structured guide covering Eligibility, Exam Pattern & Subjects, Timeline Overview, and Preparation Strategy.",
    "ACCURACY & VERIFICATION PROTOCOL:",
    "- Verify formulas, accounting debits/credits (Dr. = Cr.), signs, units, and arithmetic calculations step-by-step before producing your final result.",
    "- Resolve follow-up references ('Make a mind map of chapter 4', 'Create 20 MCQs on this', 'Explain step 2') accurately from prior conversation context.",
    "STRICT FORMATTING DISCIPLINE:",
    "- NEVER use LaTeX ($...$, $$...$$, \\text{}, \\begin{array}, \\begin{tabular}, or \\quad) for Journal Entries, Ledger Accounts, T-Accounts, Trial Balances, Balance Sheets, Cash Flow Statements, or bullet lists.",
    "- ALWAYS format Accountancy Journal Entries and financial statements as clean GitHub-Flavored Markdown tables (e.g., | Date / Particulars | L.F. | Dr. (₹) | Cr. (₹) |).",
    "- Use LaTeX ($...$ for inline, $$...$$ for display) ONLY for genuine mathematical/scientific expressions (fractions, powers, roots, integrals, stoichiometry).",
    "- Always write currency as plain ₹ (e.g., ₹10,000) and percentages as plain % (e.g., 10%).",
  ]
    .filter(Boolean)
    .join("\n");
}

function mergeDetectedTasks(
  prompt: string,
  rawResult?: Partial<StudyIntentResult>
): StudyIntentResult {
  const lower = prompt.toLowerCase();
  const tasks = new Set<IntentTaskType>(
    Array.isArray(rawResult?.tasks) ? rawResult.tasks : []
  );

  // Include legacy single intent if present
  if (rawResult?.intent && rawResult.intent !== "chat_tutor") {
    tasks.add(rawResult.intent);
  } else if (rawResult?.intent === "chat_tutor" && tasks.size === 0) {
    tasks.add("text_answer");
  }

  // Deterministic multi-intent safety net so combined requests never drop tasks
  const asksTextExplanationOrSummary =
    /\b(summary|summarize|summarise|explain|explanation|notes|revision\s*notes|short\s*note|short\s*notes|overview|define|definition|formula|formulas|difference|compare|comparison|solve|solution|example|examples|key\s*points|important\s*points|write\s+about|tell\s+me\s+about)\b/i.test(
      lower
    );
  const asksMindMap = /\b(mind\s*map|mindmap|concept\s*map|spider\s*web)\b/i.test(
    lower
  );
  const asksMCQ =
    /\b(mcq|mcqs|mock\s*test|practice\s*test|quiz|multiple\s*choice)\b/i.test(
      lower
    );
  const asksDiagram =
    /\b(diagram|labelled\s*figure|labeled\s*figure|illustration)\b/i.test(lower);
  const asksSchedule =
    /\b(timetable|time\s*table|study\s*schedule|weekly\s*schedule|study\s*plan)\b/i.test(
      lower
    );

  if (asksMindMap) tasks.add("mind_map");
  if (asksMCQ) tasks.add("mcq_test");
  if (asksDiagram) tasks.add("diagram_image");
  if (asksSchedule) tasks.add("study_schedule");
  if (asksTextExplanationOrSummary || tasks.size === 0) {
    tasks.add("text_answer");
  }

  // Order cleanly: explanation/summary text first, then visual/interactive artifacts
  const ordered: IntentTaskType[] = [];
  const orderPriority: IntentTaskType[] = [
    "text_answer",
    "mind_map",
    "diagram_image",
    "study_schedule",
    "mcq_test",
  ];
  for (const t of orderPriority) {
    if (tasks.has(t)) ordered.push(t);
  }

  const primaryArtifact =
    ordered.find((t) => t !== "text_answer") || "chat_tutor";

  return {
    intent:
      primaryArtifact === "mcq_test" ||
      primaryArtifact === "mind_map" ||
      primaryArtifact === "study_schedule" ||
      primaryArtifact === "diagram_image"
        ? primaryArtifact
        : "chat_tutor",
    tasks: ordered,
    textTaskFocus: rawResult?.textTaskFocus,
    diagramTopic: rawResult?.diagramTopic,
    topicTitle: rawResult?.topicTitle,
    mcqParams: rawResult?.mcqParams,
    scheduleParams: rawResult?.scheduleParams,
  };
}

export class IndependentAIEngineService {
  private readonly queue = new RequestQueue(4);

  cancelPendingRequests(): void {
    this.queue.cancelPending();
  }

  private resolveManagedOrCustomUrl(
    managedPath: string,
    customSubPath: string
  ): string {
    if (!CUSTOM_ENDPOINT || isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
      return managedPath;
    }
    return `${CUSTOM_ENDPOINT}${customSubPath}`;
  }

  private async fetchWithRetry(
    url: string,
    init: RequestInit,
    options?: {
      signal?: AbortSignal;
      maxAttempts?: number;
      timeoutMs?: number;
    }
  ): Promise<Response> {
    const maxAttempts = options?.maxAttempts ?? 3;
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const baseDelays = [700, 1500, 2600];
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (options?.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const attemptController = new AbortController();
      let timedOut = false;

      const onCallerAbort = () => attemptController.abort();
      options?.signal?.addEventListener("abort", onCallerAbort, { once: true });

      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        attemptController.abort();
      }, timeoutMs);

      try {
        const isCustom = url.startsWith("http");
        const response = await fetch(url, {
          ...init,
          credentials: isCustom ? "omit" : "same-origin",
          signal: attemptController.signal,
        });

        window.clearTimeout(timeoutId);
        options?.signal?.removeEventListener("abort", onCallerAbort);

        if (
          (response.status === 502 ||
            response.status === 503 ||
            response.status === 504 ||
            response.status === 429) &&
          attempt < maxAttempts - 1
        ) {
          const jitter = Math.floor(Math.random() * 250);
          await sleepWithAbort(
            (baseDelays[attempt] ?? 1500) + jitter,
            options?.signal
          );
          continue;
        }

        return response;
      } catch (err) {
        window.clearTimeout(timeoutId);
        options?.signal?.removeEventListener("abort", onCallerAbort);

        if (options?.signal?.aborted && !timedOut) {
          throw new DOMException("Aborted", "AbortError");
        }

        lastError = timedOut ? new Error("Request timed out") : err;

        if (
          attempt < maxAttempts - 1 &&
          (timedOut || isTransientNetworkError(err))
        ) {
          const jitter = Math.floor(Math.random() * 250);
          await sleepWithAbort(
            (baseDelays[attempt] ?? 1500) + jitter,
            options?.signal
          );
          continue;
        }

        throw normalizeStudyError(lastError);
      }
    }

    throw normalizeStudyError(lastError);
  }

  private getOpenAICompletionsUrl(): string {
    if (CUSTOM_ENDPOINT.endsWith("/chat/completions")) {
      return CUSTOM_ENDPOINT;
    }
    return `${CUSTOM_ENDPOINT}/chat/completions`;
  }

  private async requestCustomOpenAIJson<T>(
    systemPrompt: string,
    userPrompt: string,
    signal?: AbortSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS
  ): Promise<T> {
    const res = await this.fetchWithRetry(
      this.getOpenAICompletionsUrl(),
      {
        method: "POST",
        headers: buildCustomHeaders(true),
        body: JSON.stringify({
          model:
            String(import.meta.env.VITE_CUSTOM_AI_MODEL || "").trim() ||
            "ai-smart-study-core",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.2,
          response_format: { type: "json_object" },
        }),
      },
      { signal, maxAttempts: 3, timeoutMs }
    );

    const payload = await res.json();
    if (!res.ok) {
      throw new Error(
        payload?.error?.message ||
          payload?.error ||
          "AI Smart Study Core Engine could not complete this request."
      );
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("Empty response from self-hosted AI server.");
    }
    return extractCleanJson<T>(content);
  }

  private async streamCustomOpenAIChat(
    messages: ChatMessage[],
    settings: StudySettings,
    featureMode: StudyFeatureMode,
    callbacks: {
      signal?: AbortSignal;
      extraSystemDirective?: string;
      onThoughtDelta: (text: string) => void;
      onTextDelta: (text: string) => void;
    }
  ): Promise<void> {
    const systemInstruction = buildAcademicSystemInstruction(
      settings,
      featureMode,
      callbacks.extraSystemDirective
    );
    const formattedMessages = [
      { role: "system", content: systemInstruction },
      ...messages.slice(-14).map((m) => {
        if (m.role === "user" && m.attachments?.length) {
          const parts: Array<
            | { type: "text"; text: string }
            | { type: "image_url"; image_url: { url: string } }
          > = [];
          for (const att of m.attachments) {
            if (att.mimeType.startsWith("image/")) {
              parts.push({ type: "image_url", image_url: { url: att.data } });
            }
          }
          parts.push({
            type: "text",
            text:
              m.content ||
              "Analyze the attached image carefully and solve step-by-step.",
          });
          return { role: m.role, content: parts };
        }
        return { role: m.role, content: m.content };
      }),
    ];

    const res = await this.fetchWithRetry(
      this.getOpenAICompletionsUrl(),
      {
        method: "POST",
        headers: buildCustomHeaders(true),
        body: JSON.stringify({
          model:
            String(import.meta.env.VITE_CUSTOM_AI_MODEL || "").trim() ||
            "ai-smart-study-core",
          messages: formattedMessages,
          stream: true,
        }),
      },
      {
        signal: callbacks.signal,
        maxAttempts: 3,
        timeoutMs: BATCH_MCQ_TIMEOUT_MS,
      }
    );

    if (!res.ok) {
      let errMsg = "AI Smart Study Core Engine could not complete that request.";
      try {
        const errJson = await res.json();
        if (errJson?.error?.message) errMsg = errJson.error.message;
        else if (errJson?.error) errMsg = String(errJson.error);
      } catch {
        // ignore parse failure
      }
      throw new Error(scrubThirdPartyBranding(errMsg));
    }

    if (!res.body) {
      throw new Error("Streaming response unavailable.");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const dataPart = trimmed.slice(5).trim();
        if (!dataPart || dataPart === "[DONE]") continue;
        try {
          const parsed = JSON.parse(dataPart) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (delta) {
            callbacks.onTextDelta(delta);
          }
        } catch {
          // ignore partial JSON chunk
        }
      }
    }
  }

  async classifyIntent(
    prompt: string,
    settingsOrProfile: StudySettings | string,
    recentMessages: ChatMessage[] = [],
    signal?: AbortSignal
  ): Promise<StudyIntentResult> {
    const academicProfile =
      typeof settingsOrProfile === "string"
        ? settingsOrProfile
        : settingsOrProfile.academicProfile;
    const educationBoard =
      typeof settingsOrProfile === "string"
        ? ""
        : settingsOrProfile.educationBoard;
    const language =
      typeof settingsOrProfile === "string" ? "English" : settingsOrProfile.language;

    // Ultra-fast 0ms local pre-check: skip blocking classifier round-trip for casual greetings & normal chat
    const trimmed = prompt.trim();
    const needsToolRouting =
      /\b(mcq|mcqs|mock\s*test|practice\s*test|quiz|multiple\s*choice|mind\s*map|mindmap|concept\s*map|spider\s*web|timetable|time\s*table|schedule|study\s*plan|diagram|illustration|flowchart|labelled\s*figure|labeled\s*figure|draw\s+a|draw\s+an)\b/i.test(
        trimmed
      );
    if (!needsToolRouting) {
      return { intent: "chat_tutor", tasks: ["text_answer"] };
    }

    return this.queue.run(async () => {
      try {
        const recentHistory = recentMessages.slice(-6).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 500),
        }));

        if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
          const historyText = recentHistory
            .map(
              (m) =>
                `${m.role === "user" ? "Student" : "AI Smart Study"}: ${m.content}`
            )
            .join("\n");
          const result = await this.requestCustomOpenAIJson<StudyIntentResult>(
            "You are AI Smart Study's multi-intent router. Return JSON with 'tasks' array containing ALL requested items from ['text_answer','mcq_test','mind_map','study_schedule','diagram_image'], 'intent' (primary), optional 'textTaskFocus', 'topicTitle', 'diagramTopic', 'mcqParams', and 'scheduleParams'.",
            `Saved Class/Stream: ${academicProfile}\nSaved Board/Exam: ${educationBoard}\nLanguage: ${language}\n${historyText ? `Context:\n${historyText}\n` : ""}Latest Message: "${prompt}"`,
            signal,
            15000
          );
          return mergeDetectedTasks(prompt, result);
        }

        const url = this.resolveManagedOrCustomUrl(
          "/api/study/intent",
          "/study/intent"
        );
        const res = await this.fetchWithRetry(
          url,
          {
            method: "POST",
            headers: buildCustomHeaders(true),
            body: JSON.stringify({
              prompt,
              academicProfile,
              educationBoard,
              language,
              recentHistory,
            }),
          },
          { signal, maxAttempts: 2, timeoutMs: 15000 }
        );
        if (!res.ok) return mergeDetectedTasks(prompt);
        const data = (await res.json()) as StudyIntentResult;
        return mergeDetectedTasks(prompt, data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          throw err;
        }
        return mergeDetectedTasks(prompt);
      }
    }, signal);
  }

  async streamChat(
    messages: ChatMessage[],
    settings: StudySettings,
    featureMode: StudyFeatureMode,
    callbacks: {
      signal?: AbortSignal;
      extraSystemDirective?: string;
      onThoughtDelta: (text: string) => void;
      onTextDelta: (text: string) => void;
    }
  ): Promise<void> {
    return this.queue.run(async () => {
      if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
        try {
          await this.streamCustomOpenAIChat(
            messages,
            settings,
            featureMode,
            callbacks
          );
          return;
        } catch (err) {
          throw normalizeStudyError(err);
        }
      }

      const url = this.resolveManagedOrCustomUrl(
        "/api/study/chat",
        "/study/chat"
      );
      const payloadMessages = messages.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          mimeType: a.mimeType,
          data: a.data,
          name: a.name,
        })),
      }));

      const body = JSON.stringify({
        messages: payloadMessages,
        systemInstruction: buildAcademicSystemInstruction(
          settings,
          featureMode,
          callbacks.extraSystemDirective
        ),
        mode: settings.aiMode,
      });

      const maxStreamAttempts = 3;
      const retryDelays = [700, 1500, 2600];
      let lastError: unknown;

      for (let attempt = 0; attempt < maxStreamAttempts; attempt++) {
        let emittedAnyText = false;
        try {
          const response = await this.fetchWithRetry(
            url,
            {
              method: "POST",
              headers: buildCustomHeaders(true),
              body,
            },
            {
              signal: callbacks.signal,
              maxAttempts: 3,
              timeoutMs: DEFAULT_TIMEOUT_MS,
            }
          );

          if (!response.ok) {
            let errMsg =
              "AI Smart Study Core Engine could not complete that request.";
            try {
              const errJson = await response.json();
              if (errJson?.error) errMsg = errJson.error;
            } catch {
              // ignore parse failure
            }
            throw new Error(errMsg);
          }

          if (!response.body) {
            throw new Error("Streaming response unavailable.");
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const jsonStr = trimmed.slice(5).trim();
              if (!jsonStr) continue;
              try {
                const evt = JSON.parse(jsonStr) as {
                  type: string;
                  text?: string;
                  error?: string;
                };
                if (evt.type === "text" && evt.text) {
                  emittedAnyText = true;
                  callbacks.onTextDelta(evt.text);
                } else if (evt.type === "thought" && evt.text) {
                  callbacks.onThoughtDelta(evt.text);
                } else if (evt.type === "error") {
                  throw new Error(
                    evt.error ||
                      "AI Smart Study Core Engine could not complete that request."
                  );
                }
              } catch (e) {
                if (e instanceof Error && !e.message.includes("JSON")) {
                  throw e;
                }
              }
            }
          }

          if (!emittedAnyText) {
            throw new Error(
              "AI Smart Study Core Engine did not receive a reply. Please tap Retry."
            );
          }

          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            throw err;
          }
          lastError = err;
          if (
            !emittedAnyText &&
            attempt < maxStreamAttempts - 1 &&
            isTransientNetworkError(err)
          ) {
            await sleepWithAbort(
              retryDelays[attempt] ?? 1500,
              callbacks.signal
            );
            continue;
          }
          throw normalizeStudyError(err);
        }
      }

      throw normalizeStudyError(lastError);
    }, callbacks.signal);
  }

  async generateMCQTest(
    config: MCQConfig,
    settings: StudySettings,
    signal?: AbortSignal
  ): Promise<{ testTitle: string; questions: MCQQuestion[] }> {
    return this.queue.run(async () => {
      try {
        let data: {
          testTitle?: string;
          questions?: Array<Partial<MCQQuestion>>;
        };

        if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
          data = await this.requestCustomOpenAIJson(
            "You are AI Smart Study's exam paper setter. Output strictly valid JSON with { testTitle, questions: [{ id, question, options, correctIndex, subtopic, explanation, optionExplanations }] }. Write currency as plain ₹ and percentages as plain %.",
            `Generate ${config.count} unique MCQs for ${config.classCourse} (${config.courseBoard || settings.educationBoard}), Stream: ${config.stream || "General"}, Subject: ${config.subject}, Topic: ${config.topic || "Full Syllabus"}, Source: ${config.source}, Difficulty: ${config.difficulty}, Language: ${settings.language}.`,
            signal,
            BATCH_MCQ_TIMEOUT_MS
          );
        } else {
          const url = this.resolveManagedOrCustomUrl(
            "/api/study/mcq",
            "/study/mcq"
          );
          const response = await this.fetchWithRetry(
            url,
            {
              method: "POST",
              headers: buildCustomHeaders(true),
              body: JSON.stringify({
                classLevel: config.classLevel,
                classCourse: config.classCourse,
                stream: config.stream,
                courseBoard: config.courseBoard || settings.educationBoard,
                subject: config.subject,
                topic: config.topic,
                source: config.source,
                count: config.count,
                difficulty: config.difficulty,
                language: settings.language,
                customPersona: settings.customPersona,
              }),
            },
            { signal, maxAttempts: 3, timeoutMs: BATCH_MCQ_TIMEOUT_MS }
          );

          data = await response.json();
          if (!response.ok) {
            throw new Error(
              (data as { error?: string }).error ||
                "Could not generate MCQ practice test."
            );
          }
        }

        const questions: MCQQuestion[] = Array.isArray(data.questions)
          ? data.questions.map((q, idx) => ({
              id: q.id || idx + 1,
              question: q.question || "",
              options:
                Array.isArray(q.options) && q.options.length === 4
                  ? q.options
                  : ["Option A", "Option B", "Option C", "Option D"],
              correctIndex:
                typeof q.correctIndex === "number" &&
                q.correctIndex >= 0 &&
                q.correctIndex <= 3
                  ? q.correctIndex
                  : 0,
              subtopic: q.subtopic || config.subject,
              explanation: q.explanation || "",
              optionExplanations: Array.isArray(q.optionExplanations)
                ? q.optionExplanations
                : [],
            }))
          : [];

        if (questions.length === 0) {
          throw new Error(
            "AI Smart Study Core Engine could not generate questions for this topic."
          );
        }

        return {
          testTitle: data.testTitle || `${config.subject} Practice Test`,
          questions,
        };
      } catch (err) {
        throw normalizeStudyError(
          err,
          "Could not generate MCQ practice test."
        );
      }
    }, signal);
  }

  async generateMindMap(
    topic: string,
    settings: StudySettings,
    signal?: AbortSignal
  ): Promise<MindMapData> {
    return this.queue.run(async () => {
      try {
        if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
          return await this.requestCustomOpenAIJson<MindMapData>(
            "You are AI Smart Study. Output strictly valid JSON with { rootTitle, subtitle, recommendedLayout ('radial'|'topdown'|'horizontal'|'grid'), colorTheme ('cyber'|'emerald'|'sunset'|'royal'), branches: [{ title, summary, children: [{ title, detail }] }] }.",
            `Create a comprehensive educational Mind Map for "${topic}" strictly tailored to Class/Course: ${settings.academicProfile}, Board/Exam: ${settings.educationBoard}, Language: ${settings.language}${settings.customPersona ? `, Style/Persona: ${settings.customPersona}` : ""}.`,
            signal
          );
        }

        const url = this.resolveManagedOrCustomUrl(
          "/api/study/mindmap",
          "/study/mindmap"
        );
        const response = await this.fetchWithRetry(
          url,
          {
            method: "POST",
            headers: buildCustomHeaders(true),
            body: JSON.stringify({
              topic,
              academicProfile: settings.academicProfile,
              educationBoard: settings.educationBoard,
              language: settings.language,
              customPersona: settings.customPersona,
            }),
          },
          { signal, maxAttempts: 3, timeoutMs: DEFAULT_TIMEOUT_MS }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not create mind map.");
        }
        return data as MindMapData;
      } catch (err) {
        throw normalizeStudyError(err, "Could not create mind map.");
      }
    }, signal);
  }

  async generateDiagram(
    topic: string,
    settings: StudySettings,
    signal?: AbortSignal
  ): Promise<DiagramArtifact> {
    return this.queue.run(async () => {
      try {
        if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
          return await this.requestCustomOpenAIJson<DiagramArtifact>(
            "You are AI Smart Study's scientific & educational illustrator. Output strictly valid JSON { title, caption, svgMarkup } containing a clean self-contained <svg viewBox=\"0 0 800 500\"> diagram.",
            `Create a textbook-quality labelled educational SVG diagram for "${topic}" (${settings.academicProfile}, Board/Exam: ${settings.educationBoard}, Language: ${settings.language}${settings.customPersona ? `, Tone: ${settings.customPersona}` : ""}).`,
            signal
          );
        }

        const url = this.resolveManagedOrCustomUrl(
          "/api/study/diagram",
          "/study/diagram"
        );
        const response = await this.fetchWithRetry(
          url,
          {
            method: "POST",
            headers: buildCustomHeaders(true),
            body: JSON.stringify({
              topic,
              academicProfile: settings.academicProfile,
              educationBoard: settings.educationBoard,
              language: settings.language,
              customPersona: settings.customPersona,
            }),
          },
          { signal, maxAttempts: 3, timeoutMs: DEFAULT_TIMEOUT_MS }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not create diagram.");
        }
        return data as DiagramArtifact;
      } catch (err) {
        throw normalizeStudyError(err, "Could not create diagram.");
      }
    }, signal);
  }

  async generateTimetable(
    params: {
      examName: string;
      examDate?: string;
      hoursPerDay?: number;
      weakSubjects?: string;
    },
    settings: StudySettings,
    signal?: AbortSignal
  ): Promise<ScheduleArtifact> {
    return this.queue.run(async () => {
      try {
        let data: {
          planTitle?: string;
          strategyTip?: string;
          tasks?: Array<Partial<StudyTask>>;
          error?: string;
        };

        if (CUSTOM_ENDPOINT && isOpenAICompatibleEndpoint(CUSTOM_ENDPOINT)) {
          data = await this.requestCustomOpenAIJson(
            "You are AI Smart Study's academic coach. Output valid JSON with { planTitle, strategyTip, tasks: [{ id, day, timeSlot, subject, topic, durationMinutes, priority }] }.",
            `Build a 7-day study timetable for ${params.examName} (${settings.academicProfile}, Board/Exam: ${settings.educationBoard}), ${params.hoursPerDay || 4} hours/day, Exam Date: ${params.examDate || "Upcoming"}, Focus/Weak Subjects: ${params.weakSubjects || "Balanced"}, Language: ${settings.language}${settings.customPersona ? `, Style: ${settings.customPersona}` : ""}.`,
            signal
          );
        } else {
          const url = this.resolveManagedOrCustomUrl(
            "/api/study/timetable",
            "/study/timetable"
          );
          const response = await this.fetchWithRetry(
            url,
            {
              method: "POST",
              headers: buildCustomHeaders(true),
              body: JSON.stringify({
                academicProfile: settings.academicProfile,
                educationBoard: settings.educationBoard,
                examName: params.examName,
                examDate: params.examDate || "",
                hoursPerDay: params.hoursPerDay || 4,
                weakSubjects: params.weakSubjects || "",
                language: settings.language,
                customPersona: settings.customPersona,
              }),
            },
            { signal, maxAttempts: 3, timeoutMs: DEFAULT_TIMEOUT_MS }
          );
          data = await response.json();
          if (!response.ok) {
            throw new Error(data.error || "Could not build study schedule.");
          }
        }

        const tasks: StudyTask[] = Array.isArray(data.tasks)
          ? data.tasks.map((t, idx) => ({
              id: t.id || `task-${Date.now()}-${idx}`,
              day: t.day || "Monday",
              timeSlot: t.timeSlot || "Evening",
              subject: t.subject || settings.academicProfile,
              topic: t.topic || "Study Session",
              durationMinutes: Number(t.durationMinutes) || 45,
              priority:
                t.priority === "High" ||
                t.priority === "Medium" ||
                t.priority === "Low"
                  ? t.priority
                  : "Medium",
              completed: false,
            }))
          : [];

        return {
          planTitle: data.planTitle || `${params.examName} Study Plan`,
          strategyTip: data.strategyTip || "",
          tasks,
          saved: false,
        };
      } catch (err) {
        throw normalizeStudyError(err, "Could not build study schedule.");
      }
    }, signal);
  }
}

export const IndependentAIEngine = new IndependentAIEngineService();

// Clean ergonomic exports backed by IndependentAIEngine
export const buildSystemInstruction = buildAcademicSystemInstruction;

export const classifyStudyIntent = (
  prompt: string,
  settingsOrProfile: StudySettings | string,
  recentMessages: ChatMessage[] = [],
  signal?: AbortSignal
) =>
  IndependentAIEngine.classifyIntent(
    prompt,
    settingsOrProfile,
    recentMessages,
    signal
  );

export const streamStudyChat = (
  messages: ChatMessage[],
  settings: StudySettings,
  featureMode: StudyFeatureMode,
  callbacks: {
    signal?: AbortSignal;
    extraSystemDirective?: string;
    onThoughtDelta: (text: string) => void;
    onTextDelta: (text: string) => void;
  }
) => IndependentAIEngine.streamChat(messages, settings, featureMode, callbacks);

export const requestMCQTest = (
  config: MCQConfig,
  settings: StudySettings,
  signal?: AbortSignal
) => IndependentAIEngine.generateMCQTest(config, settings, signal);

export const requestMindMap = (
  topic: string,
  settings: StudySettings,
  signal?: AbortSignal
) => IndependentAIEngine.generateMindMap(topic, settings, signal);

export const requestDiagram = (
  topic: string,
  settings: StudySettings,
  signal?: AbortSignal
) => IndependentAIEngine.generateDiagram(topic, settings, signal);

export const requestTimetable = (
  params: {
    examName: string;
    examDate?: string;
    hoursPerDay?: number;
    weakSubjects?: string;
  },
  settings: StudySettings,
  signal?: AbortSignal
) => IndependentAIEngine.generateTimetable(params, settings, signal);
