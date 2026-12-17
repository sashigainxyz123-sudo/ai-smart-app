/**
 * Converts Markdown / KaTeX / Accountancy tables into clean, natural spoken prose
 * suitable for Web Speech API synthesis in English, Hindi, or Hinglish.
 */
export function stripMarkdownForSpeech(markdown: string): string {
  if (!markdown) return "";
  return markdown
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\$\$([\s\S]*?)\$\$/g, " $1 ")
    .replace(/\$([^$\n]+?)\$/g, " $1 ")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1 divided by $2")
    .replace(/\\sqrt\{([^{}]+)\}/g, "square root of $1")
    .replace(/\\(?:text|mathrm|textbf|textit)\{([^{}]*)\}/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/\|(?:\s*:?-+:?\s*\|)+/g, " ")
    .replace(/\|/g, ", ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>-]{1,3}/g, " ")
    .replace(/₹\s*([0-9,]+(?:\.\d+)?)/g, "$1 rupees")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 percent")
    .replace(/\bDr\.\b/g, "Debit")
    .replace(/\bCr\.\b/g, "Credit")
    .replace(/\bA\/c\b/gi, "Account")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitSpeechIntoChunks(text: string, maxLen = 200): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const sentences = cleaned.match(/[^.!?।]+[.!?।]*/g) || [cleaned];
  const chunks: string[] = [];
  let current = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if ((current + " " + sentence).trim().length <= maxLen) {
      current = (current + " " + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        // Hard-split very long sentences at word boundaries
        const words = sentence.split(/\s+/);
        let piece = "";
        for (const w of words) {
          if ((piece + " " + w).trim().length <= maxLen) {
            piece = (piece + " " + w).trim();
          } else {
            if (piece) chunks.push(piece);
            piece = w;
          }
        }
        current = piece;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function pickPreferredVoice(
  voices: SpeechSynthesisVoice[],
  sampleText: string,
  preferredLanguage: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const hasDevanagari = /[\u0900-\u097F]/.test(sampleText);
  const wantsHindi =
    hasDevanagari ||
    preferredLanguage === "Hindi" ||
    preferredLanguage === "Hinglish";

  if (wantsHindi) {
    const hiVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith("hi-in")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
    if (hiVoice && (hasDevanagari || preferredLanguage === "Hindi")) {
      return hiVoice;
    }
  }

  // Prefer natural Indian English voice first, then English
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-in") ||
    voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith("en") &&
        /google|natural|samantha|daniel|rishi|heera|veena/i.test(v.name)
    ) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    voices[0]
  );
}
