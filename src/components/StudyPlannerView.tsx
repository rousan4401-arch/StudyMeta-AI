import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import { SUBJECTS, WEEK_DAYS } from '../types/study';
import type { StudyTask, UpcomingExam, WeekDay } from '../types/study';
import { groupTasksByDay } from '../utils/studyLogic';

interface StudyPlannerViewProps {
  tasks: StudyTask[];
  upcomingExams: UpcomingExam[];
  onAddTask: (task: Omit<StudyTask, 'id' | 'completed'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateExamProgress: (examId: string, progress: number) => void;
  onLogStudyMinutes: (minutes: number) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

const TIMER_MODES = [
  { id: 'focus', label: 'Focus 25m', seconds: 25 * 60 },
  { id: 'short', label: 'Short Break 5m', seconds: 5 * 60 },
  { id: 'long', label: 'Deep Sprint 45m', seconds: 45 * 60 },
] as const;

const DAY_DATES: Record<WeekDay, string> = {
  Mon: '14',
  Tue: '15',
  Wed: '16',
  Thu: '17',
  Fri: '18',
  Sat: '19',
  Sun: '20',
};

export const StudyPlannerView: React.FC<StudyPlannerViewProps> = ({
  tasks,
  upcomingExams,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onUpdateExamProgress,
  onLogStudyMinutes,
  onNotify,
}) => {
  // Interactive weekly calendar filter
  const [selectedDay, setSelectedDay] = useState<'All' | WeekDay>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'completed'>('all');

  // Task composer state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<string>('Physics');
  const [dayOfWeek, setDayOfWeek] = useState<WeekDay>('Tue');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Pomodoro timer state
  const [timerMode, setTimerMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionLoggedMsg, setSessionLoggedMsg] = useState<string | null>(null);

  const groupedByDay = useMemo(() => groupTasksByDay(tasks), [tasks]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (timerMode !== 'short') {
            const mins = timerMode === 'long' ? 45 : 25;
            onLogStudyMinutes(mins);
            setSessionLoggedMsg(`Logged +${mins} minutes to today’s study goal.`);
            onNotify?.('Focus session completed', `Logged +${mins} study minutes.`, 'success');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, timerMode, onLogStudyMinutes, onNotify]);

  const switchTimerMode = (modeId: 'focus' | 'short' | 'long') => {
    const mode = TIMER_MODES.find((m) => m.id === modeId) || TIMER_MODES[0];
    setTimerMode(modeId);
    setSecondsLeft(mode.seconds);
    setIsRunning(false);
    setSessionLoggedMsg(null);
  };

  const handleSelectCalendarDay = (day: 'All' | WeekDay) => {
    setSelectedDay(day);
    if (day !== 'All') {
      setDayOfWeek(day);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setTaskError('Please enter a study task title.');
      return;
    }
    const dueLabel =
      dayOfWeek === 'Tue' ? 'Today' : dayOfWeek === 'Wed' ? 'Tomorrow' : `${dayOfWeek}, Dec ${DAY_DATES[dayOfWeek]}`;

    onAddTask({
      title: title.trim(),
      subject,
      dueDate: dueLabel,
      dayOfWeek,
      durationMinutes: Math.max(5, Math.min(240, durationMinutes)),
      priority,
    });
    setTitle('');
    setTaskError(null);
    onNotify?.('Session scheduled', `Added to ${dayOfWeek} (${subject}).`, 'success');
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedDay !== 'All' && (t.dayOfWeek || 'Tue') !== selectedDay) return false;
      if (subjectFilter !== 'All' && t.subject !== subjectFilter) return false;
      if (filterStatus === 'pending') return !t.completed;
      if (filterStatus === 'completed') return t.completed;
      return true;
    });
  }, [tasks, selectedDay, subjectFilter, filterStatus]);

  const completedInView = filteredTasks.filter((t) => t.completed).length;
  const totalMinutesInView = filteredTasks.reduce((sum, t) => sum + t.durationMinutes, 0);

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
          Study Planner
        </h1>
        <p className="text-sm text-[#545670] mt-0.5">
          Plan your weekly schedule by subject, track daily tasks, run focus timers, and prepare for upcoming exams.
        </p>
      </div>

      {/* Interactive Weekly Calendar Strip */}
      <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#8064E8]" />
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Weekly Study Calendar
            </h2>
            <span className="text-xs text-[#6A6C85]">· Dec 14 – 20</span>
          </div>

          <button
            type="button"
            onClick={() => handleSelectCalendarDay('All')}
            className={`self-start sm:self-auto rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedDay === 'All'
                ? 'bg-[#17152D] text-white'
                : 'bg-[#F3F4FA] text-[#545670] hover:text-[#17152D]'
            }`}
          >
            All Week ({tasks.length})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {WEEK_DAYS.map((day) => {
            const dayTasks = groupedByDay[day];
            const doneCount = dayTasks.filter((t) => t.completed).length;
            const totalMin = dayTasks.reduce((acc, t) => acc + t.durationMinutes, 0);
            const isSelected = selectedDay === day;
            const isToday = day === 'Tue';

            return (
              <button
                key={day}
                type="button"
                onClick={() => handleSelectCalendarDay(day)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-[#8064E8] bg-[#EAE5FF]/45 shadow-xs'
                    : 'border-[#ECEEF5] bg-[#FAFBFD] hover:border-[#C7BDF7] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-[#8064E8]' : 'text-[#545670]'
                    }`}
                  >
                    {day}
                  </span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      isToday
                        ? 'text-[#8064E8]'
                        : 'text-[#17152D]'
                    }`}
                  >
                    {DAY_DATES[day]}
                  </span>
                </div>

                <div className="mt-2 font-mono text-xs font-semibold text-[#17152D] tabular-nums">
                  {dayTasks.length === 0 ? 'Open' : `${dayTasks.length} ${dayTasks.length === 1 ? 'task' : 'tasks'}`}
                </div>

                <div className="mt-1 flex items-center justify-between text-[11px] text-[#6A6C85] tabular-nums">
                  <span>{totalMin > 0 ? `${totalMin}m` : '—'}</span>
                  {dayTasks.length > 0 && (
                    <span className={doneCount === dayTasks.length ? 'text-[#16A34A] font-semibold' : ''}>
                      {doneCount}/{dayTasks.length}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Task Composer & Filtered Checklist */}
        <div className="xl:col-span-7 space-y-5">
          {/* Add New Study Session */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Schedule Study Session
            </h2>
            <form onSubmit={handleAddTask} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="planner-task-title" className="block text-xs font-medium text-[#545670] mb-1">
                  Task or Chapter Goal
                </label>
                <input
                  id="planner-task-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (taskError) setTaskError(null);
                  }}
                  placeholder="e.g., Complete Chapter 7 Electromagnetism problem set"
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="planner-subject" className="block text-xs font-medium text-[#545670] mb-1">
                    Subject
                  </label>
                  <select
                    id="planner-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2 text-xs text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="planner-day" className="block text-xs font-medium text-[#545670] mb-1">
                    Day of Week
                  </label>
                  <select
                    id="planner-day"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as WeekDay)}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2 text-xs text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  >
                    {WEEK_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d} (Dec {DAY_DATES[d]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="planner-duration" className="block text-xs font-medium text-[#545670] mb-1">
                    Minutes
                  </label>
                  <input
                    id="planner-duration"
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2 text-xs font-mono text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="planner-priority" className="block text-xs font-medium text-[#545670] mb-1">
                    Priority
                  </label>
                  <select
                    id="planner-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as 'High' | 'Medium' | 'Low')}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2 text-xs text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              {taskError && (
                <p role="alert" className="text-xs text-[#DC2626]">
                  {taskError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#262348] transition-colors"
                >
                  <Plus className="h-4 w-4 text-[#EAE5FF]" />
                  <span>Add Study Task</span>
                </button>
              </div>
            </form>
          </section>

          {/* Daily Task Checklist */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#17152D]">
                  {selectedDay === 'All' ? 'All Weekly Tasks' : `${selectedDay} Schedule`} ({filteredTasks.length})
                </h2>
                <p className="text-xs text-[#6A6C85] mt-0.5 tabular-nums">
                  {completedInView}/{filteredTasks.length} completed · {totalMinutesInView} min planned
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter tasks by subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-2.5 py-1.5 text-xs font-medium text-[#17152D] focus:border-[#8064E8] focus:outline-none"
                >
                  <option value="All">All Subjects</option>
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1 rounded-xl bg-[#F3F4FA] p-1">
                  {(['all', 'pending', 'completed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFilterStatus(status)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                        filterStatus === status
                          ? 'bg-white text-[#17152D] shadow-xs'
                          : 'text-[#6A6C85] hover:text-[#17152D]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#6A6C85]">
                No tasks scheduled for this filter. Add a study block above.
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F1F7]">
                {filteredTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'completed'}`}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-[#B4B7CE] hover:text-[#8064E8] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            task.completed
                              ? 'line-through text-[#8C8FA8]'
                              : 'text-[#17152D]'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6A6C85]">
                          <span className="font-medium text-[#8064E8]">{task.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.dayOfWeek || 'Tue'} ({task.dueDate})</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{task.durationMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              task.priority === 'High'
                                ? 'text-[#D97706] font-medium'
                                : 'text-[#6A6C85]'
                            }
                          >
                            {task.priority} priority
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-2 text-[#8C8FA8] hover:text-[#DC2626] shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Pomodoro Focus Timer + Exam Countdown Widgets */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] text-center">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#8064E8]">
              <Timer className="h-4 w-4" />
              <span>Pomodoro Focus Timer</span>
            </div>

            <div className="mt-4 inline-flex items-center gap-1 rounded-xl bg-[#F3F4FA] p-1">
              {TIMER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchTimerMode(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    timerMode === m.id
                      ? 'bg-white text-[#17152D] shadow-xs'
                      : 'text-[#6A6C85] hover:text-[#17152D]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="mt-6 font-mono text-5xl font-bold tracking-tight text-[#17152D] tabular-nums">
              {minsDisplay}:{secsDisplay}
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsRunning((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#8064E8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#6D50D8] transition-colors"
              >
                {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isRunning ? 'Pause' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchTimerMode(timerMode)}
                aria-label="Reset focus timer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogStudyMinutes(25);
                setSessionLoggedMsg('Logged +25 minutes to today’s study goal.');
                onNotify?.('Study sprint logged', '+25 minutes added to daily goal.', 'success');
              }}
              className="mt-4 text-xs font-medium text-[#8064E8] hover:text-[#6D50D8]"
            >
              + Log completed 25m sprint now
            </button>

            {sessionLoggedMsg && (
              <p className="mt-2 text-xs text-[#16A34A] font-medium">{sessionLoggedMsg}</p>
            )}
          </section>

          {/* Exam Countdown & Syllabus Readiness Widgets */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Exam Countdown & Readiness
            </h2>
            <p className="text-xs text-[#6A6C85] mt-0.5">
              Update syllabus completion as you finish chapters
            </p>

            <div className="mt-4 space-y-4">
              {upcomingExams.map((exam) => (
                <div
                  key={exam.id}
                  className="rounded-xl border border-[#ECEEF5] bg-[#FAFBFD] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#17152D] truncate">
                        {exam.title}
                      </div>
                      <div className="text-[11px] text-[#6A6C85]">
                        {exam.subject} · {exam.date}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-[#8064E8] tabular-nums">
                        {exam.daysLeft}d
                      </div>
                      <div className="text-[10px] text-[#6A6C85]">left</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={exam.syllabusProgress}
                      aria-label={`${exam.title} syllabus progress`}
                      onChange={(e) => onUpdateExamProgress(exam.id, Number(e.target.value))}
                      className="flex-1 accent-[#8064E8] cursor-pointer"
                    />
                    <span className="font-mono text-xs font-semibold text-[#17152D] tabular-nums w-9 text-right">
                      {exam.syllabusProgress}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
