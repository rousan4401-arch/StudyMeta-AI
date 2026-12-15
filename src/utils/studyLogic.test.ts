import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyGoalProgress,
  calculateFlashcardMastery,
  calculateQuizResult,
  computeDashboardMetrics,
  filterIncorrectQuestions,
  filterNotesBySubjectAndQuery,
  formatMinutesToHours,
  formatNoteAsMarkdown,
  groupTasksByDay,
  splitDocumentIntoPages,
  validateQuizConfig,
} from './studyLogic';
import type { Flashcard, QuizQuestion, SmartNote, StudyTask } from '../types/study';

test('calculateQuizResult and filterIncorrectQuestions evaluate answers accurately', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      question: 'Unit of force?',
      options: ['Joule', 'Newton', 'Watt', 'Pascal'],
      correctIndex: 1,
      explanation: 'Force is measured in Newtons (kg·m/s²).',
    },
    {
      id: 'q2',
      question: 'Powerhouse of the cell?',
      options: ['Ribosome', 'Golgi', 'Mitochondria', 'Lysosome'],
      correctIndex: 2,
      explanation: 'Mitochondria synthesize ATP through oxidative phosphorylation.',
    },
    {
      id: 'q3',
      question: 'Derivative of x^2?',
      options: ['x', '2x', 'x^2', '2'],
      correctIndex: 1,
      explanation: 'By the power rule, d/dx(x^2) = 2x.',
    },
    {
      id: 'q4',
      question: 'Binary search complexity?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctIndex: 1,
      explanation: 'Binary search halves the search space each iteration.',
    },
  ];

  const answers = { q1: 1, q2: 2, q3: 1, q4: 2 };
  const result = calculateQuizResult(questions, answers);
  assert.equal(result.score, 3);
  assert.equal(result.total, 4);
  assert.equal(result.percentage, 75);
  assert.equal(result.gradeLabel, 'Strong');

  const incorrect = filterIncorrectQuestions(questions, answers);
  assert.equal(incorrect.length, 1);
  assert.equal(incorrect[0].id, 'q4');
});

test('calculateFlashcardMastery computes known, unknown, and weighted mastery', () => {
  const cards: Flashcard[] = [
    { id: 'c1', question: 'Q1', answer: 'A1', hint: 'H1', status: 'mastered' },
    { id: 'c2', question: 'Q2', answer: 'A2', hint: 'H2', status: 'mastered' },
    { id: 'c3', question: 'Q3', answer: 'A3', hint: 'H3', status: 'good' },
    { id: 'c4', question: 'Q4', answer: 'A4', hint: 'H4', status: 'unseen' },
  ];

  const stats = calculateFlashcardMastery(cards);
  assert.equal(stats.total, 4);
  assert.equal(stats.knownCount, 3);
  assert.equal(stats.unknownCount, 1);
  assert.equal(stats.masteryPercent, 66);
});

test('calculateDailyGoalProgress clamps at 100% and marks completion', () => {
  const partial = calculateDailyGoalProgress(90, 120);
  assert.equal(partial.percentage, 75);
  assert.equal(partial.remainingMinutes, 30);
  assert.equal(partial.isComplete, false);

  const exceeded = calculateDailyGoalProgress(150, 120);
  assert.equal(exceeded.percentage, 100);
  assert.equal(exceeded.remainingMinutes, 0);
  assert.equal(exceeded.isComplete, true);
});

