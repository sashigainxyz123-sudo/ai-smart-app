export type ClassLevelOption =
  | "All Levels"
  | "Class 6–10"
  | "Class 11"
  | "Class 12"
  | "Undergraduate (UG)"
  | "Postgraduate (PG)"
  | "Competitive Exams";

export type AcademicStream =
  | "All Streams"
  | "Commerce"
  | "Science (PCM / PCB)"
  | "Arts / Humanities"
  | "Management"
  | "Engineering"
  | "Medical"
  | "Law"
  | "General";

export type CourseBoardOption =
  | "CBSE"
  | "ICSE / ISC"
  | "NIOS"
  | "State Board"
  | "B.Com"
  | "BBA"
  | "B.Sc"
  | "B.A"
  | "B.Tech"
  | "M.Com"
  | "MBA"
  | "M.Sc"
  | "CUET"
  | "ICAI / CA"
  | "JEE"
  | "NEET"
  | "UPSC"
  | "SSC"
  | "Banking"
  | "CLAT / LL.B";

export interface EducationBoardItem {
  id: string;
  label: string;
  shortLabel: string;
  category: "National" | "State Board" | "University & Competitive";
  keywords: string[];
}

export const DEFAULT_EDUCATION_BOARD =
  "CBSE (Central Board of Secondary Education)";

export const OTHER_STATE_BOARD_ID = "other-state-board";
export const OTHER_STATE_BOARD_PREFIX = "Other State Board";

