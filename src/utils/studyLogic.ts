import type {
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  SmartNote,
  StudyTask,
  StudyWorkspaceState,
  WeekDay,
  WeeklyStudyPoint,
} from '../types/study';
import { WEEK_DAYS } from '../types/study';

export interface QuizEvaluation {
  score: number;
  total: number;
  percentage: number;
  gradeLabel: 'Mastery' | 'Strong' | 'Developing' | 'Needs Review';
  breakdown: Array<{
    questionId: string;
    selectedIndex: number | null;
    correctIndex: number;
    isCorrect: boolean;
  }>;
}

export function calculateQuizResult(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, number>
): QuizEvaluation {
  const total = questions.length;
  if (total === 0) {
    return { score: 0, total: 0, percentage: 0, gradeLabel: 'Needs Review', breakdown: [] };
  }

  let score = 0;
  const breakdown = questions.map((q) => {
    const selectedIndex =
      typeof selectedAnswers[q.id] === 'number' ? selectedAnswers[q.id] : null;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;
    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
    };
  });

  const percentage = Math.round((score / total) * 100);
  let gradeLabel: QuizEvaluation['gradeLabel'] = 'Needs Review';
  if (percentage >= 90) gradeLabel = 'Mastery';
  else if (percentage >= 75) gradeLabel = 'Strong';
  else if (percentage >= 55) gradeLabel = 'Developing';

  return { score, total, percentage, gradeLabel, breakdown };
}

export function filterIncorrectQuestions(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, number>
): QuizQuestion[] {
  return questions.filter((q) => selectedAnswers[q.id] !== q.correctIndex);
}

export interface FlashcardMasteryStats {
  total: number;
  mastered: number;
  good: number;
  review: number;
  unseen: number;
  knownCount: number;
  unknownCount: number;
  masteryPercent: number;
}

export function calculateFlashcardMastery(cards: Flashcard[]): FlashcardMasteryStats {
  const total = cards.length;
  if (total === 0) {
    return {
      total: 0,
      mastered: 0,
      good: 0,
      review: 0,
      unseen: 0,
      knownCount: 0,
      unknownCount: 0,
      masteryPercent: 0,
    };
  }

  let mastered = 0;
  let good = 0;
  let review = 0;
  let unseen = 0;

  for (const card of cards) {
    if (card.status === 'mastered') mastered += 1;
    else if (card.status === 'good') good += 1;
    else if (card.status === 'review') review += 1;
    else unseen += 1;
  }

  const knownCount = mastered + good;
  const unknownCount = review + unseen;
  const weighted = mastered + good * 0.65 + review * 0.25;
  const masteryPercent = Math.min(100, Math.round((weighted / total) * 100));

  return {
    total,
    mastered,
    good,
    review,
    unseen,
    knownCount,
    unknownCount,
    masteryPercent,
  };
}

export interface DailyGoalProgress {
  completedMinutes: number;
  goalMinutes: number;
  percentage: number;
  remainingMinutes: number;
  isComplete: boolean;
}

export function calculateDailyGoalProgress(
  completedMinutes: number,
  goalMinutes: number
): DailyGoalProgress {
  const safeGoal = Math.max(15, goalMinutes);
  const safeCompleted = Math.max(0, completedMinutes);
  const percentage = Math.min(100, Math.round((safeCompleted / safeGoal) * 100));
  const remainingMinutes = Math.max(0, safeGoal - safeCompleted);

  return {
    completedMinutes: safeCompleted,
    goalMinutes: safeGoal,
    percentage,
    remainingMinutes,
    isComplete: safeCompleted >= safeGoal,
  };
}

export interface DashboardMetrics {
  totalStudyHours: number;
  completedQuizzes: number;
  overallPerformance: number;
  completedTasksCount: number;
  pendingTasksCount: number;
}

export function computeDashboardMetrics(
  weeklyStudy: WeeklyStudyPoint[],
  quizHistory: QuizAttempt[],
  tasks: StudyTask[],
  baseHistoricalHours = 28.5
): DashboardMetrics {
  const weekHours = weeklyStudy.reduce((sum, pt) => sum + pt.hours, 0);
  const totalStudyHours = Math.round((baseHistoricalHours + weekHours) * 10) / 10;

  const completedQuizzes = quizHistory.length;
  const overallPerformance =
    completedQuizzes > 0
      ? Math.round(
          quizHistory.reduce((sum, attempt) => sum + attempt.percentage, 0) / completedQuizzes
        )
      : 0;

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const pendingTasksCount = tasks.length - completedTasksCount;

  return {
    totalStudyHours,
    completedQuizzes,
    overallPerformance,
    completedTasksCount,
    pendingTasksCount,
  };
}

