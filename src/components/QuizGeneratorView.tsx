import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { SUBJECTS } from '../types/study';
import type { DifficultyLevel, QuizAttempt, QuizQuestion } from '../types/study';
import { SAMPLE_QUIZ_PACKS } from '../data/seedData';
import { generateQuizWithAi } from '../services/aiClient';
import {
  calculateQuizResult,
  filterIncorrectQuestions,
  validateQuizConfig,
} from '../utils/studyLogic';

interface QuizGeneratorViewProps {
  quizHistory: QuizAttempt[];
  pendingTopic?: { subject: string; topic: string } | null;
  onClearPendingTopic?: () => void;
  onCompleteQuiz: (attempt: Omit<QuizAttempt, 'id' | 'date'>) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

type QuizPhase = 'config' | 'active' | 'results';
type FeedbackMode = 'instant' | 'end';

export const QuizGeneratorView: React.FC<QuizGeneratorViewProps> = ({
  quizHistory,
  pendingTopic,
  onClearPendingTopic,
  onCompleteQuiz,
  onNotify,
}) => {
  const [phase, setPhase] = useState<QuizPhase>('config');

  // Config form state
  const [subject, setSubject] = useState<string>('Physics');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [timedMode, setTimedMode] = useState<boolean>(true);
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>('instant');
  const [formError, setFormError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Active quiz state
  const [activeQuizTitle, setActiveQuizTitle] = useState('');
  const [activeSubject, setActiveSubject] = useState('Physics');
  const [activeTopic, setActiveTopic] = useState('');
  const [activeDifficulty, setActiveDifficulty] = useState<DifficultyLevel>('Medium');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState<number>(300);

  // Results review filter
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  const selectedAnswersRef = useRef(selectedAnswers);
  selectedAnswersRef.current = selectedAnswers;

  useEffect(() => {
    if (pendingTopic && pendingTopic.topic) {
      setSubject(pendingTopic.subject || 'Physics');
      setTopic(pendingTopic.topic);
      setPhase('config');
      onClearPendingTopic?.();
    }
  }, [pendingTopic, onClearPendingTopic]);

  const finishQuizInternal = useCallback(
    (timedOut = false) => {
      const durationSeconds = Math.max(5, Math.floor((Date.now() - startedAt) / 1000));
      setElapsedSeconds(durationSeconds);
      const evalNow = calculateQuizResult(questions, selectedAnswersRef.current);
      onCompleteQuiz({
        title: activeQuizTitle,
        subject: activeSubject,
        topic: activeTopic,
        difficulty: activeDifficulty,
        score: evalNow.score,
        total: evalNow.total,
        percentage: evalNow.percentage,
        durationSeconds,
      });
      setReviewFilter('all');
      setPhase('results');
      onNotify?.(
        timedOut ? 'Time is up — Quiz submitted' : 'Quiz completed',
        `Scored ${evalNow.percentage}% (${evalNow.score}/${evalNow.total} correct).`,
        evalNow.percentage >= 75 ? 'success' : 'info'
      );
    },
    [
      activeDifficulty,
      activeQuizTitle,
      activeSubject,
      activeTopic,
      onCompleteQuiz,
      onNotify,
      questions,
      startedAt,
    ]
  );

  useEffect(() => {
    if (phase !== 'active') return;
    const interval = window.setInterval(() => {
      const nextElapsed = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSeconds(nextElapsed);
      if (timedMode && nextElapsed >= timeLimitSeconds) {
        window.clearInterval(interval);
        finishQuizInternal(true);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, startedAt, timedMode, timeLimitSeconds, finishQuizInternal]);

  const evaluation = useMemo(
    () => calculateQuizResult(questions, selectedAnswers),
    [questions, selectedAnswers]
  );

  const incorrectQuestions = useMemo(
    () => filterIncorrectQuestions(questions, selectedAnswers),
    [questions, selectedAnswers]
  );

  const startQuizSession = (params: {
    title: string;
    subject: string;
    topic: string;
    difficulty: DifficultyLevel;
    questions: QuizQuestion[];
  }) => {
    setActiveQuizTitle(params.title);
    setActiveSubject(params.subject);
    setActiveTopic(params.topic);
    setActiveDifficulty(params.difficulty);
    setQuestions(params.questions);
    setSelectedAnswers({});
    setCurrentIndex(0);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setTimeLimitSeconds(params.questions.length * 60);
    setReviewFilter('all');
    setPhase('active');
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateQuizConfig(subject, topic, questionCount);
    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }

    setFormError(null);
    setIsGenerating(true);

    try {
      const result = await generateQuizWithAi({
        subject,
        topic: topic.trim(),
        difficulty,
        count: questionCount,
      });

      const hydratedQuestions: QuizQuestion[] = result.questions.map((q, idx) => ({
        ...q,
        id: `ai-q-${Date.now()}-${idx}`,
      }));

      startQuizSession({
        title: result.quizTitle,
        subject,
        topic: topic.trim(),
        difficulty,
        questions: hydratedQuestions,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI quiz. Please check your Gemini API configuration.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const formatTimer = (sec: number) => {
    const safe = Math.max(0, sec);
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // PHASE 1: QUIZ CONFIGURATION
  if (phase === 'config') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
            Quiz Generator
          </h1>
          <p className="text-sm text-[#545670] mt-0.5">
            Build custom practice exams with timed mode, instant explanations, and targeted review of missed questions.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* AI Quiz Builder Form */}
          <section className="xl:col-span-7 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Custom AI Quiz Builder
            </h2>
            <p className="text-xs text-[#6A6C85] mt-0.5">
              Configure subject, difficulty, timing, and feedback style before launching.
            </p>

            <form onSubmit={handleGenerateAiQuiz} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="quiz-subject"
                    className="block text-xs font-semibold text-[#202033] mb-1.5"
                  >
                    Subject
                  </label>
                  <select
                    id="quiz-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quiz-count"
                    className="block text-xs font-semibold text-[#202033] mb-1.5"
                  >
                    Number of Questions
                  </label>
                  <select
                    id="quiz-count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  >
                    {[3, 5, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} Questions
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="quiz-topic"
                  className="block text-xs font-semibold text-[#202033] mb-1.5"
                >
                  Topic
                </label>
                <input
                  id="quiz-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g., Carnot Cycle & Entropy, Organic Functional Groups, Dijkstra's Algorithm"
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#202033] placeholder:text-[#7A7D96] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF]"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#202033] mb-1.5">
                  Difficulty Level
                </span>
                <div
                  role="group"
                  aria-label="Quiz difficulty"
                  className="grid grid-cols-3 gap-2 rounded-xl bg-[#F3F4FA] p-1"
                >
                  {(['Easy', 'Medium', 'Hard'] as DifficultyLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        difficulty === level
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#545670] hover:text-[#17152D]'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Timed Mode + Feedback Style Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-[#202033] mb-1.5">
                    Timer Mode
                  </span>
                  <div
                    role="group"
                    aria-label="Quiz timer mode"
                    className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3F4FA] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setTimedMode(true)}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                        timedMode
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#545670] hover:text-[#17152D]'
                      }`}
                    >
                      <Timer className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>Timed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimedMode(false)}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        !timedMode
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#545670] hover:text-[#17152D]'
                      }`}
                    >
                      Untimed
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#202033] mb-1.5">
                    Answer Feedback
                  </span>
                  <div
                    role="group"
                    aria-label="Answer feedback timing"
                    className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3F4FA] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setFeedbackMode('instant')}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                        feedbackMode === 'instant'
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#545670] hover:text-[#17152D]'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>Instant</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedbackMode('end')}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        feedbackMode === 'end'
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#545670] hover:text-[#17152D]'
                      }`}
                    >
                      At End
                    </button>
                  </div>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isGenerating}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#8064E8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#6D50D8] disabled:opacity-50 transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating Quiz with Gemini AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate AI Quiz</span>
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Ready-to-Practice Question Banks + Recent Scores */}
          <div className="xl:col-span-5 space-y-6">
            <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#17152D]">
                    Practice Question Banks
                  </h2>
                  <p className="text-xs text-[#6A6C85] mt-0.5">
                    Uses your selected {timedMode ? 'Timed' : 'Untimed'} · {feedbackMode === 'instant' ? 'Instant feedback' : 'End review'} settings
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-[#F0F1F7]">
                {SAMPLE_QUIZ_PACKS.map((pack) => (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#17152D] truncate">
                        {pack.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#6A6C85]">
                        {pack.subject} · {pack.difficulty} · {pack.questions.length} questions
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        startQuizSession({
                          title: pack.title,
                          subject: pack.subject,
                          topic: pack.topic,
                          difficulty: pack.difficulty,
                          questions: pack.questions,
                        })
                      }
                      className="rounded-lg bg-[#EAE5FF] px-3.5 py-2 text-xs font-semibold text-[#17152D] hover:bg-[#DDD5FF] transition-colors whitespace-nowrap shrink-0"
                    >
                      Start Practice
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
              <h2 className="font-display text-base font-semibold text-[#17152D]">
                Recent Quiz Attempts ({quizHistory.length})
              </h2>
              <ul className="mt-3 divide-y divide-[#F0F1F7]">
                {quizHistory.slice(0, 4).map((attempt) => (
                  <li
                    key={attempt.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#17152D] truncate">
                        {attempt.title}
                      </div>
                      <div className="text-xs text-[#6A6C85]">
                        {attempt.subject} · {attempt.difficulty} · {attempt.date}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-[#17152D] tabular-nums">
                        {attempt.percentage}%
                      </div>
                      <div className="font-mono text-[11px] text-[#6A6C85] tabular-nums">
                        {attempt.score}/{attempt.total}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 2: INTERACTIVE QUIZ PLAYER
  if (phase === 'active') {
    const currentQuestion = questions[currentIndex];
    const answeredCount = Object.keys(selectedAnswers).length;
    const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);
    const chosenIndex = selectedAnswers[currentQuestion.id];
    const hasAnsweredCurrent = typeof chosenIndex === 'number';
    const showInstantReveal = feedbackMode === 'instant' && hasAnsweredCurrent;
    const remainingSeconds = Math.max(0, timeLimitSeconds - elapsedSeconds);
    const isLowTime = timedMode && remainingSeconds <= 30;

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-medium text-[#8064E8]">
              {activeSubject} · {activeDifficulty} · {feedbackMode === 'instant' ? 'Instant Feedback' : 'Exam Mode'}
            </div>
            <h1 className="font-display text-xl font-bold text-[#17152D]">
              {activeQuizTitle}
            </h1>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums ${
                isLowTime ? 'text-[#DC2626]' : 'text-[#17152D]'
              }`}
            >
              <Clock className={`h-4 w-4 ${isLowTime ? 'text-[#DC2626]' : 'text-[#8064E8]'}`} />
              {timedMode ? `${formatTimer(remainingSeconds)} left` : formatTimer(elapsedSeconds)}
            </span>
            <span className="font-mono text-[#545670] tabular-nums">
              Answered {answeredCount}/{questions.length}
            </span>
          </div>
        </div>

        {/* Progress Bar + Question Navigator */}
        <div className="space-y-2.5">
          <div className="h-2 w-full rounded-full bg-[#ECEEF7] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#8064E8] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {questions.map((q, idx) => {
              const ans = selectedAnswers[q.id];
              const answered = typeof ans === 'number';
              const isCurr = idx === currentIndex;
              let dotStyle = 'border-[#E4E6F0] bg-white text-[#6A6C85]';
              if (isCurr) {
                dotStyle = 'border-[#17152D] bg-[#17152D] text-white';
              } else if (answered && feedbackMode === 'instant') {
                dotStyle =
                  ans === q.correctIndex
                    ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]';
              } else if (answered) {
                dotStyle = 'border-[#C7BDF7] bg-[#EAE5FF] text-[#17152D]';
              }
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Jump to question ${idx + 1}`}
                  className={`h-7 w-7 rounded-lg border font-mono text-xs font-semibold transition-colors tabular-nums ${dotStyle}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Card */}
        <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 sm:p-8 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
          <div className="font-mono text-xs font-semibold text-[#6A6C85] tabular-nums">
            Question {currentIndex + 1} of {questions.length}
          </div>
          <h2 className="mt-2 font-display text-lg font-semibold text-[#17152D] leading-snug">
            {currentQuestion.question}
          </h2>

          <div className="mt-6 space-y-3" role="radiogroup" aria-label="Answer options">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = chosenIndex === idx;
              const isCorrectOption = idx === currentQuestion.correctIndex;
              const letter = String.fromCharCode(65 + idx);

              let optionStyle =
                'border-[#E4E6F0] bg-white text-[#202033] hover:border-[#B9B0EE] hover:bg-[#FAFBFD]';
              let badgeStyle = 'bg-[#F3F4FA] text-[#545670]';

              if (showInstantReveal) {
                if (isCorrectOption) {
                  optionStyle = 'border-[#86EFAC] bg-[#F0FDF4] font-medium text-[#14532D]';
                  badgeStyle = 'bg-[#16A34A] text-white';
                } else if (isSelected && !isCorrectOption) {
                  optionStyle = 'border-[#FECACA] bg-[#FEF2F2] font-medium text-[#991B1B]';
                  badgeStyle = 'bg-[#DC2626] text-white';
                } else {
                  optionStyle = 'border-[#ECEEF5] bg-[#FAFBFD] text-[#7A7D96]';
                }
              } else if (isSelected) {
                optionStyle = 'border-[#8064E8] bg-[#EAE5FF]/55 font-medium text-[#17152D]';
                badgeStyle = 'bg-[#8064E8] text-white';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={showInstantReveal}
                  onClick={() =>
                    setSelectedAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: idx,
                    }))
                  }
                  className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left text-sm transition-all disabled:cursor-default ${optionStyle}`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-semibold shrink-0 ${badgeStyle}`}
                  >
                    {letter}
                  </span>
                  <span className="leading-snug flex-1">{opt}</span>
                  {showInstantReveal && isCorrectOption && (
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                  )}
                  {showInstantReveal && isSelected && !isCorrectOption && (
                    <XCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback Explanation Drawer */}
          {showInstantReveal && (
            <div
              className={`mt-5 rounded-xl border px-4 py-3.5 text-xs leading-relaxed animate-page-enter ${
                chosenIndex === currentQuestion.correctIndex
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]'
              }`}
            >
              <div className="font-semibold mb-1">
                {chosenIndex === currentQuestion.correctIndex
                  ? 'Correct! Well done.'
                  : `Incorrect — Correct answer is ${String.fromCharCode(65 + currentQuestion.correctIndex)}.`}
              </div>
              <p className="text-[#353750]">{currentQuestion.explanation}</p>
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-[#F0F1F7] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC] disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#262348]"
              >
                <span>Next Question</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finishQuizInternal(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8064E8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#6D50D8]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Submit Quiz</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // PHASE 3: FINAL SCORE DASHBOARD & INCORRECT ANSWER REVIEW
  const displayedQuestions =
    reviewFilter === 'incorrect' ? incorrectQuestions : questions;
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - evaluation.percentage / 100);
  const ringColor =
    evaluation.percentage >= 80
      ? '#16A34A'
      : evaluation.percentage >= 60
      ? '#8064E8'
      : '#D97706';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 sm:p-8 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            {/* Score Progress Ring */}
            <div className="relative h-24 w-24 shrink-0">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#ECEEF7"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold text-[#17152D] tabular-nums">
                  {evaluation.percentage}%
                </span>
                <span className="text-[10px] text-[#6A6C85] font-medium">Accuracy</span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#6A6C85]">
                <Award className="h-3.5 w-3.5 text-[#8064E8]" />
                <span>
                  Quiz Completed · {activeSubject} · {activeDifficulty}
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#17152D]">
                {activeQuizTitle}
              </h1>
              <p className="mt-1 text-sm text-[#545670]">
                Band: <strong className="text-[#17152D]">{evaluation.gradeLabel}</strong> ·{' '}
                <span className="font-mono tabular-nums text-[#16A34A] font-semibold">
                  {evaluation.score} correct
                </span>{' '}
                ·{' '}
                <span className="font-mono tabular-nums text-[#DC2626] font-semibold">
                  {incorrectQuestions.length} missed
                </span>{' '}
                · Time{' '}
                <span className="font-mono tabular-nums">{formatTimer(elapsedSeconds)}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2.5 pt-5 border-t border-[#F0F1F7]">
          <button
            type="button"
            onClick={() => {
              setSelectedAnswers({});
              setCurrentIndex(0);
              setStartedAt(Date.now());
              setElapsedSeconds(0);
              setPhase('active');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retake Full Quiz</span>
          </button>

          {incorrectQuestions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                startQuizSession({
                  title: `${activeQuizTitle} — Missed Review`,
                  subject: activeSubject,
                  topic: activeTopic,
                  difficulty: activeDifficulty,
                  questions: incorrectQuestions,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAE5FF] px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#DDD5FF] transition-colors"
            >
              <XCircle className="h-3.5 w-3.5 text-[#8064E8]" />
              <span>Retry Missed Questions ({incorrectQuestions.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPhase('config')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#262348]"
          >
            <span>Generate New Quiz</span>
          </button>
        </div>
      </section>

      {/* Answer Breakdown & Incorrect Filter */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Answer Review & Detailed Explanations
          </h2>

          <div
            role="tablist"
            aria-label="Filter quiz review"
            className="inline-flex items-center gap-1 rounded-xl bg-[#F3F4FA] p-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'all'}
              onClick={() => setReviewFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                reviewFilter === 'all'
                  ? 'bg-white text-[#17152D] shadow-xs'
                  : 'text-[#6A6C85] hover:text-[#17152D]'
              }`}
            >
              All Questions ({questions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'incorrect'}
              onClick={() => setReviewFilter('incorrect')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                reviewFilter === 'incorrect'
                  ? 'bg-white text-[#DC2626] shadow-xs'
                  : 'text-[#6A6C85] hover:text-[#17152D]'
              }`}
            >
              Incorrect Only ({incorrectQuestions.length})
            </button>
          </div>
        </div>

        {displayedQuestions.length === 0 ? (
          <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 text-center">
            <CheckCircle2 className="h-7 w-7 text-[#16A34A] mx-auto" />
            <p className="mt-2 font-display text-sm font-semibold text-[#14532D]">
              Perfect score! Zero incorrect answers to review.
            </p>
          </div>
        ) : (
          displayedQuestions.map((q) => {
            const originalIndex = questions.findIndex((item) => item.id === q.id);
            const selected = selectedAnswers[q.id];
            const isCorrect = selected === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="font-sans text-[15px] font-semibold text-[#17152D] leading-relaxed">
                    {originalIndex + 1}. {q.question}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      isCorrect ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" />
                        <span>Incorrect</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.options.map((opt, optIdx) => {
                    const isAnswer = optIdx === q.correctIndex;
                    const isPicked = optIdx === selected;
                    let style = 'border-[#ECEEF5] bg-[#FAFBFD] text-[#545670]';
                    if (isAnswer) {
                      style = 'border-[#86EFAC] bg-[#F0FDF4] text-[#14532D] font-semibold';
                    } else if (isPicked && !isAnswer) {
                      style = 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] font-medium';
                    }
                    return (
                      <div key={optIdx} className={`rounded-xl border px-3.5 py-2.5 ${style}`}>
                        {String.fromCharCode(65 + optIdx)}. {opt}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3.5 rounded-xl bg-[#F8F9FC] px-4 py-3 text-xs text-[#353750] leading-relaxed">
                  <strong className="text-[#17152D]">Explanation: </strong>
                  {q.explanation}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