export const EDUCATION_BOARDS: EducationBoardItem[] = [
  // National Boards
  {
    id: "cbse",
    label: "CBSE (Central Board of Secondary Education)",
    shortLabel: "CBSE",
    category: "National",
    keywords: ["cbse", "ncert", "central board", "delhi"],
  },
  {
    id: "icse-isc",
    label: "ICSE / ISC (CISCE)",
    shortLabel: "ICSE / ISC",
    category: "National",
    keywords: ["icse", "isc", "cisce", "council"],
  },
  {
    id: "nios",
    label: "NIOS (National Institute of Open Schooling)",
    shortLabel: "NIOS",
    category: "National",
    keywords: ["nios", "open schooling", "national open"],
  },

  // Indian State Boards
  {
    id: "assam",
    label: "Assam Board (SEBA / ASSEB / AHSEC)",
    shortLabel: "Assam (SEBA / ASSEB / AHSEC)",
    category: "State Board",
    keywords: ["assam", "seba", "asseb", "ahsec", "guwahati", "hslc", "hs"],
  },
  {
    id: "maharashtra",
    label: "Maharashtra State Board (MSBSHSE — SSC / HSC)",
    shortLabel: "Maharashtra Board",
    category: "State Board",
    keywords: ["maharashtra", "msbshse", "ssc", "hsc", "mumbai", "pune"],
  },
  {
    id: "up",
    label: "Uttar Pradesh Board (UPMSP)",
    shortLabel: "UP Board (UPMSP)",
    category: "State Board",
    keywords: ["up", "uttar pradesh", "upmsp", "prayagraj"],
  },
  {
    id: "bihar",
    label: "Bihar School Examination Board (BSEB)",
    shortLabel: "Bihar Board (BSEB)",
    category: "State Board",
    keywords: ["bihar", "bseb", "patna"],
  },
  {
    id: "rajasthan",
    label: "Rajasthan Board (RBSE)",
    shortLabel: "Rajasthan Board (RBSE)",
    category: "State Board",
    keywords: ["rajasthan", "rbse", "bser", "ajmer"],
  },
  {
    id: "gujarat",
    label: "Gujarat Board (GSEB)",
    shortLabel: "Gujarat Board (GSEB)",
    category: "State Board",
    keywords: ["gujarat", "gseb", "ghseb", "gandhinagar"],
  },
  {
    id: "west-bengal",
    label: "West Bengal Board (WBBSE / WBCHSE)",
    shortLabel: "West Bengal Board",
    category: "State Board",
    keywords: ["west bengal", "wb", "wbbse", "wbchse", "madhyamik", "kolkata"],
  },
  {
    id: "tamil-nadu",
    label: "Tamil Nadu State Board (TNSB / TNSCERT)",
    shortLabel: "Tamil Nadu Board",
    category: "State Board",
    keywords: ["tamil nadu", "tn", "tnsb", "tnscert", "samacheer", "chennai"],
  },
  {
    id: "karnataka",
    label: "Karnataka State Board (KSEAB / Karnataka PUC)",
    shortLabel: "Karnataka Board (KSEAB / PUC)",
    category: "State Board",
    keywords: ["karnataka", "kseab", "kseeb", "puc", "sslc", "bengaluru"],
  },
  {
    id: "kerala",
    label: "Kerala State Board (SCERT / DHSE Kerala)",
    shortLabel: "Kerala Board (SCERT / DHSE)",
    category: "State Board",
    keywords: ["kerala", "dhse", "scert", "sslc", "plus two"],
  },
  {
    id: "mp",
    label: "Madhya Pradesh Board (MPBSE)",
    shortLabel: "MP Board (MPBSE)",
    category: "State Board",
    keywords: ["mp", "madhya pradesh", "mpbse", "bhopal"],
  },
  {
    id: "odisha",
    label: "Odisha Board (BSE / CHSE Odisha)",
    shortLabel: "Odisha Board (BSE / CHSE)",
    category: "State Board",
    keywords: ["odisha", "orissa", "bse odisha", "chse"],
  },
  {
    id: "punjab",
    label: "Punjab School Education Board (PSEB)",
    shortLabel: "Punjab Board (PSEB)",
    category: "State Board",
    keywords: ["punjab", "pseb", "mohali"],
  },
  {
    id: "haryana",
    label: "Haryana Board (HBSE / BSEH)",
    shortLabel: "Haryana Board (HBSE)",
    category: "State Board",
    keywords: ["haryana", "hbse", "bseh", "bhiwani"],
  },
  {
    id: OTHER_STATE_BOARD_ID,
    label: OTHER_STATE_BOARD_PREFIX,
    shortLabel: "Other State Board",
    category: "State Board",
    keywords: ["other", "state board", "custom", "telangana", "andhra", "jkbose", "cgbse", "tbse", "mbose"],
  },

  // University / College & Competitive Exams
  {
    id: "university",
    label: "University / College (NEP / CBCS Degree)",
    shortLabel: "University / College",
    category: "University & Competitive",
    keywords: ["university", "college", "nep", "cbcs", "du", "bcom", "bba", "bsc", "ba", "btech", "mcom", "mba", "msc"],
  },
  {
    id: "cuet",
    label: "CUET (UG / PG Entrance)",
    shortLabel: "CUET",
    category: "University & Competitive",
    keywords: ["cuet", "nta", "central university"],
  },
  {
    id: "icai-ca",
    label: "ICAI / CA (Foundation / Inter / Final)",
    shortLabel: "ICAI / CA",
    category: "University & Competitive",
    keywords: ["icai", "ca", "chartered accountancy", "ca foundation", "ca inter"],
  },
  {
    id: "jee",
    label: "JEE (Main & Advanced)",
    shortLabel: "JEE",
    category: "University & Competitive",
    keywords: ["jee", "iit", "nit", "engineering entrance"],
  },
  {
    id: "neet",
    label: "NEET UG (Medical Entrance)",
    shortLabel: "NEET",
    category: "University & Competitive",
    keywords: ["neet", "medical", "mbbs", "aiims"],
  },
  {
    id: "upsc",
    label: "UPSC CSE (Civil Services)",
    shortLabel: "UPSC",
    category: "University & Competitive",
    keywords: ["upsc", "ias", "ips", "civil services"],
  },
  {
    id: "ssc",
    label: "SSC (CGL / CHSL / MTS)",
    shortLabel: "SSC",
    category: "University & Competitive",
    keywords: ["ssc", "cgl", "chsl", "mts"],
  },
  {
    id: "banking",
    label: "Banking (IBPS / SBI PO & Clerk)",
    shortLabel: "Banking",
    category: "University & Competitive",
    keywords: ["banking", "ibps", "sbi", "rbi"],
  },
];

