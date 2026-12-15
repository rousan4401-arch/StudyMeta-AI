import { useCallback, useEffect, useState } from 'react';
import { INITIAL_WORKSPACE_STATE } from './data/seedData';
import type {
  ActivityItem,
  NavSection,
  QuizAttempt,
  SmartNote,
  StudentProfile,
  StudyTask,
  StudyWorkspaceState,
  ToastMessage,
} from './types/study';
import { LayoutShell } from './components/LayoutShell';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './components/DashboardView';
import { AiTutorView } from './components/AiTutorView';
import { PdfChatView } from './components/PdfChatView';
import { SmartNotesView } from './components/SmartNotesView';
import { QuizGeneratorView } from './components/QuizGeneratorView';
import { FlashcardsView } from './components/FlashcardsView';
import { StudyPlannerView } from './components/StudyPlannerView';
import { ProgressAnalyticsView } from './components/ProgressAnalyticsView';
import { SettingsView } from './components/SettingsView';
import { ErrorBoundary } from './components/ErrorBoundary';

const STORAGE_KEY = 'studymate_ai_workspace_v1';

function loadInitialState(): StudyWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_WORKSPACE_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyWorkspaceState>;
    return {
      ...INITIAL_WORKSPACE_STATE,
      ...parsed,
      profile: {
        ...INITIAL_WORKSPACE_STATE.profile,
        ...(parsed.profile || {}),
      },
    };
  } catch {
    return INITIAL_WORKSPACE_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<StudyWorkspaceState>(() => loadInitialState());
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<{
    subject: string;
    topic: string;
  } | null>(null);
  const [pendingQuizTopic, setPendingQuizTopic] = useState<{
    subject: string;
    topic: string;
  } | null>(null);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      // Avoid persisting large base64 PDF blobs or ephemeral objectUrls into localStorage
      const serializable: StudyWorkspaceState = {
        ...state,
        documents: state.documents.map((doc) => ({
          ...doc,
          pdfBase64: undefined,
          objectUrl: undefined,
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const recordActivity = useCallback(
    (title: string, subject: string, type: ActivityItem['type'], meta: string) => {
      const entry: ActivityItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        subject,
        type,
        meta,
        timestamp: 'Just now',
      };
      setState((prev) => ({
        ...prev,
        recentActivity: [entry, ...prev.recentActivity].slice(0, 12),
      }));
    },
    []
  );

  const handleLogStudyMinutes = useCallback((minutes: number) => {
    setState((prev) => {
      const addedHours = Math.round((minutes / 60) * 10) / 10;
      const updatedWeekly = prev.weeklyStudy.map((pt, idx, arr) =>
        idx === arr.length - 1
          ? { ...pt, hours: Math.round((pt.hours + addedHours) * 10) / 10 }
          : pt
      );
      return {
        ...prev,
        profile: {
          ...prev.profile,
          dailyCompletedMinutes: prev.profile.dailyCompletedMinutes + minutes,
        },
        weeklyStudy: updatedWeekly,
      };
    });
  }, []);

  const handleAddNote = useCallback(
    (noteInput: Omit<SmartNote, 'id' | 'createdAt' | 'pinned'>): SmartNote => {
      const created: SmartNote = {
        ...noteInput,
        id: `note-${Date.now()}`,
        createdAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }),
        pinned: false,
      };
      setState((prev) => ({
        ...prev,
        notes: [created, ...prev.notes],
      }));
      recordActivity(
        `Saved note: ${created.title}`,
        created.subject,
        'note',
        `Smart Notes · ${created.mode}`
      );
      return created;
    },
    [recordActivity]
  );

  const handleUpdateNote = useCallback((id: string, updates: Partial<SmartNote>) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, ...updates } : n)),
    }));
  }, []);

  const handleCompleteQuiz = useCallback(
    (attemptInput: Omit<QuizAttempt, 'id' | 'date'>) => {
      const attempt: QuizAttempt = {
        ...attemptInput,
        id: `qh-${Date.now()}`,
        date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }),
      };

      setState((prev) => {
        const updatedWeekly = prev.weeklyStudy.map((pt, idx, arr) =>
          idx === arr.length - 1 ? { ...pt, quizScore: attempt.percentage } : pt
        );
        return {
          ...prev,
          quizHistory: [attempt, ...prev.quizHistory],
          weeklyStudy: updatedWeekly,
        };
      });

      recordActivity(
        `Completed ${attempt.title}`,
        attempt.subject,
        'quiz',
        `${attempt.percentage}% score · ${attempt.score}/${attempt.total} correct`
      );
    },
    [recordActivity]
  );

  const handleRecordFlashcardReview = useCallback(() => {
    setState((prev) => {
      const nextCount = (prev.profile.dailyFlashcardsReviewed || 0) + 1;
      const goal = prev.profile.dailyFlashcardGoal || 20;
      if (nextCount === goal) {
        pushToast(
          'Daily flashcard goal achieved!',
          `You reviewed ${goal} cards today.`,
          'success'
        );
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          dailyFlashcardsReviewed: nextCount,
        },
      };
    });
  }, [pushToast]);

  const handleAddTask = useCallback(
    (taskInput: Omit<StudyTask, 'id' | 'completed'>) => {
      const created: StudyTask = {
        ...taskInput,
        id: `task-${Date.now()}`,
        completed: false,
      };
      setState((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
      }));
      recordActivity(
        `Scheduled "${created.title}"`,
        created.subject,
        'planner',
        `${created.durationMinutes} min`
      );
    },
    [recordActivity]
  );

  const handleToggleTask = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const nowCompleted = !target.completed;
      const deltaMinutes = nowCompleted ? target.durationMinutes : -target.durationMinutes;
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: nowCompleted } : t)),
        profile: {
          ...prev.profile,
          dailyCompletedMinutes: Math.max(
            0,
            prev.profile.dailyCompletedMinutes + deltaMinutes
          ),
        },
      };
    });
  }, []);

  const handleDeleteTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  const handleUpdateExamProgress = useCallback((examId: string, progress: number) => {
    setState((prev) => ({
      ...prev,
      upcomingExams: prev.upcomingExams.map((ex) =>
        ex.id === examId ? { ...ex, syllabusProgress: progress } : ex
      ),
    }));
  }, []);

  const handleUpdateProfile = useCallback((updates: Partial<StudentProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...updates,
      },
    }));
  }, []);

  const handleExportWorkspace = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'studymate-ai-workspace.json';
    link.click();
    URL.revokeObjectURL(url);
    pushToast('Workspace exported', 'Downloaded studymate-ai-workspace.json.', 'success');
  }, [state, pushToast]);

  const handleResetDemoData = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_WORKSPACE_STATE);
    pushToast('Workspace reset', 'Restored sample study data.', 'info');
  }, [pushToast]);

  return (
    <ErrorBoundary>
      <LayoutShell
        activeSection={activeSection}
        onNavigate={setActiveSection}
        state={state}
        onMarkAllNotificationsRead={() =>
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
          }))
        }
        onMarkNotificationRead={(id) =>
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) =>
              n.id === id ? { ...n, read: true } : n
            ),
          }))
        }
        onUpdatePlan={(plan) => {
          handleUpdateProfile({ plan });
          pushToast('Plan updated', `Switched workspace to ${plan} plan.`, 'success');
        }}
        onExportWorkspace={handleExportWorkspace}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            state={state}
            onNavigate={setActiveSection}
            onLogStudyMinutes={(mins) => {
              handleLogStudyMinutes(mins);
              pushToast('Study session logged', `+${mins} minutes added to your daily ring.`, 'success');
            }}
            onLaunchTutorTopic={(subject, topic) => {
              setPendingTutorPrompt({ subject, topic });
              setActiveSection('tutor');
            }}
            onLaunchQuizTopic={(subject, topic) => {
              setPendingQuizTopic({ subject, topic });
              setActiveSection('quiz');
            }}
          />
        )}

        {activeSection === 'tutor' && (
          <AiTutorView
            threads={state.tutorThreads}
            defaultLanguage={state.profile.preferredLanguage}
            defaultDepth={state.profile.explanationDepth}
            pendingPrompt={pendingTutorPrompt}
            onClearPendingPrompt={() => setPendingTutorPrompt(null)}
            onUpdateThreads={(threads) =>
              setState((prev) => ({ ...prev, tutorThreads: threads }))
            }
            onSaveAsNote={(note) => {
              handleAddNote(note);
            }}
            onRecordActivity={(title, subject, meta) =>
              recordActivity(title, subject, 'tutor', meta)
            }
            onNotify={pushToast}
          />
        )}

        {activeSection === 'pdf' && (
          <PdfChatView
            documents={state.documents}
            onUpdateDocuments={(documents) =>
              setState((prev) => ({ ...prev, documents }))
            }
            onRecordActivity={(title, subject, meta) =>
              recordActivity(title, subject, 'pdf', meta)
            }
            onNotify={pushToast}
          />
        )}

        {activeSection === 'notes' && (
          <SmartNotesView
            notes={state.notes}
            onAddNote={handleAddNote}
            onUpdateNote={handleUpdateNote}
            onTogglePin={(id) =>
              setState((prev) => ({
                ...prev,
                notes: prev.notes.map((n) =>
                  n.id === id ? { ...n, pinned: !n.pinned } : n
                ),
              }))
            }
            onDeleteNote={(id) =>
              setState((prev) => ({
                ...prev,
                notes: prev.notes.filter((n) => n.id !== id),
              }))
            }
            onNotify={pushToast}
          />
        )}

        {activeSection === 'quiz' && (
          <QuizGeneratorView
            quizHistory={state.quizHistory}
            pendingTopic={pendingQuizTopic}
            onClearPendingTopic={() => setPendingQuizTopic(null)}
            onCompleteQuiz={handleCompleteQuiz}
            onNotify={pushToast}
          />
        )}

        {activeSection === 'flashcards' && (
          <FlashcardsView
            decks={state.flashcardDecks}
            dailyFlashcardGoal={state.profile.dailyFlashcardGoal || 20}
            dailyFlashcardsReviewed={state.profile.dailyFlashcardsReviewed || 0}
            onUpdateDecks={(flashcardDecks) =>
              setState((prev) => ({ ...prev, flashcardDecks }))
            }
            onRecordFlashcardReview={handleRecordFlashcardReview}
            onRecordActivity={(title, subject, meta) =>
              recordActivity(title, subject, 'flashcard', meta)
            }
            onNotify={pushToast}
          />
        )}

        {activeSection === 'planner' && (
          <StudyPlannerView
            tasks={state.tasks}
            upcomingExams={state.upcomingExams}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onUpdateExamProgress={handleUpdateExamProgress}
            onLogStudyMinutes={handleLogStudyMinutes}
            onNotify={pushToast}
          />
        )}

        {activeSection === 'analytics' && <ProgressAnalyticsView state={state} />}

        {activeSection === 'settings' && (
          <SettingsView
            profile={state.profile}
            fullState={state}
            onUpdateProfile={handleUpdateProfile}
            onResetDemoData={handleResetDemoData}
            onNotify={pushToast}
          />
        )}
      </LayoutShell>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
