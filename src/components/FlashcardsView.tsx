import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FolderPlus,
  Layers,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  Shuffle,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { SUBJECTS } from '../types/study';
import type { Flashcard, FlashcardDeck, MasteryStatus } from '../types/study';
import { calculateFlashcardMastery } from '../utils/studyLogic';
import { generateFlashcardsWithAi } from '../services/aiClient';

interface FlashcardsViewProps {
  decks: FlashcardDeck[];
  dailyFlashcardGoal: number;
  dailyFlashcardsReviewed: number;
  onUpdateDecks: (decks: FlashcardDeck[]) => void;
  onRecordFlashcardReview: () => void;
  onRecordActivity: (title: string, subject: string, meta: string) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  decks,
  dailyFlashcardGoal,
  dailyFlashcardsReviewed,
  onUpdateDecks,
  onRecordFlashcardReview,
  onRecordActivity,
  onNotify,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [selectedDeckId, setSelectedDeckId] = useState<string>(decks[0]?.id || '');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [revisionMode, setRevisionMode] = useState(false);

  // AI Deck Generator toggle
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiSubject, setAiSubject] = useState<string>('Physics');
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState(6);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Create Custom Deck form
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [newDeckSubject, setNewDeckSubject] = useState<string>('Physics');
  const [newDeckFirstQ, setNewDeckFirstQ] = useState('');
  const [newDeckFirstA, setNewDeckFirstA] = useState('');
  const [deckFormError, setDeckFormError] = useState<string | null>(null);

  // Add card form
  const [showAddCard, setShowAddCard] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [newHint, setNewHint] = useState('');
  const [cardFormError, setCardFormError] = useState<string | null>(null);

  const availableSubjects = useMemo(() => {
    const unique = Array.from(new Set(decks.map((d) => d.subject)));
    return ['All', ...unique];
  }, [decks]);

  const filteredDecks = useMemo(
    () =>
      subjectFilter === 'All'
        ? decks
        : decks.filter((d) => d.subject === subjectFilter),
    [decks, subjectFilter]
  );

  const activeDeck =
    filteredDecks.find((d) => d.id === selectedDeckId) || filteredDecks[0] || decks[0];

  const studyCards = useMemo(() => {
    if (!activeDeck) return [];
    if (!revisionMode) return activeDeck.cards;
    return activeDeck.cards.filter(
      (c) => c.status === 'review' || c.status === 'unseen'
    );
  }, [activeDeck, revisionMode]);

  const safeIndex = Math.min(cardIndex, Math.max(0, studyCards.length - 1));
  const currentCard: Flashcard | undefined = studyCards[safeIndex];

  const deckMastery = useMemo(
    () => calculateFlashcardMastery(activeDeck?.cards || []),
    [activeDeck]
  );

  const goalPct = Math.min(
    100,
    Math.round((dailyFlashcardsReviewed / Math.max(1, dailyFlashcardGoal)) * 100)
  );
  const goalComplete = dailyFlashcardsReviewed >= dailyFlashcardGoal;

  useEffect(() => {
    setCardIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  }, [selectedDeckId, revisionMode, subjectFilter]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (studyCards.length === 0) return;

      if (event.code === 'Space') {
        event.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (event.key === 'ArrowRight') {
        setIsFlipped(false);
        setShowHint(false);
        setCardIndex((prev) => (prev + 1) % studyCards.length);
      } else if (event.key === 'ArrowLeft') {
        setIsFlipped(false);
        setShowHint(false);
        setCardIndex((prev) => (prev > 0 ? prev - 1 : studyCards.length - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [studyCards.length]);

  const handleRateCard = (status: MasteryStatus) => {
    if (!activeDeck || !currentCard) return;
    const updatedDecks = decks.map((deck) =>
      deck.id === activeDeck.id
        ? {
            ...deck,
            updatedAt: 'Just now',
            cards: deck.cards.map((c) => (c.id === currentCard.id ? { ...c, status } : c)),
          }
        : deck
    );
    onUpdateDecks(updatedDecks);
    onRecordFlashcardReview();

    if (status === 'mastered') {
      onRecordActivity(
        `Mastered flashcard in ${activeDeck.title}`,
        activeDeck.subject,
        'Active Recall'
      );
    }

    setIsFlipped(false);
    setShowHint(false);
    if (!revisionMode && safeIndex < studyCards.length - 1) {
      setCardIndex((prev) => prev + 1);
    }
  };

  const handleShuffle = () => {
    if (!activeDeck || activeDeck.cards.length < 2) return;
    const shuffled = [...activeDeck.cards].sort(() => Math.random() - 0.5);
    onUpdateDecks(
      decks.map((d) => (d.id === activeDeck.id ? { ...d, cards: shuffled } : d))
    );
    setCardIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    onNotify?.('Deck shuffled', `Randomized ${activeDeck.cards.length} cards.`, 'info');
  };

  const handleCreateCustomDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      newDeckTitle.trim().length < 2 ||
      !newDeckFirstQ.trim() ||
      !newDeckFirstA.trim()
    ) {
      setDeckFormError('Please enter a deck title plus at least one question and answer.');
      return;
    }

    const created: FlashcardDeck = {
      id: `deck-${Date.now()}`,
      title: newDeckTitle.trim(),
      subject: newDeckSubject,
      description: `Custom ${newDeckSubject} flashcard collection.`,
      updatedAt: 'Just now',
      cards: [
        {
          id: `fc-${Date.now()}`,
          question: newDeckFirstQ.trim(),
          answer: newDeckFirstA.trim(),
          hint: 'Recall the key definition.',
          status: 'unseen',
        },
      ],
    };

    onUpdateDecks([created, ...decks]);
    setSubjectFilter('All');
    setSelectedDeckId(created.id);
    setNewDeckTitle('');
    setNewDeckFirstQ('');
    setNewDeckFirstA('');
    setDeckFormError(null);
    setShowNewDeckForm(false);
    onNotify?.('Collection created', `Added "${created.title}" under ${newDeckSubject}.`, 'success');
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck) return;
    if (!newQuestion.trim() || !newAnswer.trim()) {
      setCardFormError('Please enter both a question and an answer.');
      return;
    }

    const added: Flashcard = {
      id: `fc-${Date.now()}`,
      question: newQuestion.trim(),
      answer: newAnswer.trim(),
      hint: newHint.trim() || 'Recall the core definition or principle.',
      status: 'unseen',
    };

    onUpdateDecks(
      decks.map((d) =>
        d.id === activeDeck.id
          ? { ...d, updatedAt: 'Just now', cards: [...d.cards, added] }
          : d
      )
    );
    setNewQuestion('');
    setNewAnswer('');
    setNewHint('');
    setCardFormError(null);
    setShowAddCard(false);
    onNotify?.('Card added', `Added to "${activeDeck.title}".`, 'success');
  };

  const handleDeleteCard = (cardId: string) => {
    if (!activeDeck || activeDeck.cards.length <= 1) return;
    onUpdateDecks(
      decks.map((d) =>
        d.id === activeDeck.id
          ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) }
          : d
      )
    );
    setIsFlipped(false);
  };

  const handleGenerateAiDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiTopic.trim().length < 2) {
      setAiError('Please enter a topic to generate flashcards.');
      return;
    }

    setAiError(null);
    setIsGenerating(true);

    try {
      const result = await generateFlashcardsWithAi({
        subject: aiSubject,
        topic: aiTopic.trim(),
        count: aiCount,
      });

      const newDeck: FlashcardDeck = {
        id: `deck-${Date.now()}`,
        title: result.deckTitle,
        subject: aiSubject,
        description: `AI-generated active recall deck for ${aiTopic.trim()}.`,
        updatedAt: 'Just now',
        cards: result.cards.map((c, idx) => ({
          id: `ai-fc-${Date.now()}-${idx}`,
          question: c.question,
          answer: c.answer,
          hint: c.hint,
          status: 'unseen',
        })),
      };

      onUpdateDecks([newDeck, ...decks]);
      setSubjectFilter('All');
      setSelectedDeckId(newDeck.id);
      setAiTopic('');
      setShowAiPanel(false);
      onRecordActivity(
        `Generated "${newDeck.title}" deck`,
        aiSubject,
        `${newDeck.cards.length} cards`
      );
      onNotify?.(
        'AI Deck created',
        `${newDeck.cards.length} flashcards generated for ${aiTopic.trim()}.`,
        'success'
      );
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to generate flashcards with Gemini AI.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
            Flashcards
          </h1>
          <p className="text-sm text-[#545670] mt-0.5">
            Active recall practice with 3D flip cards, known/unknown tracking, revision mode, and daily goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setShowNewDeckForm((prev) => !prev);
              setShowAddCard(false);
              setShowAiPanel(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F3F4FA] whitespace-nowrap"
          >
            <FolderPlus className="h-3.5 w-3.5 text-[#8064E8]" />
            <span>New Deck</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddCard((prev) => !prev);
              setShowNewDeckForm(false);
              setShowAiPanel(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F3F4FA] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-[#8064E8]" />
            <span>Add Card</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAiPanel((prev) => !prev);
              setShowAddCard(false);
              setShowNewDeckForm(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8064E8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6D50D8] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate Deck with AI</span>
          </button>
        </div>
      </div>

      {/* Daily Flashcard Goal Bar */}
      <section className="rounded-2xl border border-[#E6E8F0] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                goalComplete
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : 'bg-[#EAE5FF] text-[#8064E8]'
              }`}
            >
              <Target className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#17152D]">
                Daily Flashcard Goal
              </div>
              <div className="text-xs text-[#6A6C85] tabular-nums">
                <strong className="text-[#17152D] font-mono">
                  {dailyFlashcardsReviewed}
                </strong>{' '}
                of{' '}
                <span className="font-mono">{dailyFlashcardGoal}</span> cards reviewed today{' '}
                {goalComplete ? '· Daily target reached' : `· ${Math.max(0, dailyFlashcardGoal - dailyFlashcardsReviewed)} left`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:w-64">
            <div className="h-2 flex-1 rounded-full bg-[#ECEEF7] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  goalComplete ? 'bg-[#16A34A]' : 'bg-[#8064E8]'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-[#17152D] tabular-nums w-9 text-right">
              {goalPct}%
            </span>
          </div>
        </div>
      </section>

      {/* AI Flashcard Deck Generator */}
      {showAiPanel && (
        <section className="rounded-2xl border border-[#D4CEF7] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] animate-page-enter">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Generate Flashcards with Gemini AI
            </h2>
            <button
              type="button"
              onClick={() => setShowAiPanel(false)}
              aria-label="Close AI deck generator"
              className="rounded-lg p-1 text-[#7A7D96] hover:bg-[#F3F4FA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form
            onSubmit={handleGenerateAiDeck}
            className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label htmlFor="fc-ai-subject" className="block text-xs font-medium text-[#545670] mb-1">
                Subject
              </label>
              <select
                id="fc-ai-subject"
                value={aiSubject}
                onChange={(e) => setAiSubject(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="fc-ai-topic" className="block text-xs font-medium text-[#545670] mb-1">
                Topic
              </label>
              <input
                id="fc-ai-topic"
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g., Organic Chemistry Functional Groups"
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="fc-ai-count" className="block text-xs font-medium text-[#545670] mb-1">
                Cards
              </label>
              <select
                id="fc-ai-count"
                value={aiCount}
                onChange={(e) => setAiCount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              >
                {[4, 6, 8, 10].map((c) => (
                  <option key={c} value={c}>
                    {c} cards
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#17152D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#262348] disabled:opacity-50"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Create</span>}
              </button>
            </div>
          </form>

          {aiError && (
            <div role="alert" className="mt-3 flex items-center gap-2 text-xs text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{aiError}</span>
            </div>
          )}
        </section>
      )}

      {/* Create Custom Deck Form */}
      {showNewDeckForm && (
        <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] animate-page-enter">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Create Custom Subject Deck
          </h2>
          <form onSubmit={handleCreateCustomDeck} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="new-deck-title" className="block text-xs font-medium text-[#545670] mb-1">
                  Deck Title
                </label>
                <input
                  id="new-deck-title"
                  type="text"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  placeholder="e.g., Microeconomics Elasticity Formulas"
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-deck-subject" className="block text-xs font-medium text-[#545670] mb-1">
                  Subject
                </label>
                <select
                  id="new-deck-subject"
                  value={newDeckSubject}
                  onChange={(e) => setNewDeckSubject(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-deck-q" className="block text-xs font-medium text-[#545670] mb-1">
                  First Card Question
                </label>
                <input
                  id="new-deck-q"
                  type="text"
                  value={newDeckFirstQ}
                  onChange={(e) => setNewDeckFirstQ(e.target.value)}
                  placeholder="Enter starter question..."
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-deck-a" className="block text-xs font-medium text-[#545670] mb-1">
                  First Card Answer
                </label>
                <input
                  id="new-deck-a"
                  type="text"
                  value={newDeckFirstA}
                  onChange={(e) => setNewDeckFirstA(e.target.value)}
                  placeholder="Enter starter answer..."
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            {deckFormError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {deckFormError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewDeckForm(false)}
                className="rounded-xl border border-[#DCE0EE] px-4 py-2 text-xs font-semibold text-[#545670]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#17152D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#262348]"
              >
                Create Deck
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Add Card Form */}
      {showAddCard && activeDeck && (
        <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] animate-page-enter">
          <h2 className="font-display text-base font-semibold text-[#17152D]">
            Add Flashcard to “{activeDeck.title}”
          </h2>
          <form onSubmit={handleAddCard} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-fc-q" className="block text-xs font-medium text-[#545670] mb-1">
                  Front (Question)
                </label>
                <textarea
                  id="new-fc-q"
                  rows={2}
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="Enter the question or prompt..."
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] p-3 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-fc-a" className="block text-xs font-medium text-[#545670] mb-1">
                  Back (Answer)
                </label>
                <textarea
                  id="new-fc-a"
                  rows={2}
                  value={newAnswer}
                  onChange={(e) => setNewAnswer(e.target.value)}
                  placeholder="Enter the clear answer..."
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] p-3 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="new-fc-h" className="block text-xs font-medium text-[#545670] mb-1">
                Hint (optional)
              </label>
              <input
                id="new-fc-h"
                type="text"
                value={newHint}
                onChange={(e) => setNewHint(e.target.value)}
                placeholder="Memory cue or formula hint"
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>
            {cardFormError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {cardFormError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCard(false)}
                className="rounded-xl border border-[#DCE0EE] px-4 py-2 text-xs font-semibold text-[#545670]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#17152D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#262348]"
              >
                Save Flashcard
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Split: Subject Collections + Interactive 3D Flashcard Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Subject-Based Collections Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Collections ({filteredDecks.length})
            </h2>
          </div>

          {/* Subject Filter Pills */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1.5">
            {availableSubjects.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subjectFilter === subj
                    ? 'bg-[#17152D] text-white'
                    : 'bg-[#F3F4FA] text-[#545670] hover:text-[#17152D]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          <ul className="mt-3 space-y-2.5">
            {filteredDecks.map((deck) => {
              const stats = calculateFlashcardMastery(deck.cards);
              const isSelected = deck.id === activeDeck?.id;
              return (
                <li key={deck.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedDeckId(deck.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-[#8064E8] bg-[#EAE5FF]/40'
                        : 'border-[#ECEEF5] bg-white hover:border-[#D0D4E6] hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#17152D] truncate">
                        {deck.title}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#8064E8] tabular-nums shrink-0">
                        {stats.masteryPercent}%
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#6A6C85] tabular-nums">
                      {deck.subject} · {stats.knownCount} known · {stats.unknownCount} unknown
                    </div>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#ECEEF7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8064E8] transition-all duration-300"
                        style={{ width: `${stats.masteryPercent}%` }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Active Study Stage */}
        {activeDeck && (
          <section className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
              {/* Stage Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F0F1F7]">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#17152D]">
                    {activeDeck.title}
                  </h2>
                  <div className="text-xs text-[#6A6C85] mt-0.5 tabular-nums flex flex-wrap items-center gap-2">
                    <span>
                      <strong className="text-[#16A34A] font-mono">{deckMastery.knownCount}</strong> Known
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#D97706] font-mono">{deckMastery.unknownCount}</strong> Unknown
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Mastery {deckMastery.masteryPercent}%</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRevisionMode((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      revisionMode
                        ? 'border-[#8064E8] bg-[#EAE5FF] text-[#17152D]'
                        : 'border-[#DCE0EE] text-[#545670] hover:bg-[#F8F9FC]'
                    }`}
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#8064E8]" />
                    <span>Revision Mode ({deckMastery.unknownCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] px-3 py-1.5 text-xs font-medium text-[#545670] hover:bg-[#F8F9FC]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Shuffle</span>
                  </button>
                  {currentCard && activeDeck.cards.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(currentCard.id)}
                      aria-label="Delete current flashcard"
                      className="rounded-lg border border-[#DCE0EE] p-1.5 text-[#7A7D96] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Deck Learning Progress Bar */}
              <div className="mt-4 flex items-center gap-3">
                <div className="h-1.5 flex-1 rounded-full bg-[#ECEEF7] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (deckMastery.knownCount / Math.max(1, deckMastery.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="font-mono text-[11px] text-[#6A6C85] tabular-nums">
                  {studyCards.length > 0 ? `Card ${safeIndex + 1} / ${studyCards.length}` : '0 remaining'}
                </span>
              </div>

              {!currentCard ? (
                <div className="mt-6 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-10 text-center">
                  <CheckCircle2 className="h-8 w-8 text-[#16A34A] mx-auto" />
                  <h3 className="mt-3 font-display text-base font-semibold text-[#14532D]">
                    All cards in this deck are known!
                  </h3>
                  <p className="mt-1 text-xs text-[#166534]">
                    Switch off Revision Mode to review the full collection or shuffle for retention.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRevisionMode(false)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262348]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Show Full Deck</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* 3D Flip Card */}
                  <div className="mt-5 perspective-1000">
                    <button
                      type="button"
                      onClick={() => setIsFlipped((prev) => !prev)}
                      aria-label={
                        isFlipped ? 'Flip card to show question' : 'Flip card to reveal answer'
                      }
                      className="relative block w-full min-h-[270px] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8064E8] rounded-2xl"
                    >
                      <div
                        className={`relative w-full min-h-[270px] transition-transform duration-500 preserve-3d ${
                          isFlipped ? 'rotate-y-180' : ''
                        }`}
                      >
                        {/* Front: Question */}
                        <div className="absolute inset-0 backface-hidden rounded-2xl border border-[#DCE0EE] bg-[#FAFBFD] p-6 sm:p-8 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-xs text-[#6A6C85]">
                            <span className="font-semibold text-[#8064E8]">Question</span>
                            <span className="capitalize">
                              {currentCard.status === 'mastered' || currentCard.status === 'good'
                                ? 'Known'
                                : 'Unknown'}{' '}
                              · {currentCard.status}
                            </span>
                          </div>

                          <div className="my-auto py-4 text-center">
                            <p className="font-display text-lg sm:text-xl font-semibold text-[#17152D] leading-snug">
                              {currentCard.question}
                            </p>
                            {showHint && (
                              <p className="mt-3 text-xs text-[#6A6C85] bg-[#EAE5FF]/55 inline-block rounded-lg px-3 py-1.5">
                                Hint: {currentCard.hint}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-center gap-1.5 text-xs text-[#6A6C85]">
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>Click card or press Space to reveal answer</span>
                          </div>
                        </div>

                        {/* Back: Answer */}
                        <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-[#8064E8] bg-[#17152D] text-white p-6 sm:p-8 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-xs text-[#C8C5E3]">
                            <span className="font-semibold text-[#EAE5FF]">Answer</span>
                            <span>{activeDeck.subject}</span>
                          </div>

                          <div className="my-auto py-4 text-center">
                            <p className="text-base sm:text-lg font-medium text-white leading-relaxed">
                              {currentCard.answer}
                            </p>
                          </div>

                          <div className="flex items-center justify-center gap-1.5 text-xs text-[#C8C5E3]">
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>Click card to return to question</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Card Actions: Hint + Navigation */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setShowHint((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] px-3.5 py-2 text-xs font-medium text-[#17152D] hover:bg-[#F8F9FC]"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsFlipped(false);
                          setShowHint(false);
                          setCardIndex((prev) =>
                            prev > 0 ? prev - 1 : studyCards.length - 1
                          );
                        }}
                        aria-label="Previous flashcard"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE0EE] text-[#17152D] hover:bg-[#F8F9FC]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsFlipped((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] px-4 py-2 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isFlipped ? 'Show Question' : 'Reveal Answer'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsFlipped(false);
                          setShowHint(false);
                          setCardIndex((prev) => (prev + 1) % studyCards.length);
                        }}
                        aria-label="Next flashcard"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE0EE] text-[#17152D] hover:bg-[#F8F9FC]"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Known / Unknown Rating Controls */}
                  <div className="mt-5 pt-5 border-t border-[#F0F1F7]">
                    <div className="text-xs font-medium text-[#6A6C85] mb-2.5">
                      Track recall to update Known / Unknown mastery & daily goal:
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRateCard('review')}
                        className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] transition-colors"
                      >
                        Unknown · Review
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('good')}
                        className="rounded-xl border border-[#D4CEF7] bg-[#EAE5FF]/55 px-3 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#EAE5FF] transition-colors"
                      >
                        Known · Good
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('mastered')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] transition-colors"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mastered</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