export function isOtherStateBoard(value: string): boolean {
  return (
    value === OTHER_STATE_BOARD_PREFIX ||
    value.startsWith(`${OTHER_STATE_BOARD_PREFIX}:`)
  );
}

export function extractOtherStateBoardName(value: string): string {
  if (!value.startsWith(`${OTHER_STATE_BOARD_PREFIX}:`)) return "";
  return value.slice(OTHER_STATE_BOARD_PREFIX.length + 1).trim();
}

export function formatOtherStateBoard(customName: string): string {
  const trimmed = customName.trim();
  return trimmed
    ? `${OTHER_STATE_BOARD_PREFIX}: ${trimmed}`
    : OTHER_STATE_BOARD_PREFIX;
}

export function searchEducationBoards(
  query: string,
  category: "All" | EducationBoardItem["category"] = "All"
): EducationBoardItem[] {
  const norm = query.trim().toLowerCase();
  return EDUCATION_BOARDS.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (!norm) return true;
    return (
      item.label.toLowerCase().includes(norm) ||
      item.shortLabel.toLowerCase().includes(norm) ||
      item.keywords.some((k) => k.includes(norm))
    );
  });
}

export const CLASS_LEVEL_OPTIONS: Exclude<ClassLevelOption, "All Levels">[] = [
  "Class 6–10",
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
  "Competitive Exams",
];

export const STREAM_OPTIONS: AcademicStream[] = [
  "All Streams",
  "Commerce",
  "Science (PCM / PCB)",
  "Arts / Humanities",
  "Management",
  "Engineering",
  "Medical",
  "Law",
  "General",
];

export const COURSE_BOARD_OPTIONS: CourseBoardOption[] = [
  "CBSE",
  "ICSE / ISC",
  "NIOS",
  "State Board",
  "B.Com",
  "BBA",
  "B.Sc",
  "B.A",
  "B.Tech",
  "M.Com",
  "MBA",
  "M.Sc",
  "CUET",
  "ICAI / CA",
  "JEE",
  "NEET",
  "UPSC",
  "SSC",
  "Banking",
  "CLAT / LL.B",
];

export interface CurriculumCategory {
  id: string;
  label: string;
  classLevel: Exclude<ClassLevelOption, "All Levels">;
  courseBoard: CourseBoardOption;
  group:
    | "School (Class 6–12)"
    | "Undergraduate (UG)"
    | "Postgraduate (PG)"
    | "Competitive Exams";
  streams: AcademicStream[];
  subjects: string[];
}