test('computeDashboardMetrics aggregates study hours, quiz average, and task counts', () => {
  const metrics = computeDashboardMetrics(
    [
      { day: 'Mon', hours: 2.5, goal: 2, quizScore: 84 },
      { day: 'Tue', hours: 3.0, goal: 2, quizScore: 92 },
    ],
    [
      {
        id: 'a1',
        title: 'Kinematics',
        subject: 'Physics',
        topic: 'Kinematics',
        difficulty: 'Medium',
        score: 8,
        total: 10,
        percentage: 80,
        date: '2026-12-14',
        durationSeconds: 180,
      },
      {
        id: 'a2',
        title: 'Derivatives',
        subject: 'Mathematics',
        topic: 'Derivatives',
        difficulty: 'Hard',
        score: 9,
        total: 10,
        percentage: 90,
        date: '2026-12-15',
        durationSeconds: 210,
      },
    ],
    [
      {
        id: 't1',
        title: 'Revise Optics',
        subject: 'Physics',
        dueDate: '2026-12-16',
        dayOfWeek: 'Wed',
        durationMinutes: 45,
        priority: 'High',
        completed: true,
      },
      {
        id: 't2',
        title: 'Bio Lab Notes',
        subject: 'Biology',
        dueDate: '2026-12-17',
        dayOfWeek: 'Thu',
        durationMinutes: 30,
        priority: 'Medium',
        completed: false,
      },
    ],
    10
  );

  assert.equal(metrics.totalStudyHours, 15.5);
  assert.equal(metrics.completedQuizzes, 2);
  assert.equal(metrics.overallPerformance, 85);
  assert.equal(metrics.completedTasksCount, 1);
  assert.equal(metrics.pendingTasksCount, 1);
});

test('filterNotesBySubjectAndQuery and formatNoteAsMarkdown work cleanly', () => {
  const note: SmartNote = {
    id: 'n1',
    title: 'Thermodynamics Laws',
    subject: 'Physics',
    mode: 'summarize',
    summary: 'Entropy and energy conservation.',
    keyTakeaways: ['First law conserves energy'],
    highlightedConcepts: ['Carnot Efficiency', 'Entropy'],
    sections: [{ heading: 'First Law', body: 'Delta U = Q - W' }],
    glossary: [{ term: 'Adiabatic', definition: 'Q = 0' }],
    createdAt: '2026-12-12',
    pinned: true,
  };

  const matched = filterNotesBySubjectAndQuery([note], 'Physics', 'carnot');
  assert.equal(matched.length, 1);

  const md = formatNoteAsMarkdown(note);
  assert.ok(md.includes('# Thermodynamics Laws'));
  assert.ok(md.includes('## Key Concepts'));
  assert.ok(md.includes('- **Adiabatic**: Q = 0'));
});

test('groupTasksByDay maps tasks into 7 weekday buckets', () => {
  const tasks: StudyTask[] = [
    {
      id: 't1',
      title: 'Optics',
      subject: 'Physics',
      dueDate: 'Mon',
      dayOfWeek: 'Mon',
      durationMinutes: 30,
      priority: 'High',
      completed: false,
    },
    {
      id: 't2',
      title: 'Graphs',
      subject: 'Computer Science',
      dueDate: 'Thu',
      dayOfWeek: 'Thu',
      durationMinutes: 45,
      priority: 'Medium',
      completed: true,
    },
  ];

  const grouped = groupTasksByDay(tasks);
  assert.equal(grouped.Mon.length, 1);
  assert.equal(grouped.Thu.length, 1);
  assert.equal(grouped.Sun.length, 0);
});

test('splitDocumentIntoPages splits explicit page markers accurately', () => {
  const pages = splitDocumentIntoPages(
    '--- PAGE 1 ---\nIntro text\n--- PAGE 2 ---\nSecond page text'
  );
  assert.equal(pages.length, 2);
  assert.equal(pages[0], 'Intro text');
  assert.equal(pages[1], 'Second page text');
});

test('validateQuizConfig and formatMinutesToHours validate edge cases', () => {
  assert.equal(validateQuizConfig('Physics', '', 5).valid, false);
  assert.equal(validateQuizConfig('Physics', 'Electromagnetism', 5).valid, true);
  assert.equal(formatMinutesToHours(45), '45m');
  assert.equal(formatMinutesToHours(135), '2h 15m');
});
