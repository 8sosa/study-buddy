// Shared types between the API routes and the browser.

export const LEVELS = [
  "early_primary",
  "upper_primary",
  "lower_secondary",
  "upper_secondary",
  "undergraduate",
  "postgraduate",
  "professional",
] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABELS: Record<Level, string> = {
  early_primary: "Early primary (ages 5-8)",
  upper_primary: "Upper primary (ages 8-11)",
  lower_secondary: "Lower secondary (ages 11-14)",
  upper_secondary: "Upper secondary (ages 14-18)",
  undergraduate: "Undergraduate",
  postgraduate: "Masters / postgraduate",
  professional: "Professional / expert",
};

export interface ModuleOutline {
  title: string;
  overview: string;
  objectives: string[];
  sourceText: string;
}

export interface Course {
  id: string;
  createdAt: number;
  fileName: string;
  title: string;
  subject: string;
  level: Level;
  levelReason: string;
  modules: ModuleOutline[];
}

export interface Illustration {
  svg: string;
  caption: string;
}

export interface LessonSection {
  heading: string;
  explanation: string;
  keyPoint: string;
  example: string;
  illustration: Illustration | null;
}

export interface Lesson {
  hook: string;
  sections: LessonSection[];
  recap: string[];
  keyTerms: { term: string; definition: string }[];
  funFact: string;
}

export interface QuizQuestion {
  type: "multiple_choice" | "short_answer";
  prompt: string;
  options: string[];
  correctIndex: number;
  modelAnswer: string;
  explanation: string;
}

export interface Quiz {
  questions: QuizQuestion[];
}

export interface GradeResult {
  score: number; // 0..1
  feedback: string;
}

export interface ModuleProgress {
  lesson?: Lesson;
  quiz?: Quiz;
  answers?: (number | string | null)[];
  grades?: (GradeResult | null)[];
  bestScore?: number; // 0..1
  passed?: boolean;
}

export const PASS_MARK = 0.7;