export const CURRICULUM_CATALOG: CurriculumCategory[] = [
  {
    id: "class-6-8",
    label: "Class 6–8 Foundation (CBSE / State Board)",
    classLevel: "Class 6–10",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["General", "Science (PCM / PCB)", "Arts / Humanities"],
    subjects: [
      "Mathematics",
      "Science",
      "Social Science",
      "English",
      "Hindi",
      "Computer Science",
    ],
  },
  {
    id: "class-9",
    label: "Class 9 (CBSE / State Board)",
    classLevel: "Class 6–10",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["General", "Science (PCM / PCB)", "Arts / Humanities"],
    subjects: [
      "Mathematics",
      "Science (Physics, Chemistry, Biology)",
      "Social Science (History, Geography, Civics, Economics)",
      "English",
      "Hindi",
      "Information Technology",
    ],
  },
  {
    id: "class-10",
    label: "Class 10 Board (CBSE / State Board)",
    classLevel: "Class 6–10",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["General", "Science (PCM / PCB)", "Arts / Humanities"],
    subjects: [
      "Mathematics (Standard & Basic)",
      "Science (Physics, Chemistry, Biology)",
      "Social Science",
      "English Language & Literature",
      "Hindi",
      "Computer Applications",
    ],
  },
  {
    id: "class-11-science",
    label: "Class 11 — Science (PCM / PCB)",
    classLevel: "Class 11",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Science (PCM / PCB)", "Engineering", "Medical"],
    subjects: [
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
      "Computer Science (Python)",
      "English Core",
    ],
  },
  {
    id: "class-11-commerce",
    label: "Class 11 — Commerce Stream",
    classLevel: "Class 11",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Commerce"],
    subjects: [
      "Accountancy",
      "Business Studies",
      "Economics (Microeconomics & Statistics)",
      "Informatics Practices",
      "Applied Mathematics",
      "English Core",
    ],
  },
  {
    id: "class-11-arts",
    label: "Class 11 — Arts / Humanities",
    classLevel: "Class 11",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Arts / Humanities"],
    subjects: [
      "History",
      "Political Science",
      "Geography",
      "Economics",
      "Psychology",
      "Sociology",
      "English Core",
    ],
  },
  {
    id: "class-12-science",
    label: "Class 12 Board — Science (PCM / PCB)",
    classLevel: "Class 12",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Science (PCM / PCB)", "Engineering", "Medical"],
    subjects: [
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
      "Computer Science",
      "English Core",
    ],
  },
  {
    id: "class-12-commerce",
    label: "Class 12 Board — Commerce Stream",
    classLevel: "Class 12",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Commerce"],
    subjects: [
      "Accountancy",
      "Business Studies",
      "Economics (Macro & Indian Eco)",
      "Informatics Practices",
      "English Core",
      "Applied Mathematics",
      "Entrepreneurship",
    ],
  },
  {
    id: "class-12-arts",
    label: "Class 12 Board — Arts / Humanities",
    classLevel: "Class 12",
    courseBoard: "CBSE",
    group: "School (Class 6–12)",
    streams: ["Arts / Humanities"],
    subjects: [
      "History",
      "Political Science",
      "Geography",
      "Economics",
      "Psychology",
      "Sociology",
      "English Core",
    ],
  },
  {
    id: "bcom",
    label: "B.Com (Bachelor of Commerce)",
    classLevel: "Undergraduate (UG)",
    courseBoard: "B.Com",
    group: "Undergraduate (UG)",
    streams: ["Commerce"],
    subjects: [
      "Financial Accounting",
      "Corporate Accounting",
      "Cost & Management Accounting",
      "Business Law & Corporate Law",
      "Income Tax & GST",
      "Financial Management",
      "Auditing",
      "Micro & Macro Economics",
    ],
  },
  {
    id: "bba",
    label: "BBA (Bachelor of Business Admin)",
    classLevel: "Undergraduate (UG)",
    courseBoard: "BBA",
    group: "Undergraduate (UG)",
    streams: ["Management", "Commerce"],
    subjects: [
      "Principles of Management",
      "Marketing Management",
      "Organizational Behavior",
      "Financial & Management Accounting",
      "Human Resource Management",
      "Business Statistics & Operations",
      "Strategic Management",
    ],
  },
  {
    id: "bsc",
    label: "B.Sc (Bachelor of Science)",
    classLevel: "Undergraduate (UG)",
    courseBoard: "B.Sc",
    group: "Undergraduate (UG)",
    streams: ["Science (PCM / PCB)", "Medical"],
    subjects: [
      "Calculus & Linear Algebra",
      "Classical & Quantum Physics",
      "Organic & Inorganic Chemistry",
      "Cell Biology & Genetics",
      "Data Structures & Algorithms",
      "Probability & Statistics",
      "Biochemistry",
    ],
  },
  {
    id: "ba",
    label: "B.A (Bachelor of Arts)",
    classLevel: "Undergraduate (UG)",
    courseBoard: "B.A",
    group: "Undergraduate (UG)",
    streams: ["Arts / Humanities"],
    subjects: [
      "Indian & World History",
      "Political Theory & Constitution",
      "Development Economics",
      "Sociology",
      "Cognitive & Social Psychology",
      "English Literature",
      "Public Administration",
    ],
  },
  {
    id: "btech",
    label: "B.Tech / B.E (Engineering)",
    classLevel: "Undergraduate (UG)",
    courseBoard: "B.Tech",
    group: "Undergraduate (UG)",
    streams: ["Engineering", "Science (PCM / PCB)"],
    subjects: [
      "Data Structures & Algorithms",
      "Operating Systems",
      "Database Management Systems (DBMS)",
      "Computer Networks",
      "Engineering Mathematics",
      "Digital Logic & Computer Architecture",
      "Thermodynamics & Fluid Mechanics",
      "Signals & Systems",
    ],
  },
  {
    id: "mcom",
    label: "M.Com (Master of Commerce)",
    classLevel: "Postgraduate (PG)",
    courseBoard: "M.Com",
    group: "Postgraduate (PG)",
    streams: ["Commerce"],
    subjects: [
      "Advanced Corporate Accounting",
      "Managerial Economics",
      "Financial Markets & Institutions",
      "Direct & Indirect Taxation",
      "Research Methodology",
    ],
  },
  {
    id: "mba",
    label: "MBA (Master of Business Admin)",
    classLevel: "Postgraduate (PG)",
    courseBoard: "MBA",
    group: "Postgraduate (PG)",
    streams: ["Management", "Commerce"],
    subjects: [
      "Corporate Finance",
      "Strategic Management",
      "Marketing Analytics",
      "Operations & Supply Chain",
      "Business Ethics & Leadership",
    ],
  },
  {
    id: "msc",
    label: "M.Sc (Master of Science)",
    classLevel: "Postgraduate (PG)",
    courseBoard: "M.Sc",
    group: "Postgraduate (PG)",
    streams: ["Science (PCM / PCB)", "Medical", "Engineering"],
    subjects: [
      "Quantum Mechanics",
      "Advanced Organic Synthesis",
      "Real & Complex Analysis",
      "Molecular Biology",
      "Machine Learning & Algorithms",
    ],
  },
  {
    id: "cuet",
    label: "CUET (UG Entrance)",
    classLevel: "Competitive Exams",
    courseBoard: "CUET",
    group: "Competitive Exams",
    streams: [
      "General",
      "Commerce",
      "Science (PCM / PCB)",
      "Arts / Humanities",
    ],
    subjects: [
      "General Test (Quant, Reasoning, GK)",
      "English Language",
      "Accountancy",
      "Business Studies",
      "Economics",
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
      "History & Political Science",
    ],
  },
  {
    id: "ca-foundation",
    label: "ICAI / CA (Foundation & Inter)",
    classLevel: "Competitive Exams",
    courseBoard: "ICAI / CA",
    group: "Competitive Exams",
    streams: ["Commerce", "General"],
    subjects: [
      "Paper 1: Accounting",
      "Paper 2: Business Laws",
      "Paper 3: Quantitative Aptitude (Maths, LR, Stats)",
      "Paper 4: Business Economics",
    ],
  },
  {
    id: "jee",
    label: "JEE (Main & Advanced)",
    classLevel: "Competitive Exams",
    courseBoard: "JEE",
    group: "Competitive Exams",
    streams: ["Engineering", "Science (PCM / PCB)"],
    subjects: [
      "Physics (Mechanics, Electrodynamics, Optics, Modern)",
      "Chemistry (Physical, Organic, Inorganic)",
      "Mathematics (Calculus, Algebra, Coordinate Geometry)",
    ],
  },
  {
    id: "neet",
    label: "NEET UG (Medical)",
    classLevel: "Competitive Exams",
    courseBoard: "NEET",
    group: "Competitive Exams",
    streams: ["Medical", "Science (PCM / PCB)"],
    subjects: [
      "Biology — Botany",
      "Biology — Zoology & Human Physiology",
      "Physics",
      "Chemistry (Organic, Inorganic, Physical)",
    ],
  },
  {
    id: "upsc",
    label: "UPSC CSE (Prelims & Mains)",
    classLevel: "Competitive Exams",
    courseBoard: "UPSC",
    group: "Competitive Exams",
    streams: ["General", "Arts / Humanities"],
    subjects: [
      "Indian Polity & Governance",
      "Modern Indian History & Culture",
      "Indian & World Geography",
      "Indian Economy",
      "Environment, Ecology & Biodiversity",
      "Science & Technology",
      "CSAT (Aptitude & Comprehension)",
    ],
  },
  {
    id: "ssc",
    label: "SSC (CGL / CHSL / MTS)",
    classLevel: "Competitive Exams",
    courseBoard: "SSC",
    group: "Competitive Exams",
    streams: ["General"],
    subjects: [
      "Quantitative Aptitude",
      "General Intelligence & Reasoning",
      "English Comprehension",
      "General Awareness & Current Affairs",
    ],
  },
  {
    id: "banking",
    label: "Banking (IBPS / SBI PO & Clerk)",
    classLevel: "Competitive Exams",
    courseBoard: "Banking",
    group: "Competitive Exams",
    streams: ["General", "Commerce", "Management"],
    subjects: [
      "Quantitative Aptitude & Data Interpretation",
      "Reasoning Ability & Puzzles",
      "English Language",
      "Banking & Financial Awareness",
      "Computer Aptitude",
    ],
  },
  {
    id: "clat",
    label: "CLAT / LL.B (Law Entrance)",
    classLevel: "Competitive Exams",
    courseBoard: "CLAT / LL.B",
    group: "Competitive Exams",
    streams: ["Law", "Arts / Humanities", "General"],
    subjects: [
      "Legal Reasoning & Constitutional Law",
      "Logical Reasoning",
      "Current Affairs & General Knowledge",
      "English Comprehension",
      "Quantitative Techniques",
    ],
  },
];

