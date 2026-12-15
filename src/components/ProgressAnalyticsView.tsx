import React, { useMemo } from 'react';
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
import type { StudyWorkspaceState } from '../types/study';
import { computeDashboardMetrics } from '../utils/studyLogic';

interface ProgressAnalyticsViewProps {
  state: StudyWorkspaceState;
}

const CONSISTENCY_GRID = [
  2, 3, 1, 2, 3, 4, 2,
  1, 2, 3, 2, 4, 3, 2,
  2, 0, 2, 3, 3, 4, 3,
  2, 3, 2, 4, 3, 4, 3,
];

export const ProgressAnalyticsView: React.FC<ProgressAnalyticsViewProps> = ({ state }) => {
  const metrics = useMemo(
    () => computeDashboardMetrics(state.weeklyStudy, state.quizHistory, state.tasks),
    [state.weeklyStudy, state.quizHistory, state.tasks]
  );

  const subjectMasteryData = useMemo(() => {
    const map = new Map<string, { totalPct: number; count: number; notes: number }>();

    for (const q of state.quizHistory) {
      const cur = map.get(q.subject) || { totalPct: 0, count: 0, notes: 0 };
      cur.totalPct += q.percentage;
      cur.count += 1;
      map.set(q.subject, cur);
    }

    for (const n of state.notes) {
      const cur = map.get(n.subject) || { totalPct: 0, count: 0, notes: 0 };
      cur.notes += 1;
      map.set(n.subject, cur);
    }

    return Array.from(map.entries()).map(([subject, data]) => ({
      subject,
      mastery: data.count > 0 ? Math.round(data.totalPct / data.count) : 72,
      notes: data.notes,
    }));
  }, [state.quizHistory, state.notes]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
          Progress Analytics
        </h1>
        <p className="text-sm text-[#545670] mt-0.5">
          Track study hours, quiz accuracy trends, subject mastery, and long-term learning consistency.
        </p>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E8EAF2] bg-white p-5">
          <div className="text-xs text-[#6A6C85]">Total Study Hours</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#17152D] tabular-nums">
            {metrics.totalStudyHours} hrs
          </div>
          <div className="mt-1 text-xs text-[#16A34A]">On track for monthly goal</div>
        </div>
        <div className="rounded-2xl border border-[#E8EAF2] bg-white p-5">
          <div className="text-xs text-[#6A6C85]">Average Quiz Accuracy</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#8064E8] tabular-nums">
            {metrics.overallPerformance}%
          </div>
          <div className="mt-1 text-xs text-[#6A6C85]">Across {metrics.completedQuizzes} quizzes</div>
        </div>
        <div className="rounded-2xl border border-[#E8EAF2] bg-white p-5">
          <div className="text-xs text-[#6A6C85]">Study Streak</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#17152D] tabular-nums">
            {state.profile.streakDays} days
          </div>
          <div className="mt-1 text-xs text-[#6A6C85]">96% consistency in 28 days</div>
        </div>
        <div className="rounded-2xl border border-[#E8EAF2] bg-white p-5">
          <div className="text-xs text-[#6A6C85]">Knowledge Assets</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#17152D] tabular-nums">
            {state.notes.length + state.flashcardDecks.reduce((acc, d) => acc + d.cards.length, 0)}
          </div>
          <div className="mt-1 text-xs text-[#6A6C85]">
            {state.notes.length} notes · {state.flashcardDecks.length} decks
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Weekly Hours vs Goal */}
        <section className="rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)]">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Weekly Study Hours vs Target
          </h2>
          <p className="text-xs text-[#6A6C85] mt-0.5 mb-5">
            Actual daily focus hours compared with daily goal
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={state.weeklyStudy} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F7" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#6A6C85', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6A6C85', fontSize: 12 }} unit="h" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E8EAF2',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="hours" name="Completed Hours" fill="#8064E8" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="goal" name="Daily Goal" fill="#EAE5FF" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Quiz Performance Trend */}
        <section className="rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)]">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Quiz Performance Trend
          </h2>
          <p className="text-xs text-[#6A6C85] mt-0.5 mb-5">
            Rolling accuracy percentage across recent assessments
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.weeklyStudy} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F7" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#6A6C85', fontSize: 12 }} />
                <YAxis domain={[60, 100]} axisLine={false} tickLine={false} tick={{ fill: '#6A6C85', fontSize: 12 }} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E8EAF2',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="quizScore"
                  name="Quiz Accuracy"
                  stroke="#17152D"
                  strokeWidth={2.2}
                  fill="#EAE5FF"
                  fillOpacity={0.85}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Subject Mastery + 28-Day Consistency Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)]">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Subject Mastery Breakdown
          </h2>
          <p className="text-xs text-[#6A6C85] mt-0.5 mb-5">
            Average quiz performance by subject
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={subjectMasteryData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EEF0F7" />
                <XAxis type="number" domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fill: '#6A6C85', fontSize: 12 }} />
                <YAxis type="category" dataKey="subject" width={115} axisLine={false} tickLine={false} tick={{ fill: '#17152D', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E8EAF2',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="mastery" name="Mastery %" fill="#8064E8" radius={[0, 8, 8, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)] flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              28-Day Study Consistency
            </h2>
            <p className="text-xs text-[#6A6C85] mt-0.5">
              Daily focus intensity over the past 4 weeks
            </p>

            <div className="mt-5 grid grid-cols-7 gap-2" aria-label="28-day study consistency grid">
              {CONSISTENCY_GRID.map((level, idx) => {
                const bg =
                  level === 0
                    ? 'bg-[#F0F1F8]'
                    : level === 1
                    ? 'bg-[#EAE5FF]'
                    : level === 2
                    ? 'bg-[#C4B5FA]'
                    : level === 3
                    ? 'bg-[#8064E8]'
                    : 'bg-[#17152D]';
                return (
                  <div
                    key={idx}
                    title={`Day ${idx + 1}: ${level > 0 ? `${level}h focused` : 'Rest day'}`}
                    className={`h-8 rounded-lg ${bg} transition-transform hover:scale-105`}
                  />
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between text-[11px] text-[#6A6C85]">
            <span>Less</span>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#F0F1F8]" />
              <span className="h-3 w-3 rounded-xs bg-[#EAE5FF]" />
              <span className="h-3 w-3 rounded-xs bg-[#C4B5FA]" />
              <span className="h-3 w-3 rounded-xs bg-[#8064E8]" />
              <span className="h-3 w-3 rounded-xs bg-[#17152D]" />
            </div>
            <span>More</span>
          </div>
        </section>
      </div>

      {/* Quiz History Table */}
      <section className="rounded-2xl border border-[#E8EAF2] bg-white shadow-[0_1px_3px_rgba(23,21,45,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F0F1F7]">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Assessment History
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F0F1F7] bg-[#FAFBFD] text-xs font-semibold text-[#6A6C85]">
                <th className="px-6 py-3">Assessment</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Difficulty</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3 text-right">Accuracy</th>
                <th className="px-6 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F7] text-sm">
              {state.quizHistory.map((item) => (
                <tr key={item.id} className="hover:bg-[#FAFBFD] transition-colors">
                  <td className="px-6 py-3.5 font-medium text-[#17152D]">{item.title}</td>
                  <td className="px-4 py-3.5 text-[#545670]">{item.subject}</td>
                  <td className="px-4 py-3.5 text-[#545670]">{item.difficulty}</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#202033]">
                    {item.score}/{item.total}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#8064E8]">
                    {item.percentage}%
                  </td>
                  <td className="px-6 py-3.5 text-right text-xs text-[#6A6C85] tabular-nums">
                    {item.date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
