import React, { useState } from 'react';
import { Check, Download, RotateCcw } from 'lucide-react';
import type {
  ExplanationDepth,
  StudentProfile,
  StudyWorkspaceState,
  TutorLanguage,
} from '../types/study';

interface SettingsViewProps {
  profile: StudentProfile;
  fullState: StudyWorkspaceState;
  onUpdateProfile: (updates: Partial<StudentProfile>) => void;
  onResetDemoData: () => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  fullState,
  onUpdateProfile,
  onResetDemoData,
  onNotify,
}) => {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [academicLevel, setAcademicLevel] = useState(profile.academicLevel);
  const [major, setMajor] = useState(profile.major);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes);
  const [dailyFlashcardGoal, setDailyFlashcardGoal] = useState(
    profile.dailyFlashcardGoal || 20
  );
  const [preferredLanguage, setPreferredLanguage] = useState<TutorLanguage>(
    profile.preferredLanguage
  );
  const [explanationDepth, setExplanationDepth] = useState<ExplanationDepth>(
    profile.explanationDepth
  );
  const [examReminders, setExamReminders] = useState(profile.examReminders);
  const [dailyDigest, setDailyDigest] = useState(profile.dailyDigest);
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: name.trim() || 'Student',
      email: email.trim() || profile.email,
      academicLevel: academicLevel.trim() || profile.academicLevel,
      major: major.trim() || profile.major,
      dailyGoalMinutes: Math.max(15, Math.min(480, dailyGoalMinutes)),
      dailyFlashcardGoal: Math.max(5, Math.min(80, dailyFlashcardGoal)),
      preferredLanguage,
      explanationDepth,
      examReminders,
      dailyDigest,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
    onNotify?.('Preferences saved', 'Your study targets and defaults were updated.', 'success');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'studymate-ai-workspace.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
          Settings
        </h1>
        <p className="text-sm text-[#545670] mt-0.5">
          Personalize your student profile, daily study targets, and AI Tutor language defaults.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)] space-y-4">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Student Profile
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-name" className="block text-xs font-medium text-[#545670] mb-1">
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-email" className="block text-xs font-medium text-[#545670] mb-1">
                Academic Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-level" className="block text-xs font-medium text-[#545670] mb-1">
                Grade / College Level
              </label>
              <input
                id="settings-level"
                type="text"
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-major" className="block text-xs font-medium text-[#545670] mb-1">
                Focus Stream / Major
              </label>
              <input
                id="settings-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="settings-goal" className="font-medium text-[#545670]">
                  Daily Study Goal
                </label>
                <span className="font-mono font-semibold text-[#8064E8] tabular-nums">
                  {dailyGoalMinutes} min ({(dailyGoalMinutes / 60).toFixed(1)}h)
                </span>
              </div>
              <input
                id="settings-goal"
                type="range"
                min={30}
                max={360}
                step={15}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="w-full accent-[#8064E8]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="settings-fc-goal" className="font-medium text-[#545670]">
                  Daily Flashcard Goal
                </label>
                <span className="font-mono font-semibold text-[#8064E8] tabular-nums">
                  {dailyFlashcardGoal} cards / day
                </span>
              </div>
              <input
                id="settings-fc-goal"
                type="range"
                min={5}
                max={60}
                step={5}
                value={dailyFlashcardGoal}
                onChange={(e) => setDailyFlashcardGoal(Number(e.target.value))}
                className="w-full accent-[#8064E8]"
              />
            </div>
          </div>
        </section>

        {/* AI & Learning Preferences */}
        <section className="rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)] space-y-4">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            AI Tutor & Notification Preferences
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-lang" className="block text-xs font-medium text-[#545670] mb-1">
                Default AI Tutor Language
              </label>
              <select
                id="settings-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as TutorLanguage)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              >
                <option value="English">Simple English</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
                <option value="Hinglish">Hinglish (Hindi + English)</option>
                <option value="Bengali">Bengali (বাংলা)</option>
              </select>
            </div>

            <div>
              <label htmlFor="settings-depth" className="block text-xs font-medium text-[#545670] mb-1">
                Default Explanation Depth
              </label>
              <select
                id="settings-depth"
                value={explanationDepth}
                onChange={(e) => setExplanationDepth(e.target.value as ExplanationDepth)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              >
                <option value="Concise">Concise</option>
                <option value="Balanced">Balanced</option>
                <option value="Detailed">Detailed</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#17152D]">Upcoming Exam Reminders</div>
                <div className="text-xs text-[#6A6C85]">
                  Alert when an exam is within 7 days and syllabus readiness is under 80%.
                </div>
              </div>
              <input
                type="checkbox"
                checked={examReminders}
                onChange={(e) => setExamReminders(e.target.checked)}
                className="h-4 w-4 accent-[#8064E8]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#17152D]">Daily Study Goal Digest</div>
                <div className="text-xs text-[#6A6C85]">
                  Highlight remaining minutes and recommended revision topics each day.
                </div>
              </div>
              <input
                type="checkbox"
                checked={dailyDigest}
                onChange={(e) => setDailyDigest(e.target.checked)}
                className="h-4 w-4 accent-[#8064E8]"
              />
            </label>
          </div>
        </section>

        <div className="flex items-center justify-between gap-4">
          {savedBanner ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
              <Check className="h-4 w-4" />
              Settings saved to local workspace
            </span>
          ) : (
            <span className="text-xs text-[#6A6C85]">Changes persist automatically in your browser.</span>
          )}

          <button
            type="submit"
            className="rounded-xl bg-[#17152D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#262348] transition-colors"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* Workspace Data Controls */}
      <section className="rounded-2xl border border-[#E8EAF2] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.04)]">
        <h2 className="font-display text-base font-semibold text-[#17152D]">
          Workspace Data
        </h2>
        <p className="text-xs text-[#6A6C85] mt-0.5">
          Export your notes, flashcards, quiz history, and study planner or restore default sample data.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-4 py-2 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC]"
          >
            <Download className="h-3.5 w-3.5 text-[#8064E8]" />
            <span>Export JSON Backup</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Sample Data</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="text-xs text-[#991B1B] font-medium">Confirm reset?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Yes, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#DCE0EE] px-3 py-1.5 text-xs font-medium text-[#545670]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