export interface UniversalSearchHit {
  type: "stream" | "course" | "classLevel" | "subject";
  classId: string;
  classLabel: string;
  classLevel: Exclude<ClassLevelOption, "All Levels">;
  courseBoard: CourseBoardOption;
  subject: string;
  group: string;
  streamTag: AcademicStream;
}

const SYNONYMS: Record<string, string[]> = {
  maths: ["mathematics", "math", "quantitative"],
  math: ["mathematics", "maths"],
  bio: ["biology", "botany", "zoology"],
  phy: ["physics"],
  chem: ["chemistry"],
  eco: ["economics", "economy"],
  acc: ["accountancy", "accounting"],
  accounts: ["accountancy", "accounting"],
  bst: ["business studies"],
  ip: ["informatics practices"],
  cs: ["computer", "informatics", "data structures"],
  pcm: ["science", "physics", "chemistry", "mathematics"],
  pcb: ["science", "physics", "chemistry", "biology"],
  humanities: ["arts", "history", "political", "sociology", "psychology"],
  mgmt: ["management", "bba", "mba"],
  btech: ["b tech", "engineering"],
  bcom: ["b com", "commerce"],
  mcom: ["m com", "commerce"],
  bsc: ["b sc", "science"],
  msc: ["m sc", "science"],
  llb: ["law", "clat"],
  law: ["law", "clat", "legal"],
  cbse: ["class", "cbse"],
  icse: ["icse", "isc", "cbse"],
  isc: ["icse", "isc", "cbse"],
  nios: ["nios", "state board"],
  state: ["state board", "class", "assam", "maharashtra"],
  seba: ["state board", "assam"],
  ahsec: ["state board", "assam"],
  asseb: ["state board", "assam"],
  assam: ["state board", "assam"],
  ca: ["icai", "ca", "accounting"],
  icai: ["icai", "ca", "accounting"],
};

