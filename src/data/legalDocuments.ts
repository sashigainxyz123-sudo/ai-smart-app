export type LegalDocId = "terms" | "privacy" | "disclaimer";

export interface LegalSection {
  heading: string;
  body: string[];
  bullets?: string[];
}

export interface LegalDocument {
  id: LegalDocId;
  shortTitle: string;
  title: string;
  badge: string;
  lastUpdated: string;
  summary: string;
  sections: LegalSection[];
}

export const SUPPORT_EMAIL = "support@aismartstudy.app";

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = {
  terms: {
    id: "terms",
    shortTitle: "Terms & Conditions",
    title: "Terms & Conditions",
    badge: "Educational Use Agreement",
    lastUpdated: "December 2026",
    summary:
      "Rules and academic standards governing your use of the AI Smart Study mobile and web learning platform.",
    sections: [
      {
        heading: "1. Nature of Service & Educational Purpose",
        body: [
          "AI Smart Study is an educational learning companion designed to help students understand concepts step-by-step, summarize notes, generate study timetables, explore visual mind maps and diagrams, and practice adaptive Multiple Choice Question (MCQ) mock tests.",
          "By accessing or using AI Smart Study as a Google-authenticated user or Guest user, you agree to abide by these Terms & Conditions.",
        ],
      },
      {
        heading: "2. Fair & Ethical Academic Use",
        body: [
          "AI Smart Study is built strictly to support genuine learning, revision, and exam readiness. You agree not to misuse the service.",
        ],
        bullets: [
          "Do not use AI Smart Study to engage in academic dishonesty during live, closed-book, or proctored examinations.",
          "Do not upload unlawful, abusive, defamatory, or copyright-infringing materials that you do not have permission to study or process.",
          "Do not attempt automated scraping, reverse engineering, rate-limit circumvention, or unauthorized access to application APIs or infrastructure.",
        ],
      },
      {
        heading: "3. Account Security & Guest Username Rules",
        body: [
          "You may sign in using your Google account or continue as a Guest with a custom study name.",
        ],
        bullets: [
          "Google Sign-In users are responsible for maintaining the security of their Google credentials and signed-in devices.",
          "Guest usernames must remain respectful and appropriate for an educational space, without impersonation or offensive language.",
          "Local device storage preserves your chats, notes, timetables, and test history on your current browser or device unless you clear browser data or delete your data from Settings.",
        ],
      },
      {
        heading: "4. Service Updates & Availability",
        body: [
          "We continuously improve AI Smart Study's curriculum coverage, study tools, and offline PWA capabilities. Features may be updated or refined over time to preserve reliability and safety.",
        ],
      },
      {
        heading: "5. Support & Grievance Redressal",
        body: [
          `For questions regarding these Terms, misuse reports, or technical assistance, contact our student support desk at ${SUPPORT_EMAIL}.`,
        ],
      },
    ],
  },
  privacy: {
    id: "privacy",
    shortTitle: "Privacy Policy",
    title: "Privacy Policy",
    badge: "DPDP Act & Google OAuth Compliant",
    lastUpdated: "December 2026",
    summary:
      "How AI Smart Study collects, uses, protects, and lets you delete your personal and study data in line with India's Digital Personal Data Protection (DPDP) Act and Google API User Data standards.",
    sections: [
      {
        heading: "1. Data We Collect & Why",
        body: [
          "We follow strict data minimization principles and collect only what is needed to run your personalized study workspace:",
        ],
        bullets: [
          "Google OAuth Account Information: When you choose 'Continue with Google', Firebase Authentication provides your Google Display Name, Email Address, and Profile Photo URL strictly to identify your profile inside the app.",
          "Guest Profile Information: If you continue as a Guest, only your chosen display username is stored locally on your device.",
          "Study Workspace Records: Your chat sessions, saved notes, study timetables, exam countdowns, preferences, and MCQ test scores are stored locally on your device (localStorage) for instant access.",
          "Study Prompts & Uploaded Files: Text prompts, images, or PDFs you submit for doubt solving or quiz generation are processed securely to return your study response and are never used to build advertising profiles.",
        ],
      },
      {
        heading: "2. Strict Zero Data-Sale Commitment",
        body: [
          "AI Smart Study never sells, rents, trades, or brokers your personal details, email address, notes, or learning activity to third-party marketers, data brokers, or ad networks.",
        ],
      },
      {
        heading: "3. Student & Minor Safety (Under-18 Clause)",
        body: [
          "In compliance with India's Digital Personal Data Protection (DPDP) Act and child online safety standards:",
        ],
        bullets: [
          "Students under 18 years of age should access and use AI Smart Study with the awareness, supervision, and consent of a parent or legal guardian.",
          "AI Smart Study displays zero third-party behavioral advertising and performs no cross-app tracking or profiling of minor students.",
          "Parents or guardians may request deletion of a student's local workspace and sign-in session at any time.",
        ],
      },
      {
        heading: "4. Your Rights Under the DPDP Act",
        body: [
          "As a Data Principal, you retain full control over your information:",
        ],
        bullets: [
          "Right to Access: Review your profile details, saved notes, study plan, and quiz history directly within the app.",
          "Right to Correction: Update your display username, academic stream/course, language, and study persona anytime.",
          "Right to Erasure & Withdrawal of Consent: Use Left Drawer -> Settings -> Legal & Privacy -> 'Clear All Study Data / Delete Account' to permanently delete all locally stored chats, notes, test history, and sign out immediately.",
        ],
      },
      {
        heading: "5. Grievance Officer & Privacy Contact",
        body: [
          `For any privacy inquiry, parental request, or DPDP Act grievance, write to our Grievance & Privacy Support desk at ${SUPPORT_EMAIL}.`,
        ],
      },
    ],
  },
  disclaimer: {
    id: "disclaimer",
    shortTitle: "AI Disclaimer",
    title: "AI Academic Accuracy Disclaimer",
    badge: "Important Student Notice",
    lastUpdated: "December 2026",
    summary:
      "Guidance on using AI-generated study explanations, diagrams, mind maps, and MCQ tests responsibly alongside official textbooks.",
    sections: [
      {
        heading: "1. Learning Aid — Not a Substitute for Official Syllabi",
        body: [
          "AI Smart Study uses advanced automated reasoning to generate step-by-step explanations, accounting tables, science formulas, mind maps, diagrams, study schedules, and practice MCQs.",
          "While designed for high syllabus accuracy across Class 6–12, University degrees, and competitive exams, automated AI outputs can occasionally contain errors, simplified assumptions, or syllabus variations.",
        ],
      },
      {
        heading: "2. Mandatory Verification Against Official Textbooks",
        body: [
          "Students must always verify critical definitions, theorems, chemical equations, historical dates, legal provisions, accounting standards, and board exam answers against:",
        ],
        bullets: [
          "Official NCERT textbooks and exemplars.",
          "Prescribed CBSE, ICSE, ISC, or respective State Board textbooks and marking schemes.",
          "Official university syllabi, NTA notifications (JEE, NEET, CUET), ICAI/UPSC materials, and guidance from qualified teachers.",
        ],
      },
      {
        heading: "3. Academic & Exam Outcome Responsibility",
        body: [
          "AI Smart Study is an assistive study partner and does not guarantee specific examination scores, ranks, or admissions results. Final academic judgment always rests with the student and their educators.",
        ],
      },
      {
        heading: "4. Report Content Issues",
        body: [
          `If you spot a factual error or syllabus mismatch, please report it to ${SUPPORT_EMAIL} so we can continue improving study accuracy.`,
        ],
      },
    ],
  },
};
