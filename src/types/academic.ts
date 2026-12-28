export type AppLanguage = "ar" | "en";
export type ThemeMode = "light" | "dark";

export type NavSection =
  | "library"
  | "professor"
  | "quizzes"
  | "study-tools"
  | "podcast"
  | "whiteboard"
  | "planner";

export interface PDFPageContent {
  pageNumber: number;
  text: string;
  headings: string[];
  tables?: string[][];
  equations?: string[];
  ocrUsed?: boolean;
}

export interface PDFChapter {
  id: string;
  title: string;
  startPage: number;
  endPage: number;
  summary?: string;
}

export interface PDFChunk {
  id: string;
  courseId: string;
  chapterId?: string;
  pageNumber: number;
  text: string;
  tokens: string[];
}

export interface Course {
  id: string;
  title: string;
  titleEn: string;
  subject: string;
  fileName: string;
  fileSizeBytes: number;
  totalPages: number;
  progressPercent: number;
  lastStudiedAt: string;
  weakTopics: string[];
  chapters: PDFChapter[];
  pages: PDFPageContent[];
  chunks: PDFChunk[];
  isSample?: boolean;
  /** Optional base64 or object URL for binary PDF rendering */
  pdfDataUrl?: string;
}

export type ProfessorStyle = "beginner" | "academic" | "exam";
export type ProfessorTone = "msa" | "egyptian";

export interface Citation {
  pageNumber: number;
  excerpt: string;
  chapterTitle?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  style?: ProfessorStyle;
  tone?: ProfessorTone;
  citations?: Citation[];
  socraticFollowUps?: string[];
  conceptualLinks?: string[];
}

export type QuestionType = "mcq" | "true_false" | "fill_blank" | "essay" | "comparison";
export type QuestionDifficulty = "easy" | "medium" | "hard" | "trick";

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  topic: string;
  pageNumber: number;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  distractorReasons?: Record<string, string>;
  comparisonRows?: { aspect: string; itemA: string; itemB: string }[];
}

export interface QuizAttempt {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  topic: string;
  timestamp: string;
}

export interface SummaryData {
  chapterTitle: string;
  executiveSummary: string;
  keyConcepts: string[];
  definitions: { term: string; definition: string; pageNumber: number }[];
  comparisons: {
    title: string;
    headers: [string, string, string];
    rows: [string, string, string][];
  }[];
}

export interface Flashcard {
  id: string;
  courseId: string;
  front: string;
  back: string;
  pageNumber: number;
  topic: string;
  // SM-2 state
  interval: number;
  repetitions: number;
  easeFactor: number;
  nextReviewDate: string;
  lastRating?: "easy" | "medium" | "hard" | "again";
}

export interface MindMapNodeData {
  id: string;
  label: string;
  sublabel?: string;
  pageNumber?: number;
  category: "root" | "chapter" | "concept" | "detail";
  parentId?: string;
}

export interface NoteItem {
  id: string;
  courseId: string;
  pageNumber: number;
  title: string;
  content: string;
  highlightText?: string;
  createdAt: string;
}

export type PodcastFormat = "dialogue" | "solo";
export type PodcastDuration = "short" | "medium" | "deep";

export interface PodcastSegment {
  id: string;
  speaker: "professor" | "student";
  speakerName: string;
  text: string;
  startTimeSec: number;
  endTimeSec: number;
  pageNumber: number;
}

export interface PodcastEpisode {
  id: string;
  courseId: string;
  title: string;
  format: PodcastFormat;
  durationPreset: PodcastDuration;
  totalDurationSec: number;
  segments: PodcastSegment[];
  createdAt: string;
}

export type WhiteboardVisualType =
  | "diagram_layers"
  | "flowchart"
  | "equation"
  | "comparison"
  | "cycle";

export interface WhiteboardScene {
  id: string;
  sceneNumber: number;
  title: string;
  narration: string;
  visualType: WhiteboardVisualType;
  drawingInstructions: string;
  keywords: string[];
  equationOrFormula?: string;
  durationSec: number;
  pageNumber: number;
}

export interface StudyPlanDay {
  dayIndex: number;
  date: string;
  chapterTitle: string;
  startPage: number;
  endPage: number;
  tasks: string[];
  completed: boolean;
}
