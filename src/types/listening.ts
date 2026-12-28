export type Difficulty = '상' | '하';

export type GradeFilter = 'all' | 1 | 2;
export type DifficultyFilter = 'all' | Difficulty;
export type PracticeQuestionKind = 'original' | 'variant';

export interface ScriptLine {
  speaker: string;
  en: string;
  ko: string;
}

export interface QuestionChoice {
  number: number;
  text: string;
  feedback: string | null;
}

export interface QuestionEvidence {
  en: string;
  ko: string;
}

export interface QuestionBlock {
  question: string;
  choices: QuestionChoice[];
  answer: number;
  explanation: string;
  evidence: QuestionEvidence;
}

export interface ListeningItem {
  id: string;
  year: number;
  grade: 1 | 2;
  month: number;
  number: number;
  difficulty: Difficulty;
  type: string;
  audio: string;
  image: string | null;
  script: ScriptLine[];
  summary: string;
  original: QuestionBlock;
  variant: QuestionBlock;
}

export interface BankResponse {
  schemaVersion: number;
  source: string;
  items: ListeningItem[];
}
