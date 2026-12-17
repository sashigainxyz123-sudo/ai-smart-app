import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ENGINE_MODEL = "gemini-3.5-flash-lite";

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("STUDY_SERVICE_UNCONFIGURED");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily") ||
    msg.includes("econnreset") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("enotfound") ||
    msg.includes("epipe") ||
    msg.includes("socket") ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("timeout")
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  const delays = [500, 1200];
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        await sleep(delays[attempt] || 800);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function formatSafeError(err: unknown): { status: number; message: string } {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();

  if (raw.includes("study_service_unconfigured")) {
    return {
      status: 503,
      message:
        "AI Smart Study Core Engine is temporarily unavailable. Please try again shortly.",
    };
  }
  if (
    raw.includes("permission_denied") ||
    raw.includes("403") ||
    raw.includes("api_key_invalid") ||
    raw.includes("api key")
  ) {
    return {
      status: 503,
      message:
        "AI Smart Study Core Engine could not authenticate the active server configuration. Please try again.",
    };
  }
  if (raw.includes("429") || raw.includes("rate limit") || raw.includes("resource_exhausted")) {
    return {
      status: 429,
      message:
        "AI Smart Study Core Engine is experiencing heavy student traffic. Please wait a few seconds and tap Retry.",
    };
  }
  if (
    raw.includes("502") ||
    raw.includes("503") ||
    raw.includes("504") ||
    raw.includes("unavailable") ||
    raw.includes("high demand") ||
    raw.includes("timeout") ||
    raw.includes("network")
  ) {
    return {
      status: 503,
      message:
        "AI Smart Study Core Engine is experiencing temporary traffic. Please tap Retry in a moment.",
    };
  }
  return {
    status: 500,
    message:
      "AI Smart Study Core Engine could not complete that request. Please tap Retry.",
  };
}

function sanitizeSvg(rawSvg: string): string {
  let clean = rawSvg.trim();
  const svgStart = clean.indexOf("<svg");
  const svgEnd = clean.lastIndexOf("</svg>");
  if (svgStart !== -1 && svgEnd !== -1) {
    clean = clean.slice(svgStart, svgEnd + 6);
  }
  // Strip unsafe tags and inline event handlers
  clean = clean
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
  return clean;
}

interface ChatAttachment {
  mimeType: string;
  data: string;
  name?: string;
}

interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachment[];
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "25mb" }));

  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "AI Smart Study" });
  });

  // Multi-Intent Context-Aware Router Endpoint
  app.post("/api/study/intent", async (req, res) => {
    try {
      const {
        prompt,
        academicProfile,
        educationBoard,
        language = "English",
        recentHistory,
      } = req.body ?? {};
      if (!prompt || typeof prompt !== "string") {
        res.json({ intent: "chat_tutor", tasks: ["text_answer"] });
        return;
      }

      const historyText =
        Array.isArray(recentHistory) && recentHistory.length > 0
          ? recentHistory
              .slice(-6)
              .map(
                (m: { role?: string; content?: string }) =>
                  `${m.role === "user" ? "Student" : "AI Smart Study"}: ${String(
                    m.content || ""
                  ).slice(0, 450)}`
              )
              .join("\n")
          : "";

      const ai = getClient();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: ENGINE_MODEL,
          input: `Analyze the student's latest message and detect ALL requested tasks (single OR multiple combined commands!).
Available tasks:
- "text_answer": The message asks for an explanation, chapter summary, revision notes, definitions, solved steps, formulas, comparison, or Q&A (either alone OR combined with another task like "summary and mind map", "explain this topic and make 10 MCQs").
- "mind_map": The message asks for a mind map or concept map (alone OR combined with other tasks).
- "mcq_test": The message asks for an MCQ test, mock test, quiz, or multiple-choice questions (alone OR combined with other tasks). Extract count, subject, topic, difficulty if stated.
- "study_schedule": The message asks for a study timetable, daily schedule, or weekly study plan.
- "diagram_image": The message asks for a labelled diagram or illustration (NOT a mind map).

CRITICAL RULES:
1. MULTI-INTENT DETECTION: Return ALL applicable items inside the "tasks" array!
   - Example: "Bst chapter 4 summary and mind map" -> tasks: ["text_answer", "mind_map"], topicTitle: "Business Studies Chapter 4", textTaskFocus: "Write a clear summary of Business Studies Chapter 4"
   - Example: "explain this topic, give a summary, and make 10 MCQs" -> tasks: ["text_answer", "mcq_test"], mcqParams: { count: 10, ... }
   - Example: "make a mind map of Photosynthesis" -> tasks: ["mind_map"] (do NOT include text_answer unless text/notes/summary/explanation was asked)
   - Example: "give me notes and 15 MCQs on Accountancy chapter 2" -> tasks: ["text_answer", "mcq_test"]
2. PROFILE RESPECT: Never invent or default to "Class 10" or "CBSE" in mcqParams unless the student explicitly wrote a different class/board in this prompt or conversation. Leave mcqParams.classLevel / courseBoard empty if using their saved profile below.
3. CONTEXT RESOLUTION: If the message refers to "this", "that", "it", or "same chapter", resolve the exact subject & topic from Previous Conversation Context.

Saved Student Class / Stream: ${academicProfile || "General"}
Saved Board / University / Exam: ${educationBoard || "Not specified"}
Preferred Language: ${language}
${historyText ? `Previous Conversation Context:\n${historyText}\n` : ""}
Latest Student Message: "${prompt}"`,
          system_instruction:
            "You are AI Smart Study's multi-intent router. Output strictly valid JSON detecting every requested task in 'tasks'.",
          generation_config: { thinking_level: "minimal" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                intent: {
                  type: "string",
                  enum: [
                    "mcq_test",
                    "mind_map",
                    "study_schedule",
                    "diagram_image",
                    "chat_tutor",
                  ],
                },
                tasks: {
                  type: "array",
                  items: {
                    type: "string",
                    enum: [
                      "text_answer",
                      "mcq_test",
                      "mind_map",
                      "study_schedule",
                      "diagram_image",
                    ],
                  },
                },
                textTaskFocus: { type: "string" },
                diagramTopic: { type: "string" },
                mcqParams: {
                  type: "object",
                  properties: {
                    classLevel: { type: "string" },
                    stream: { type: "string" },
                    courseBoard: { type: "string" },
                    subject: { type: "string" },
                    topic: { type: "string" },
                    source: { type: "string" },
                    count: { type: "integer" },
                    difficulty: { type: "string" },
                  },
                },
                topicTitle: { type: "string" },
                scheduleParams: {
                  type: "object",
                  properties: {
                    examName: { type: "string" },
                    hoursPerDay: { type: "integer" },
                    weakSubjects: { type: "string" },
                  },
                },
              },
              required: ["intent", "tasks"],
            },
          },
        })
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.json({ intent: "chat_tutor", tasks: ["text_answer"] });
        return;
      }
      res.json(JSON.parse(raw));
    } catch {
      res.json({ intent: "chat_tutor", tasks: ["text_answer"] });
    }
  });

  // Streaming Multimodal Study Chat Endpoint
  app.post("/api/study/chat", async (req, res) => {
    try {
      const {
        messages,
        systemInstruction,
        mode = "fast",
      }: {
        messages?: ChatMessageInput[];
        systemInstruction?: string;
        mode?: "fast" | "deep";
      } = req.body ?? {};

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Messages array is required." });
        return;
      }

      const ai = getClient();
      const recentMessages = messages.slice(-14);
      const latestMessage = recentMessages[recentMessages.length - 1];
      const priorMessages = recentMessages.slice(0, -1);

      const contentBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
        | { type: "document"; mime_type: string; data: string }
      > = [];

      const attachFileBlock = (att: ChatAttachment) => {
        if (!att.data || !att.mimeType) return;
        const base64Clean = att.data.includes(",")
          ? att.data.split(",")[1]
          : att.data;
        if (att.mimeType.startsWith("image/")) {
          contentBlocks.push({
            type: "image",
            mime_type: att.mimeType,
            data: base64Clean,
          });
        } else if (att.mimeType === "application/pdf") {
          contentBlocks.push({
            type: "document",
            mime_type: "application/pdf",
            data: base64Clean,
          });
        }
      };

      for (const msg of recentMessages.slice(-3)) {
        if (msg.role === "user" && Array.isArray(msg.attachments)) {
          for (const att of msg.attachments.slice(0, 3)) {
            attachFileBlock(att);
          }
        }
      }

      let promptText = "";
      if (priorMessages.length > 0) {
        const transcript = priorMessages
          .map(
            (m) =>
              `${m.role === "user" ? "Student" : "AI Smart Study"}: ${m.content}`
          )
          .join("\n\n");
        promptText += `Previous conversation context:\n${transcript}\n\n---\n\nCurrent Student Request:\n${latestMessage.content}`;
      } else {
        promptText = latestMessage.content;
      }

      if (!promptText.trim() && contentBlocks.length > 0) {
        promptText =
          "Analyze the attached image or PDF carefully and solve or explain it step-by-step with formulas, accounting tables if applicable, and the final answer.";
      }

      const finalInput =
        contentBlocks.length === 0
          ? promptText
          : [...contentBlocks, { type: "text" as const, text: promptText }];

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const stream = await callWithRetry(() =>
        ai.interactions.create({
          model: ENGINE_MODEL,
          input: finalInput,
          system_instruction:
            systemInstruction ||
            "You are AI Smart Study Core Engine, an expert academic mentor tailored strictly to the student's chosen Class, Stream, Board/University/Exam, Preferred Language, and Persona. Adapt your format naturally to each prompt without repeating robotic templates. Only give career/exam guidance when explicitly asked. Never mention any external AI brand or model name. Format Accountancy entries as clean Markdown tables and write currency as ₹ and percentages as %.",
          generation_config: {
            thinking_level: mode === "deep" ? "medium" : "minimal",
          },
          stream: true,
          store: false,
        })
      );

      let streamedText = false;
      for await (const event of stream) {
        if (res.writableEnded) break;
        if (event.event_type === "step.delta" && event.delta) {
          const delta = event.delta as { type?: string; text?: string };
          if (delta.type === "text" && delta.text) {
            streamedText = true;
            res.write(
              `data: ${JSON.stringify({ type: "text", text: delta.text })}\n\n`
            );
          } else if (
            (delta.type === "thought" || delta.type === "thought_summary") &&
            delta.text
          ) {
            res.write(
              `data: ${JSON.stringify({ type: "thought", text: delta.text })}\n\n`
            );
          }
        }
      }

      if (!streamedText && !res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: "error",
            error:
              "AI Smart Study Core Engine could not generate a response. Please tap Retry.",
          })}\n\n`
        );
      }

      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
        res.end();
      }
    } catch (err) {
      const { status, message } = formatSafeError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ type: "error", error: message })}\n\n`);
        res.end();
      }
    }
  });

  // Batched Structured JSON MCQ Test Generator Endpoint (Supports 5 to 50 Questions!)
  app.post("/api/study/mcq", async (req, res) => {
    try {
      const {
        classLevel,
        classCourse,
        stream,
        courseBoard,
        subject,
        topic,
        source,
        count = 10,
        difficulty = "Medium",
        language = "English",
        customPersona = "",
      } = req.body ?? {};

      const resolvedCourse =
        classCourse || [classLevel, courseBoard].filter(Boolean).join(" · ");
      if (!resolvedCourse || !subject) {
        res
          .status(400)
          .json({ error: "Class/Course and Subject are required." });
        return;
      }

      const safeCount = Math.min(50, Math.max(5, Number(count) || 10));
      const ai = getClient();

      // Split into batches of <= 15 so 30 or 50 question mock tests are fast and reliable
      const batchSizes: number[] = [];
      let remaining = safeCount;
      while (remaining > 0) {
        const size = Math.min(15, remaining);
        batchSizes.push(size);
        remaining -= size;
      }

      const generateBatch = async (
        batchSize: number,
        batchIndex: number,
        totalBatches: number
      ) => {
        const langLower = String(language || "English").toLowerCase();
        const langInstruction = langLower.includes("hinglish")
          ? "Language: Hinglish (write natural conversational Hindi-English in Roman script mixed with standard subject terms)."
          : langLower.includes("hindi")
            ? "Language: Hindi (write questions, options, and explanations clearly in Devanagari Hindi script with essential technical terms in brackets)."
            : `Language: ${language}`;

        const prompt = [
          `Generate exactly ${batchSize} unique, syllabus-accurate multiple-choice questions (Batch ${
            batchIndex + 1
          } of ${totalBatches}).`,
          `Class / Level & Course: ${resolvedCourse}`,
          courseBoard
            ? `Education Board / University / Exam: ${courseBoard} (Strictly adapt syllabus coverage, question pattern, and terminology to ${courseBoard})`
            : "",
          stream && stream !== "All Streams" ? `Stream: ${stream}` : "",
          `Subject: ${subject}`,
          topic
            ? `Chapter / Topic Focus: ${topic}`
            : `Cover high-weightage syllabus chapters for ${subject}.`,
          totalBatches > 1
            ? `Batch Differentiation: Focus on subtopic group #${
                batchIndex + 1
              } so there is zero overlap with other batches.`
            : "",
          `Question Source Style: ${source || "Mixed All Sources"}`,
          `Difficulty Level: ${difficulty}`,
          langInstruction,
          customPersona ? `Student Learning Style / Persona: ${customPersona}` : "",
          `Requirements:`,
          `- Exactly 4 distinct, realistic options per question (do NOT prefix options with "A)", "B)", etc.).`,
          `- Write currency as clean plain symbols like ₹10,000 or Rs. 10,000 (NEVER wrap currency units, amounts, or ordinary words inside \\text{...} or $...$).`,
          `- Write percentages cleanly in plain text like 10% (NEVER write 10\\% or wrap standalone percentages inside $...$).`,
          `- NEVER use LaTeX ($...$, $$...$$, \\text{}, \\begin{array}) for Journal Entries, Ledger Accounts, Balance Sheets, or text lists; use Markdown tables in explanations if showing accounting entries.`,
          `- Use $...$ LaTeX delimiters ONLY for genuine mathematical formulas, fractions, powers, roots, or algebraic equations (e.g., $\\frac{a}{b}$, $x^2 + y^2$, $\\sqrt{2}$).`,
          `- Provide a concise, clearly formatted step-by-step explanation AND an optionExplanations array of 4 strings explaining why each option (0, 1, 2, 3) is correct or incorrect.`,
          `- Tag each question with a concise subtopic name.`,
        ]
          .filter(Boolean)
          .join("\n");

        const interaction = await callWithRetry(() =>
          ai.interactions.create({
            model: ENGINE_MODEL,
            input: prompt,
            system_instruction:
              "You are AI Smart Study's exam paper setter. Output strictly valid JSON matching the schema.",
            generation_config: {
              thinking_level:
                difficulty === "Exam-Level" || difficulty === "Hard"
                  ? "medium"
                  : "low",
            },
            store: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: {
                type: "object",
                properties: {
                  testTitle: { type: "string" },
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "integer" },
                        question: { type: "string" },
                        options: {
                          type: "array",
                          items: { type: "string" },
                        },
                        correctIndex: { type: "integer" },
                        subtopic: { type: "string" },
                        explanation: { type: "string" },
                        optionExplanations: {
                          type: "array",
                          items: { type: "string" },
                        },
                      },
                      required: [
                        "id",
                        "question",
                        "options",
                        "correctIndex",
                        "subtopic",
                        "explanation",
                        "optionExplanations",
                      ],
                    },
                  },
                },
                required: ["testTitle", "questions"],
              },
            },
          })
        );

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          throw new Error("Empty MCQ batch response");
        }
        return JSON.parse(rawText) as {
          testTitle?: string;
          questions: Array<Record<string, unknown>>;
        };
      };

      // Execute batches in pairs to balance speed and stability
      const allQuestions: Array<Record<string, unknown>> = [];
      let testTitle = `${subject}${topic ? ` — ${topic}` : ""} Mock Test`;

      for (let i = 0; i < batchSizes.length; i += 2) {
        const chunk = batchSizes.slice(i, i + 2);
        const results = await Promise.all(
          chunk.map((size, offset) =>
            generateBatch(size, i + offset, batchSizes.length)
          )
        );
        for (const resObj of results) {
          if (i === 0 && resObj.testTitle) {
            testTitle = resObj.testTitle;
          }
          if (Array.isArray(resObj.questions)) {
            allQuestions.push(...resObj.questions);
          }
        }
      }

      const numbered = allQuestions.slice(0, safeCount).map((q, idx) => {
        const rawIdx = Number(q.correctIndex);
        const safeCorrectIndex =
          Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < 4
            ? Math.trunc(rawIdx)
            : 0;
        return {
          ...q,
          id: idx + 1,
          correctIndex: safeCorrectIndex,
        };
      });

      res.json({ testTitle, questions: numbered });
    } catch (err) {
      const { status, message } = formatSafeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Interactive Mind Map Generator Endpoint
  app.post("/api/study/mindmap", async (req, res) => {
    try {
      const {
        topic,
        academicProfile,
        educationBoard = "",
        language = "English",
        customPersona = "",
      } = req.body ?? {};
      if (!topic) {
        res.status(400).json({ error: "Topic is required for mind map." });
        return;
      }

      const ai = getClient();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: ENGINE_MODEL,
          input: `Create a structured, comprehensive educational Mind Map for: "${topic}".
Student Class / Course / Stream: ${academicProfile || "General"}
Education Board / University / Exam: ${educationBoard || "Follow Student Profile"}
Preferred Language: ${language} (If Hinglish, write Roman Hindi-English mix; if Hindi, write Devanagari Hindi with key technical terms.)
${customPersona ? `Student Style Preference: ${customPersona}` : ""}
Instructions:
- Strictly match the syllabus terminology and depth of ${academicProfile || "the student's level"}${educationBoard ? ` (${educationBoard})` : ""}. NEVER default to Class 10 CBSE unless that is their saved profile.
- Produce 4 to 6 main branches, each with 2 to 4 crisp child nodes containing key facts, formulas, definitions, or examples.
- Choose the best visual style for "recommendedLayout":
  - "radial" for central-concept brainstorming / multi-aspect chapters
  - "topdown" for classifications, taxonomies, management processes, or flowcharts
  - "grid" for quick-revision comparison sheets, formulas, or commerce concepts
  - "horizontal" for sequential steps or deep hierarchical breakdowns
- Choose a subject-appropriate "colorTheme": "cyber", "emerald", "sunset", or "royal".`,
          system_instruction:
            "You are AI Smart Study. Return strictly valid JSON representing a visually varied, syllabus-accurate educational mind map.",
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                rootTitle: { type: "string" },
                subtitle: { type: "string" },
                recommendedLayout: {
                  type: "string",
                  enum: ["radial", "topdown", "horizontal", "grid"],
                },
                colorTheme: {
                  type: "string",
                  enum: ["cyber", "emerald", "sunset", "royal"],
                },
                branches: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      summary: { type: "string" },
                      children: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            title: { type: "string" },
                            detail: { type: "string" },
                          },
                          required: ["title", "detail"],
                        },
                      },
                    },
                    required: ["title", "summary", "children"],
                  },
                },
              },
              required: [
                "rootTitle",
                "subtitle",
                "recommendedLayout",
                "colorTheme",
                "branches",
              ],
            },
          },
        })
      );

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error("Empty mind map");
      res.json(JSON.parse(raw));
    } catch (err) {
      const { status, message } = formatSafeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Real AI Educational Diagram / Visual Illustration Generator Endpoint
  app.post("/api/study/diagram", async (req, res) => {
    try {
      const {
        topic,
        academicProfile,
        educationBoard = "",
        language = "English",
        customPersona = "",
      } = req.body ?? {};
      if (!topic) {
        res.status(400).json({ error: "Topic is required for diagram." });
        return;
      }

      const ai = getClient();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: ENGINE_MODEL,
          input: `Generate a clean, textbook-quality labeled SVG educational illustration/diagram for: "${topic}".
Student Class / Course: ${academicProfile || "General"}
Education Board / University / Exam: ${educationBoard || "Follow Student Profile"}
Language: ${language}
${customPersona ? `Student Style Preference: ${customPersona}` : ""}
Requirements:
- Return a complete, self-contained <svg viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">...</svg> string.
- Use a dark-slate or clean-card compatible dark navy background (#0F172A) with crisp geometric shapes, gradients, directional arrows, and high-contrast readable text labels (#F8FAFC, #38BDF8, #34D399, #FBBF24, #A78BFA).
- Ensure all text labels stay well inside the 800x500 viewBox without overlapping.
- Include a clear title inside the SVG and neat leader lines pointing to labeled parts.`,
          system_instruction:
            "You are AI Smart Study's scientific & educational illustrator. Output strictly valid JSON with safe SVG markup.",
          generation_config: { thinking_level: "medium" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                caption: { type: "string" },
                svgMarkup: { type: "string" },
              },
              required: ["title", "caption", "svgMarkup"],
            },
          },
        })
      );

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error("Empty diagram");
      const parsed = JSON.parse(raw) as {
        title: string;
        caption: string;
        svgMarkup: string;
      };
      res.json({
        title: parsed.title,
        caption: parsed.caption,
        svgMarkup: sanitizeSvg(parsed.svgMarkup),
      });
    } catch (err) {
      const { status, message } = formatSafeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Structured JSON Study Timetable Generator Endpoint
  app.post("/api/study/timetable", async (req, res) => {
    try {
      const {
        academicProfile,
        educationBoard = "",
        examName,
        examDate,
        hoursPerDay = 4,
        weakSubjects = "",
        language = "English",
        customPersona = "",
      } = req.body ?? {};

      if (!examName) {
        res.status(400).json({ error: "Exam or goal name is required." });
        return;
      }

      const ai = getClient();
      const prompt = [
        `Create a practical, balanced 7-day smart study timetable for a student.`,
        `Student Class / Course / Stream: ${academicProfile || "General Student"}`,
        educationBoard
          ? `Education Board / University / Exam: ${educationBoard}`
          : "",
        `Target Exam / Goal: ${examName}`,
        examDate ? `Exam Date: ${examDate}` : "",
        `Daily Study Capacity: ${hoursPerDay} hours/day`,
        weakSubjects
          ? `Priority / Weak Subjects to emphasize: ${weakSubjects}`
          : "",
        `Preferred Language: ${language}`,
        customPersona ? `Student Preference / Tone: ${customPersona}` : "",
        `Generate 12 to 14 concrete, actionable study blocks distributed across Monday to Sunday, balancing deep concept learning, active recall/MCQs, and revision breaks.`,
      ]
        .filter(Boolean)
        .join("\n");

      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: ENGINE_MODEL,
          input: prompt,
          system_instruction:
            "You are AI Smart Study's academic coach. Generate realistic, high-yield study schedules in valid JSON.",
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                planTitle: { type: "string" },
                strategyTip: { type: "string" },
                tasks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      day: { type: "string" },
                      timeSlot: { type: "string" },
                      subject: { type: "string" },
                      topic: { type: "string" },
                      durationMinutes: { type: "integer" },
                      priority: { type: "string" },
                    },
                    required: [
                      "id",
                      "day",
                      "timeSlot",
                      "subject",
                      "topic",
                      "durationMinutes",
                      "priority",
                    ],
                  },
                },
              },
              required: ["planTitle", "strategyTip", "tasks"],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "AI Smart Study could not build the timetable. Please try again.",
        });
        return;
      }

      res.json(JSON.parse(rawText));
    } catch (err) {
      const { status, message } = formatSafeError(err);
      res.status(status).json({ error: message });
    }
  });

  app.get("/version.json", (_req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    const versionFilePath =
      process.env.NODE_ENV === "production"
        ? path.resolve(__dirname, "dist", "version.json")
        : path.resolve(__dirname, "public", "version.json");

    if (fs.existsSync(versionFilePath)) {
      res.sendFile(versionFilePath);
      return;
    }
    next();
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distPath, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Smart Study server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
