export type NavSection =
  | 'dashboard'
  | 'tutor'
  | 'pdf'
  | 'notes'
  | 'quiz'
  | 'flashcards'
  | 'planner'
  | 'analytics'
  | 'settings';

export type TutorLanguage = 'English' | 'Hindi' | 'Hinglish' | 'Bengali';
export type TutorMode = 'standard' | 'beginner' | 'exam' | 'programming' | 'math' | 'revision';
export type ExplanationDepth = 'Concise' | 'Balanced' | 'Detailed';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type NoteMode = 'generate' | 'summarize' | 'simplify' | 'revision';
export type SummaryLength = 'short' | 'detailed';
export type MasteryStatus = 'unseen' | 'review' | 'good' | 'mastered';

export const SUBJECTS = [
  'Physics',
  'Biology',
  'Mathematics',
  'Computer Science',
  'Chemistry',
  'Economics',
  'History',
] as const;

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export type SubjectName = (typeof SUBJECTS)[number] | 'General';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'success' | 'info' | 'error';
}

export interface StudentProfile {
  name: string;
  email: string;
  academicLevel: string;
  major: string;
  dailyGoalMinutes: number;
  dailyCompletedMinutes: number;
  dailyFlashcardGoal: number;
  dailyFlashcardsReviewed: number;
  streakDays: number;
  plan: 'Free' | 'Pro Student';
  preferredLanguage: TutorLanguage;
  explanationDepth: ExplanationDepth;
  examReminders: boolean;
  dailyDigest: boolean;
  avatarUrl: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  subject: string;
  type: 'quiz' | 'note' | 'flashcard' | 'tutor' | 'pdf' | 'planner';
  meta: string;
  timestamp: string;
}

export interface UpcomingExam {
  id: string;
  title: string;
  subject: string;
  date: string;
  daysLeft: number;
  syllabusProgress: number;
  priority: 'High' | 'Medium' | 'Low';
}

export interface RecommendedTopic {
  id: string;
  topic: string;
  subject: string;
  reason: string;
  estimatedMinutes: number;
  masteryPercent: number;
}

export interface WeeklyStudyPoint {
  day: string;
  hours: number;
  goal: number;
  quizScore: number;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: TutorLanguage;
  timestamp: string;
  followUps?: string[];
}

export interface TutorThread {
  id: string;
  title: string;
  subject: string;
  language: TutorLanguage;
  mode?: TutorMode;
  updatedAt: string;
  messages: TutorMessage[];
}

export interface PdfChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citedPages?: number[];
}

export interface StudyDocument {
  id: string;
  name: string;
  subject: string;
  fileSize: string;
  pageCount: number;
  uploadedAt: string;
  sourceType: 'sample' | 'uploaded-pdf' | 'uploaded-text';
  textContent: string;
  pdfBase64?: string;
  objectUrl?: string;
  suggestedQuestions: string[];
  messages: PdfChatMessage[];
}

export interface NoteSection {
  heading: string;
  body: string;
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface SmartNote {
  id: string;
  title: string;
  subject: string;
  mode: NoteMode;
  summary: string;
  keyTakeaways: string[];
  highlightedConcepts?: string[];
  sections: NoteSection[];
  glossary: GlossaryEntry[];
  createdAt: string;
  pinned: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  score: number;
  total: number;
  percentage: number;
  date: string;
  durationSeconds: number;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  hint: string;
  status: MasteryStatus;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  description: string;
  updatedAt: string;
  cards: Flashcard[];
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  dayOfWeek?: WeekDay;
  durationMinutes: number;
  priority: 'High' | 'Medium' | 'Low';
  completed: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  targetSection: NavSection;
}

export interface StudyWorkspaceState {
  profile: StudentProfile;
  weeklyStudy: WeeklyStudyPoint[];
  upcomingExams: UpcomingExam[];
  recommendedTopics: RecommendedTopic[];
  recentActivity: ActivityItem[];
  tutorThreads: TutorThread[];
  documents: StudyDocument[];
  notes: SmartNote[];
  quizHistory: QuizAttempt[];
  flashcardDecks: FlashcardDeck[];
  tasks: StudyTask[];
  notifications: NotificationItem[];
}
