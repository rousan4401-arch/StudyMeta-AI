import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  HelpCircle,
  Layers,
  MessageSquareText,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type { NavSection, StudyWorkspaceState } from '../types/study';
import {
  calculateDailyGoalProgress,
  calculateFlashcardMastery,
  computeDashboardMetrics,
  formatMinutesToHours,
} from '../utils/studyLogic';

interface DashboardViewProps {
  state: StudyWorkspaceState;
  onNavigate: (section: NavSection) => void;
  onLogStudyMinutes: (minutes: number) => void;
  onLaunchTutorTopic: (subject: string, topic: string) => void;
  onLaunchQuizTopic: (subject: string, topic: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onLogStudyMinutes,
  onLaunchTutorTopic,
  onLaunchQuizTopic,
}) => {
  const [chartMode, setChartMode] = useState<'hours' | 'scores'>('hours');

  const metrics = useMemo(
    () => computeDashboardMetrics(state.weeklyStudy, state.quizHistory, state.tasks),
    [state.weeklyStudy, state.quizHistory, state.tasks]
  );

  const dailyGoal = useMemo(
    () =>
      calculateDailyGoalProgress(
        state.profile.dailyCompletedMinutes,
        state.profile.dailyGoalMinutes
      ),
    [state.profile.dailyCompletedMinutes, state.profile.dailyGoalMinutes]
  );

  // SVG Circular Progress Ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (dailyGoal.percentage / 100) * ringCircumference;

  const latestThread = state.tutorThreads[0];
  const latestDoc = state.documents[0];
  const primaryDeck = state.flashcardDecks[0];
  const primaryDeckStats = useMemo(
    () => calculateFlashcardMastery(primaryDeck?.cards || []),
    [primaryDeck]
  );

  const kpis = [
    {
      label: 'Study Streak',
      value: `${state.profile.streakDays} days`,
      meta: 'Personal best: 19 days',
      icon: Flame,
      accent: 'text-[#8064E8] bg-[#EAE5FF]/70',
    },
    {
      label: 'Total Learning Hours',
      value: `${metrics.totalStudyHours} hrs`,
      meta: '+20.0 hrs logged this week',
      icon: Clock,
      accent: 'text-[#17152D] bg-[#EEF0F6]',
    },
    {
      label: 'Completed Quizzes',
      value: `${metrics.completedQuizzes}`,
      meta: `${state.notes.length} notes · ${state.documents.length} PDFs`,
      icon: CheckCircle2,
      accent: 'text-[#16A34A] bg-[#ECFDF3]',
    },
    {
      label: 'Overall Performance',
      value: `${metrics.overallPerformance}%`,
      meta: '+4% accuracy vs last week',
      icon: TrendingUp,
      accent: 'text-[#17152D] bg-[#EEF0F6]',
    },
  ];

  const quickActions: Array<{
    title: string;
    subtitle: string;
    section: NavSection;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      title: 'Ask AI Tutor',
      subtitle: 'Concepts in EN, HI, Hinglish, BN',
      section: 'tutor',
      icon: MessageSquareText,
    },
    {
      title: 'Chat with PDF',
      subtitle: 'Upload & query lecture notes',
      section: 'pdf',
      icon: FileText,
    },
    {
      title: 'Smart Notes',
      subtitle: 'Summarize & highlight chapters',
      section: 'notes',
      icon: BookOpen,
    },
    {
      title: 'Quiz Generator',
      subtitle: 'Timed MCQ exam practice',
      section: 'quiz',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero Grid: Personalized Welcome + Dynamic Daily Study Progress Ring */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Welcome Panel */}
        <div className="xl:col-span-8 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#6A6C85]">
                {state.profile.academicLevel} · {state.profile.major}
              </p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#17152D]">
                Welcome back, {state.profile.name}!
              </h1>
              <p className="mt-1.5 text-sm text-[#545670] max-w-xl leading-relaxed">
                {state.upcomingExams.length} upcoming exams tracked · {metrics.pendingTasksCount}{' '}
                study sessions remaining this week · Next exam in{' '}
                <span className="font-semibold text-[#17152D] tabular-nums">
                  {state.upcomingExams[0]?.daysLeft ?? 0} days
                </span>
                .
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onLogStudyMinutes(15)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-3.5 py-2 text-xs font-semibold text-[#17152D] hover:bg-[#F3F4FA] transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-[#8064E8]" />
                <span>Log 15m Study</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tutor')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262348] transition-colors whitespace-nowrap"
              >
                <MessageSquareText className="h-3.5 w-3.5 text-[#C4B5FA]" />
                <span>Open AI Tutor</span>
              </button>
            </div>
          </div>

          {/* Quick Action Cards inside Welcome Column */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#F0F1F7]">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.title}
                  type="button"
                  onClick={() => onNavigate(action.section)}
                  className="group rounded-xl border border-[#ECEEF6] bg-[#FAFBFD] p-3.5 text-left hover:border-[#C4B5FA] hover:bg-white hover:-translate-y-0.5 hover:shadow-[0_4px_14px_rgba(23,21,45,0.06)] transition-all duration-150"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-4 w-4 text-[#17152D] group-hover:text-[#8064E8] transition-colors" />
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#9A9DB5] group-hover:text-[#8064E8] transition-colors" />
                  </div>
                  <div className="mt-2.5 text-xs font-semibold text-[#17152D]">
                    {action.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#6A6C85] leading-snug">
                    {action.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Daily Study Progress Ring Card */}
        <section
          aria-label="Daily study goal"
          className="xl:col-span-4 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#17152D]">
                Daily Study Progress
              </h2>
              <p className="text-xs text-[#6A6C85] mt-0.5">
                Target: {formatMinutesToHours(dailyGoal.goalMinutes)} today
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#8064E8] hover:text-[#6D50D8] whitespace-nowrap"
            >
              Focus Timer
            </button>
          </div>

          <div className="my-4 flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <svg
                className="h-28 w-28 -rotate-90"
                viewBox="0 0 112 112"
                role="img"
                aria-label={`Daily study progress ${dailyGoal.percentage} percent`}
              >
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="#EEF0F7"
                  strokeWidth="9"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke={dailyGoal.isComplete ? '#16A34A' : '#8064E8'}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold text-[#17152D] tabular-nums">
                  {dailyGoal.percentage}%
                </span>
                <span className="text-[10px] font-medium text-[#6A6C85]">of goal</span>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="font-mono text-sm font-semibold text-[#17152D] tabular-nums">
                {formatMinutesToHours(dailyGoal.completedMinutes)} /{' '}
                {formatMinutesToHours(dailyGoal.goalMinutes)}
              </div>
              <p className="text-xs text-[#545670] leading-relaxed">
                {dailyGoal.isComplete
                  ? 'Daily goal achieved! Keep momentum going with a quick review.'
                  : `${dailyGoal.remainingMinutes} min remaining to protect your ${state.profile.streakDays}-day streak.`}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#F0F1F7] text-xs">
            <span className="text-[#6A6C85]">Flashcard goal</span>
            <span className="font-mono font-semibold text-[#17152D] tabular-nums">
              {state.profile.dailyFlashcardsReviewed}/{state.profile.dailyFlashcardGoal} cards
            </span>
          </div>
        </section>
      </section>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Study performance metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(23,21,45,0.03)] hover:border-[#D2D6E8] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(23,21,45,0.05)] transition-all duration-150"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6A6C85]">{kpi.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-[#17152D] tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-1 text-xs text-[#6A6C85]">{kpi.meta}</div>
            </div>
          );
        })}
      </section>

      {/* Continue Learning Strip */}
      <section aria-label="Continue learning">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Continue Learning
          </h2>
          <span className="text-xs text-[#6A6C85]">Pick up right where you left off</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {latestThread && (
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="group rounded-2xl border border-[#E6E8F0] bg-white p-4 text-left hover:border-[#C4B5FA] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(23,21,45,0.05)] transition-all duration-150"
            >
              <div className="flex items-center justify-between text-xs text-[#6A6C85]">
                <span>AI Tutor · {latestThread.subject}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#9A9DB5] group-hover:text-[#8064E8] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-2 font-display text-sm font-semibold text-[#17152D] truncate">
                {latestThread.title}
              </div>
              <div className="mt-1 text-xs text-[#6A6C85]">
                {latestThread.language} · {latestThread.messages.length} messages · {latestThread.updatedAt}
              </div>
            </button>
          )}

          {latestDoc && (
            <button
              type="button"
              onClick={() => onNavigate('pdf')}
              className="group rounded-2xl border border-[#E6E8F0] bg-white p-4 text-left hover:border-[#C4B5FA] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(23,21,45,0.05)] transition-all duration-150"
            >
              <div className="flex items-center justify-between text-xs text-[#6A6C85]">
                <span>PDF Reader · {latestDoc.subject}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#9A9DB5] group-hover:text-[#8064E8] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-2 font-display text-sm font-semibold text-[#17152D] truncate">
                {latestDoc.name}
              </div>
              <div className="mt-1 text-xs text-[#6A6C85]">
                {latestDoc.pageCount} pages · {latestDoc.fileSize} · Indexed
              </div>
            </button>
          )}

          {primaryDeck && (
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="group rounded-2xl border border-[#E6E8F0] bg-white p-4 text-left hover:border-[#C4B5FA] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(23,21,45,0.05)] transition-all duration-150"
            >
              <div className="flex items-center justify-between text-xs text-[#6A6C85]">
                <span>Flashcards · {primaryDeck.subject}</span>
                <span className="font-mono font-semibold text-[#8064E8] tabular-nums">
                  {primaryDeckStats.masteryPercent}%
                </span>
              </div>
              <div className="mt-2 font-display text-sm font-semibold text-[#17152D] truncate">
                {primaryDeck.title}
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[#EEF0F7] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#8064E8]"
                  style={{ width: `${primaryDeckStats.masteryPercent}%` }}
                />
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Main Analytics + Upcoming Exam Countdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Weekly Study Activity Chart */}
        <section className="xl:col-span-8 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17152D]">
                Weekly Study Activity
              </h2>
              <p className="text-xs text-[#6A6C85] mt-0.5">
                {chartMode === 'hours'
                  ? 'Daily focused study hours across the last 7 days'
                  : 'Average quiz accuracy trend (%) over the last 7 days'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-[#F3F4FA] p-1 self-start">
              <button
                type="button"
                onClick={() => setChartMode('hours')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === 'hours'
                    ? 'bg-white text-[#17152D] shadow-xs'
                    : 'text-[#6A6C85] hover:text-[#17152D]'
                }`}
              >
                Study Hours
              </button>
              <button
                type="button"
                onClick={() => setChartMode('scores')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === 'scores'
                    ? 'bg-white text-[#17152D] shadow-xs'
                    : 'text-[#6A6C85] hover:text-[#17152D]'
                }`}
              >
                Quiz Scores
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'hours' ? (
                <BarChart data={state.weeklyStudy} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F7" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6A6C85', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6A6C85', fontSize: 12 }}
                    unit="h"
                  />
                  <Tooltip
                    cursor={{ fill: '#F8F9FC' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E6E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#17152D',
                    }}
                  />
                  <Bar
                    dataKey="hours"
                    name="Study Hours"
                    fill="#8064E8"
                    radius={[7, 7, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              ) : (
                <AreaChart data={state.weeklyStudy} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F7" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6A6C85', fontSize: 12 }}
                  />
                  <YAxis
                    domain={[60, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6A6C85', fontSize: 12 }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E6E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#17152D',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="quizScore"
                    name="Avg Score"
                    stroke="#17152D"
                    strokeWidth={2.2}
                    fill="#EAE5FF"
                    fillOpacity={0.75}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>

        {/* Upcoming Exam Countdown */}
        <section className="xl:col-span-4 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17152D]">
                Upcoming Exam Countdown
              </h2>
              <p className="text-xs text-[#6A6C85] mt-0.5">Syllabus readiness & days left</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#8064E8] hover:text-[#6D50D8]"
            >
              Planner
            </button>
          </div>

          <div className="divide-y divide-[#F0F1F7] flex-1">
            {state.upcomingExams.map((exam) => (
              <div key={exam.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#17152D] truncate">
                      {exam.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6A6C85]">
                      <span>{exam.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{exam.date}</span>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      exam.daysLeft <= 7 ? 'text-[#D97706]' : 'text-[#545670]'
                    }`}
                  >
                    {exam.daysLeft}d left
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 rounded-full bg-[#EEF0F7] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#17152D]"
                      style={{ width: `${exam.syllabusProgress}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[#6A6C85] tabular-nums w-8 text-right">
                    {exam.syllabusProgress}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onLaunchQuizTopic(exam.subject, exam.title)}
                    className="text-xs font-semibold text-[#8064E8] hover:text-[#6D50D8] whitespace-nowrap"
                  >
                    Practice
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Grid: Recommended Topics + Recently Uploaded Documents & Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recommended Learning Topics */}
        <section className="xl:col-span-7 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17152D]">
                Recommended Learning Topics
              </h2>
              <p className="text-xs text-[#6A6C85] mt-0.5">
                Prioritized from exam dates and your recent practice scores
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#F0F1F7]">
            {state.recommendedTopics.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#17152D]">{rec.topic}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6A6C85]">
                    <span className="font-medium text-[#17152D]">{rec.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.reason}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{rec.estimatedMinutes} min</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{rec.masteryPercent}% mastery</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLaunchTutorTopic(rec.subject, rec.topic)}
                    className="rounded-lg border border-[#DCE0EE] bg-white px-3 py-1.5 text-xs font-medium text-[#17152D] hover:bg-[#F3F4FA] transition-colors whitespace-nowrap"
                  >
                    Ask Tutor
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchQuizTopic(rec.subject, rec.topic)}
                    className="rounded-lg bg-[#EAE5FF] px-3 py-1.5 text-xs font-semibold text-[#17152D] hover:bg-[#DDD5FF] transition-colors whitespace-nowrap"
                  >
                    Quiz Me
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right Stack: Recently Uploaded Documents + Recent Learning Activity */}
        <div className="xl:col-span-5 space-y-6">
          {/* Recently Uploaded Documents */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="font-display text-base font-semibold text-[#17152D]">
                  Recently Uploaded Documents
                </h2>
                <p className="text-xs text-[#6A6C85] mt-0.5">Ready for page-cited PDF Q&A</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pdf')}
                className="text-xs font-semibold text-[#8064E8] hover:text-[#6D50D8]"
              >
                Open PDF Chat
              </button>
            </div>

            {state.documents.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6A6C85]">
                No documents yet. Upload a PDF to ask AI questions.
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F1F7]">
                {state.documents.slice(0, 3).map((doc) => (
                  <li key={doc.id} className="py-3 first:pt-1 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('pdf')}
                      className="flex w-full items-center justify-between gap-3 text-left group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F4FA] text-[#17152D] group-hover:bg-[#EAE5FF] group-hover:text-[#8064E8] transition-colors shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#17152D] truncate">
                            {doc.name}
                          </div>
                          <div className="text-xs text-[#6A6C85]">
                            {doc.subject} · {doc.pageCount} pages · {doc.fileSize}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#9A9DB5] group-hover:text-[#8064E8] shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Learning Activity */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(23,21,45,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="font-display text-base font-semibold text-[#17152D]">
                Recent Activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-semibold text-[#8064E8] hover:text-[#6D50D8]"
              >
                Analytics
              </button>
            </div>

            <ul className="divide-y divide-[#F0F1F7]">
              {state.recentActivity.slice(0, 4).map((item) => {
                const Icon =
                  item.type === 'quiz'
                    ? HelpCircle
                    : item.type === 'note'
                    ? BookOpen
                    : item.type === 'flashcard'
                    ? Layers
                    : item.type === 'planner'
                    ? Calendar
                    : MessageSquareText;

                return (
                  <li key={item.id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-0">
                    <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3F4FA] text-[#545670] shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#17152D] leading-snug">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#6A6C85]">
                        {item.subject} · {item.meta} · {item.timestamp}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