export function filterNotesBySubjectAndQuery(
  notes: SmartNote[],
  subjectFilter: string,
  query: string
): SmartNote[] {
  const normalizedQuery = query.trim().toLowerCase();
  return notes
    .filter((note) => {
      if (subjectFilter !== 'All' && note.subject !== subjectFilter) return false;
      if (!normalizedQuery) return true;
      const inTitle = note.title.toLowerCase().includes(normalizedQuery);
      const inSummary = note.summary.toLowerCase().includes(normalizedQuery);
      const inSubject = note.subject.toLowerCase().includes(normalizedQuery);
      const inTakeaways = note.keyTakeaways.some((t) =>
        t.toLowerCase().includes(normalizedQuery)
      );
      const inHighlights = (note.highlightedConcepts || []).some((h) =>
        h.toLowerCase().includes(normalizedQuery)
      );
      return inTitle || inSummary || inSubject || inTakeaways || inHighlights;
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
}

export function formatNoteAsMarkdown(note: SmartNote): string {
  const lines: string[] = [
    `# ${note.title}`,
    `Subject: ${note.subject} · Mode: ${note.mode} · Date: ${note.createdAt}`,
    '',
    '## Summary',
    note.summary,
  ];

  if (note.highlightedConcepts && note.highlightedConcepts.length > 0) {
    lines.push('', '## Key Concepts', note.highlightedConcepts.join(' · '));
  }

  if (note.keyTakeaways.length > 0) {
    lines.push('', '## Key Takeaways', ...note.keyTakeaways.map((t) => `- ${t}`));
  }

  for (const sec of note.sections) {
    lines.push('', `## ${sec.heading}`, sec.body);
  }

  if (note.glossary.length > 0) {
    lines.push(
      '',
      '## Glossary',
      ...note.glossary.map((g) => `- **${g.term}**: ${g.definition}`)
    );
  }

  return lines.join('\n');
}

export function groupTasksByDay(tasks: StudyTask[]): Record<WeekDay, StudyTask[]> {
  const grouped: Record<WeekDay, StudyTask[]> = {
    Mon: [],
    Tue: [],
    Wed: [],
    Thu: [],
    Fri: [],
    Sat: [],
    Sun: [],
  };

  for (const task of tasks) {
    const day = task.dayOfWeek && WEEK_DAYS.includes(task.dayOfWeek) ? task.dayOfWeek : 'Tue';
    grouped[day].push(task);
  }

  return grouped;
}

export function splitDocumentIntoPages(textContent: string): string[] {
  if (!textContent.trim()) return [];
  const explicitPages = textContent
    .split(/\n?---\s*PAGE\s+\d+\s*---\n?/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (explicitPages.length > 1) return explicitPages;

  // Fallback chunking by section headings
  const chunks = textContent
    .split(/\n(?=(?:Section|Chapter|Lecture)\s+\d)/i)
    .map((c) => c.trim())
    .filter(Boolean);
  return chunks.length > 0 ? chunks : [textContent.trim()];
}

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateQuizConfig(
  subject: string,
  topic: string,
  questionCount: number
): ValidationResult {
  if (!subject.trim()) {
    return { valid: false, error: 'Please select a subject.' };
  }
  if (topic.trim().length < 2) {
    return { valid: false, error: 'Please enter a topic (at least 2 characters).' };
  }
  if (!Number.isInteger(questionCount) || questionCount < 3 || questionCount > 15) {
    return { valid: false, error: 'Question count must be between 3 and 15.' };
  }
  return { valid: true, error: null };
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Note' | 'Flashcards' | 'Exam' | 'Task' | 'Document';
  section: 'notes' | 'flashcards' | 'dashboard' | 'planner' | 'pdf';
}

export function searchWorkspace(
  state: StudyWorkspaceState,
  query: string
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  for (const note of state.notes) {
    if (
      note.title.toLowerCase().includes(q) ||
      note.subject.toLowerCase().includes(q) ||
      note.summary.toLowerCase().includes(q)
    ) {
      results.push({
        id: `note-${note.id}`,
        title: note.title,
        subtitle: `${note.subject} · Smart Note`,
        category: 'Note',
        section: 'notes',
      });
    }
  }

  for (const deck of state.flashcardDecks) {
    if (
      deck.title.toLowerCase().includes(q) ||
      deck.subject.toLowerCase().includes(q)
    ) {
      results.push({
        id: `deck-${deck.id}`,
        title: deck.title,
        subtitle: `${deck.subject} · ${deck.cards.length} flashcards`,
        category: 'Flashcards',
        section: 'flashcards',
      });
    }
  }

  for (const doc of state.documents) {
    if (doc.name.toLowerCase().includes(q) || doc.subject.toLowerCase().includes(q)) {
      results.push({
        id: `doc-${doc.id}`,
        title: doc.name,
        subtitle: `${doc.subject} · ${doc.pageCount} pages`,
        category: 'Document',
        section: 'pdf',
      });
    }
  }

  for (const exam of state.upcomingExams) {
    if (exam.title.toLowerCase().includes(q) || exam.subject.toLowerCase().includes(q)) {
      results.push({
        id: `exam-${exam.id}`,
        title: exam.title,
        subtitle: `${exam.subject} · In ${exam.daysLeft} days`,
        category: 'Exam',
        section: 'dashboard',
      });
    }
  }

  for (const task of state.tasks) {
    if (task.title.toLowerCase().includes(q) || task.subject.toLowerCase().includes(q)) {
      results.push({
        id: `task-${task.id}`,
        title: task.title,
        subtitle: `${task.subject} · ${task.durationMinutes} min`,
        category: 'Task',
        section: 'planner',
      });
    }
  }

  return results.slice(0, 8);
}

export function formatMinutesToHours(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}