function normalizeToken(str: string): string {
  return str
    .toLowerCase()
    .replace(/[.\-_/(),&–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function searchCurriculum(
  query: string,
  streamFilter: AcademicStream = "All Streams",
  courseBoardFilter: string = "",
  classLevelFilter: ClassLevelOption = "All Levels"
): UniversalSearchHit[] {
  const normQ = normalizeToken(query);
  const compactQ = normQ.replace(/\s+/g, "");
  const tokens = normQ ? normQ.split(" ") : [];
  const expandedTokens = tokens.flatMap((t) => [t, ...(SYNONYMS[t] || [])]);

  const hits: UniversalSearchHit[] = [];

  // Matching Streams
  for (const stream of STREAM_OPTIONS) {
    if (stream === "All Streams") continue;
    const normStream = normalizeToken(stream);
    const matches =
      !normQ ||
      normStream.includes(normQ) ||
      expandedTokens.some((t) => normStream.includes(t));
    if (matches) {
      const firstMatch = CURRICULUM_CATALOG.find((c) =>
        c.streams.includes(stream)
      );
      if (firstMatch) {
        hits.push({
          type: "stream",
          classId: firstMatch.id,
          classLabel: firstMatch.label,
          classLevel: firstMatch.classLevel,
          courseBoard: firstMatch.courseBoard,
          subject: firstMatch.subjects[0],
          group: "Academic Stream",
          streamTag: stream,
        });
      }
    }
  }

  // Matching Class Levels
  if (normQ) {
    for (const lvl of CLASS_LEVEL_OPTIONS) {
      const normLvl = normalizeToken(lvl);
      if (
        normLvl.includes(normQ) ||
        expandedTokens.some((t) => normLvl.includes(t))
      ) {
        const firstMatch = CURRICULUM_CATALOG.find((c) => c.classLevel === lvl);
        if (firstMatch) {
          hits.push({
            type: "classLevel",
            classId: firstMatch.id,
            classLabel: firstMatch.label,
            classLevel: lvl,
            courseBoard: firstMatch.courseBoard,
            subject: firstMatch.subjects[0],
            group: "Class / Level",
            streamTag: firstMatch.streams[0],
          });
        }
      }
    }
  }

  // Matching Courses & Subjects
  for (const cat of CURRICULUM_CATALOG) {
    if (
      streamFilter !== "All Streams" &&
      !cat.streams.includes(streamFilter)
    ) {
      continue;
    }
    if (classLevelFilter !== "All Levels" && cat.classLevel !== classLevelFilter) {
      continue;
    }
    if (
      courseBoardFilter &&
      courseBoardFilter !== "All" &&
      cat.courseBoard !== courseBoardFilter &&
      !(
        courseBoardFilter === "State Board" &&
        cat.group === "School (Class 6–12)"
      )
    ) {
      continue;
    }

    const normLabel = normalizeToken(cat.label);
    const compactLabel = normLabel.replace(/\s+/g, "");
    const normBoard = normalizeToken(cat.courseBoard);
    const normLevel = normalizeToken(cat.classLevel);
    const normStreams = cat.streams.map(normalizeToken).join(" ");

    const courseHaystack = `${normLabel} ${compactLabel} ${normBoard} ${normLevel} ${normStreams}`;
    const courseMatches =
      !normQ ||
      courseHaystack.includes(normQ) ||
      courseHaystack.includes(compactQ) ||
      expandedTokens.some((t) => courseHaystack.includes(t));

    if (courseMatches) {
      hits.push({
        type: "course",
        classId: cat.id,
        classLabel: cat.label,
        classLevel: cat.classLevel,
        courseBoard: cat.courseBoard,
        subject: cat.subjects[0],
        group: cat.group,
        streamTag: cat.streams[0],
      });
    }

    for (const subject of cat.subjects) {
      const normSubj = normalizeToken(subject);
      const compactSubj = normSubj.replace(/\s+/g, "");
      const subjMatches =
        !normQ ||
        normSubj.includes(normQ) ||
        compactSubj.includes(compactQ) ||
        expandedTokens.some((t) => normSubj.includes(t));

      if (subjMatches || (normQ && courseMatches)) {
        hits.push({
          type: "subject",
          classId: cat.id,
          classLabel: cat.label,
          classLevel: cat.classLevel,
          courseBoard: cat.courseBoard,
          subject,
          group: cat.group,
          streamTag: cat.streams[0],
        });
      }
    }
  }

  return hits.slice(0, 40);
}

export const PERSONA_PRESETS = [
  {
    label: "Step-by-step tutor",
    prompt:
      "Explain step by step like a patient tutor, breaking down every formula and concept clearly.",
  },
  {
    label: "Simple Hinglish",
    prompt:
      "Explain concepts in easy, friendly Hinglish (Hindi + English mix) with everyday Indian examples.",
  },
  {
    label: "Board exam style",
    prompt:
      "Write concise, high-scoring board exam answers with clear headings, bullet points, and highlighted keywords.",
  },
  {
    label: "Competitive rigor",
    prompt:
      "Focus on shortcuts, conceptual traps, edge cases, and exam-level problem solving tricks.",
  },
];

export const LANGUAGE_OPTIONS = [
  "English",
  "Hinglish",
  "Hindi",
  "Tamil",
  "Telugu",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Kannada",
  "Malayalam",
];
