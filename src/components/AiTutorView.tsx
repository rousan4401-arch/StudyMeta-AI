import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  Eraser,
  MessageSquarePlus,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { SUBJECTS } from '../types/study';
import type {
  ExplanationDepth,
  SmartNote,
  TutorLanguage,
  TutorMode,
  TutorThread,
} from '../types/study';
import { askAiTutor, isAbortError } from '../services/aiClient';
import { RichText } from './RichText';

interface AiTutorViewProps {
  threads: TutorThread[];
  defaultLanguage: TutorLanguage;
  defaultDepth: ExplanationDepth;
  pendingPrompt?: { subject: string; topic: string } | null;
  onClearPendingPrompt?: () => void;
  onUpdateThreads: (threads: TutorThread[]) => void;
  onSaveAsNote: (note: Omit<SmartNote, 'id' | 'createdAt' | 'pinned'>) => void;
  onRecordActivity: (title: string, subject: string, meta: string) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

const TUTOR_MODES: Array<{ value: TutorMode; label: string }> = [
  { value: 'standard', label: 'Expert Teacher' },
  { value: 'beginner', label: 'Beginner Mode' },
  { value: 'exam', label: 'Exam Prep' },
  { value: 'programming', label: 'Programming Tutor' },
  { value: 'math', label: 'Mathematics Tutor' },
  { value: 'revision', label: 'Quick Revision' },
];

const MODE_LABELS: Record<TutorMode, string> = {
  standard: 'Expert Teacher',
  beginner: 'Beginner Mode',
  exam: 'Exam Prep',
  programming: 'Programming Tutor',
  math: 'Mathematics Tutor',
  revision: 'Quick Revision',
};

const SUGGESTED_PROMPTS: Record<TutorLanguage, Array<{ label: string; subject: string; mode?: TutorMode; prompt: string }>> = {
  English: [
    {
      label: 'Explain Entropy intuitively',
      subject: 'Physics',
      mode: 'beginner',
      prompt: 'Explain entropy and the Second Law of Thermodynamics from the basics with an everyday analogy and one numerical example.',
    },
    {
      label: 'Binary Search in Python',
      subject: 'Computer Science',
      mode: 'programming',
      prompt: 'Write a clean Python implementation of Binary Search with comments, trace an example step by step, and explain its O(log n) complexity.',
    },
    {
      label: 'Integration by Parts',
      subject: 'Mathematics',
      mode: 'math',
      prompt: 'Explain the LIATE rule for integration by parts and solve integral of x * ln(x) dx step by step, including common mistakes.',
    },
    {
      label: 'ATP Synthase (Exam Prep)',
      subject: 'Biology',
      mode: 'exam',
      prompt: 'Prepare an exam-ready explanation of how chemiosmosis powers ATP synthase in mitochondria.',
    },
  ],
  Hindi: [
    {
      label: 'एन्ट्रॉपी (Entropy) सरल भाषा में',
      subject: 'Physics',
      mode: 'beginner',
      prompt: 'एन्ट्रॉपी (Entropy) और ऊष्मागतिकी के द्वितीय नियम को सरल हिंदी में दैनिक जीवन के उदाहरण के साथ समझाइए।',
    },
    {
      label: 'कोशिकीय श्वसन और ATP',
      subject: 'Biology',
      mode: 'exam',
      prompt: 'ग्लाइकोलाइसिस और क्रेब्स चक्र में ATP कैसे बनता है? परीक्षा की दृष्टि से चरण-दर-चरण समझाइए।',
    },
    {
      label: 'अवकलन और समाकलन',
      subject: 'Mathematics',
      mode: 'math',
      prompt: 'अवकलन (Differentiation) और समाकलन (Integration) के बीच का संबंध और सूत्र सरल हिंदी में उदाहरण सहित समझाइए।',
    },
    {
      label: 'बायनरी सर्च एल्गोरिथ्म',
      subject: 'Computer Science',
      mode: 'programming',
      prompt: 'बायनरी सर्च (Binary Search) को Python कोड और ड्राई-रन के साथ सरल हिंदी में समझाइए।',
    },
  ],
  Hinglish: [
    {
      label: 'Entropy easy Hinglish mein',
      subject: 'Physics',
      mode: 'beginner',
      prompt: 'Entropy aur Second Law of Thermodynamics ko bilkul basic se simple Hinglish mein daily life example ke sath samjhao.',
    },
    {
      label: 'Recursion dry-run ke sath',
      subject: 'Computer Science',
      mode: 'programming',
      prompt: 'Recursion kya hota hai? Factorial ya Fibonacci ka Python code aur step-by-step dry run Hinglish mein samjhao.',
    },
    {
      label: 'Integration by Parts steps',
      subject: 'Mathematics',
      mode: 'math',
      prompt: 'Integration by Parts ka LIATE rule kya hai? Integral of x * ln(x) dx step by step Hinglish mein solve karke dikhao.',
    },
    {
      label: 'Photosynthesis exam notes',
      subject: 'Biology',
      mode: 'exam',
      prompt: 'Photosynthesis ke light aur dark reactions ko exam ke liye important points aur common mistakes ke sath Hinglish mein samjhao.',
    },
  ],
  Bengali: [
    {
      label: 'এন্ট্রপি ও তাপগতিবিদ্যা',
      subject: 'Physics',
      mode: 'beginner',
      prompt: 'এন্ট্রপি (Entropy) এবং তাপগতিবিদ্যার দ্বিতীয় সূত্র সহজ বাংলায় বাস্তব উদাহরণসহ ব্যাখ্যা করো।',
    },
    {
      label: 'কোষীয় শ্বসন ও ATP',
      subject: 'Biology',
      mode: 'exam',
      prompt: 'গ্লাইকোলাইসিস ও ক্রেবস চক্রের মাধ্যমে কীভাবে ATP তৈরি হয়, পরীক্ষার উপযোগী করে ধাপে ধাপে বোঝাও।',
    },
    {
      label: 'ডিফারেনশিয়েশন ও ইন্টিগ্রেশন',
      subject: 'Mathematics',
      mode: 'math',
      prompt: 'ক্যালকুলাসে অন্তরকলন (Differentiation) এবং সমাকলনের (Integration) মূল সূত্র ও একটি উদাহরণ সহজ বাংলায় ব্যাখ্যা করো।',
    },
    {
      label: 'BFS বনাম DFS কোডসহ',
      subject: 'Computer Science',
      mode: 'programming',
      prompt: 'BFS এবং DFS অ্যালগরিদমের মূল পার্থক্য Python কোড উদাহরণসহ সহজ বাংলায় ব্যাখ্যা করো।',
    },
  ],
};

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  threads,
  defaultLanguage,
  defaultDepth,
  pendingPrompt,
  onClearPendingPrompt,
  onUpdateThreads,
  onSaveAsNote,
  onRecordActivity,
  onNotify,
}) => {
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0]?.id || '');
  const [language, setLanguage] = useState<TutorLanguage>(
    threads[0]?.language || defaultLanguage
  );
  const [subject, setSubject] = useState<string>(threads[0]?.subject || 'Physics');
  const [depth, setDepth] = useState<ExplanationDepth>(defaultDepth);
  const [mode, setMode] = useState<TutorMode>(threads[0]?.mode || 'standard');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stoppedNotice, setStoppedNotice] = useState(false);
  const [lastSubmittedInput, setLastSubmittedInput] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (pendingPrompt && pendingPrompt.topic) {
      setSubject(pendingPrompt.subject || 'General');
      setInput(
        `Explain "${pendingPrompt.topic}" clearly from the basics with step-by-step reasoning, an exam-style example, and common mistakes to avoid.`
      );
      onClearPendingPrompt?.();
    }
  }, [pendingPrompt, onClearPendingPrompt]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, isLoading]);

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const buildWelcomeMessage = (lang: TutorLanguage, subj: string) => ({
    id: `welcome-${Date.now()}`,
    role: 'assistant' as const,
    content:
      lang === 'Hindi'
        ? `नमस्ते! मैं आपका **StudyMate AI Tutor** हूँ। **${subj}** से जुड़ा कोई भी कठिन विषय या प्रश्न पूछें — मैं चरण-दर-चरण सरल हिंदी में समझाऊँगा।`
        : lang === 'Hinglish'
        ? `Namaste! Main aapka **StudyMate AI Tutor** hoon. **${subj}** ka koi bhi tough concept, math problem ya coding doubt poochho — main bilkul basic se step-by-step Hinglish mein samjhaunga.`
        : lang === 'Bengali'
        ? `নমস্কার! আমি তোমার **StudyMate AI Tutor**। **${subj}** বিষয়ের যেকোনো কঠিন টপিক বা প্রশ্ন জিজ্ঞেস করো — আমি ধাপে ধাপে সহজ বাংলায় বুঝিয়ে দেব।`
        : `Ready to study **${subj}**! Ask any concept question, math derivation, or coding problem — even with typos or rough notes — and I will walk you through it step by step.`,
    language: lang,
    timestamp: 'Just now',
  });

  const handleCreateNewThread = () => {
    stopGeneration();
    const newThread: TutorThread = {
      id: `thread-${Date.now()}`,
      title: `New ${subject} Session`,
      subject,
      language,
      mode,
      updatedAt: 'Just now',
      messages: [buildWelcomeMessage(language, subject)],
    };
    onUpdateThreads([newThread, ...threads]);
    setActiveThreadId(newThread.id);
    setErrorMsg(null);
    setStoppedNotice(false);
  };

  const handleClearConversation = () => {
    if (!activeThread) return;
    stopGeneration();
    onUpdateThreads(
      threads.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: `New ${subject} Session`,
              mode,
              updatedAt: 'Just now',
              messages: [buildWelcomeMessage(language, subject)],
            }
          : t
      )
    );
    setErrorMsg(null);
    setStoppedNotice(false);
    setLastSubmittedInput(null);
    onNotify?.('Conversation cleared', 'Started a fresh AI Tutor session.', 'info');
  };

  const handleDeleteThread = (id: string) => {
    if (threads.length <= 1) return;
    if (activeThreadId === id) {
      stopGeneration();
    }
    const remaining = threads.filter((t) => t.id !== id);
    onUpdateThreads(remaining);
    if (activeThreadId === id) {
      setActiveThreadId(remaining[0].id);
    }
  };

  const sendMessage = async (
    textToSend: string,
    options?: {
      overrideSubject?: string;
      overrideMode?: TutorMode;
      regenerateTargetId?: string;
      retryLast?: boolean;
    }
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading || inFlightRef.current || !activeThread) return;

    const targetSubject = options?.overrideSubject || subject;
    const targetMode = options?.overrideMode || mode;
    if (options?.overrideSubject) setSubject(options.overrideSubject);
    if (options?.overrideMode) setMode(options.overrideMode);

    let baseMessages = activeThread.messages;
    if (options?.regenerateTargetId) {
      const targetIdx = baseMessages.findIndex((m) => m.id === options.regenerateTargetId);
      if (targetIdx > 0) {
        baseMessages = baseMessages.slice(0, targetIdx);
      }
    }

    const skipAppendingUserMsg =
      Boolean(options?.regenerateTargetId) ||
      (Boolean(options?.retryLast) &&
        baseMessages.length > 0 &&
        baseMessages[baseMessages.length - 1].role === 'user' &&
        baseMessages[baseMessages.length - 1].content === trimmed);

    const userMsg = skipAppendingUserMsg
      ? null
      : {
          id: `u-${Date.now()}`,
          role: 'user' as const,
          content: trimmed,
          language,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

    const isFirstUserMessage = !baseMessages.some((m) => m.role === 'user');
    const updatedTitle =
      isFirstUserMessage && !skipAppendingUserMsg
        ? trimmed.slice(0, 48) + (trimmed.length > 48 ? '...' : '')
        : activeThread.title;

    const priorHistory = baseMessages
      .filter((m) => !m.id.startsWith('m-1') && !m.id.startsWith('welcome-'))
      .slice(0, skipAppendingUserMsg ? -1 : undefined)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextMessages = userMsg ? [...baseMessages, userMsg] : baseMessages;

    const threadsWithUser = threads.map((t) =>
      t.id === activeThread.id
        ? {
            ...t,
            title: updatedTitle,
            subject: targetSubject,
            language,
            mode: targetMode,
            updatedAt: 'Just now',
            messages: nextMessages,
          }
        : t
    );

    onUpdateThreads(threadsWithUser);
    if (!skipAppendingUserMsg) setInput('');
    setErrorMsg(null);
    setStoppedNotice(false);
    setLastSubmittedInput(trimmed);
    setIsLoading(true);
    inFlightRef.current = true;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const { reply, followUps } = await askAiTutor(
        {
          message: trimmed,
          history: priorHistory,
          language,
          subject: targetSubject,
          depth,
          mode: targetMode,
        },
        { signal: controller.signal }
      );

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant' as const,
        content: reply,
        language,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        followUps: Array.isArray(followUps) ? followUps : [],
      };

      onUpdateThreads(
        threadsWithUser.map((t) =>
          t.id === activeThread.id
            ? { ...t, messages: [...nextMessages, assistantMsg], updatedAt: 'Just now' }
            : t
        )
      );
      setLastSubmittedInput(null);
      onRecordActivity(
        `Studied "${updatedTitle}" with AI Tutor`,
        targetSubject,
        `${language} · ${MODE_LABELS[targetMode]}`
      );
    } catch (err) {
      if (isAbortError(err)) {
        setStoppedNotice(true);
      } else {
        const message =
          err instanceof Error ? err.message : 'Unable to reach Gemini AI right now.';
        setErrorMsg(message);
      }
    } finally {
      inFlightRef.current = false;
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
    }
  };

  const handleRegenerate = (assistantMessageId: string) => {
    if (!activeThread || isLoading) return;
    const idx = activeThread.messages.findIndex((m) => m.id === assistantMessageId);
    if (idx <= 0) return;
    for (let i = idx - 1; i >= 0; i--) {
      if (activeThread.messages[i].role === 'user') {
        sendMessage(activeThread.messages[i].content, {
          regenerateTargetId: assistantMessageId,
        });
        return;
      }
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    onNotify?.('Copied to clipboard', 'AI Tutor response copied.', 'info');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSaveNoteFromReply = (id: string, content: string) => {
    onSaveAsNote({
      title: activeThread?.title || `${subject} Tutor Explanation`,
      subject,
      mode: 'simplify',
      summary:
        content.split('\n')[0]?.replace(/[#*`]/g, '').slice(0, 180) ||
        'Saved from AI Tutor session.',
      keyTakeaways: content
        .split('\n')
        .filter((l) => /^[-*•\d]/.test(l.trim()))
        .slice(0, 5)
        .map((l) => l.replace(/^[-*•\d.)\s]+/, '').replace(/\*\*/g, '')),
      sections: [{ heading: `AI Tutor Explanation (${language})`, body: content }],
      glossary: [],
    });
    setSavedId(id);
    onNotify?.('Saved to Smart Notes', 'Added this explanation to your notes library.', 'success');
    setTimeout(() => setSavedId(null), 2200);
  };

  const latestAssistantMsg = activeThread
    ? [...activeThread.messages].reverse().find((m) => m.role === 'assistant')
    : undefined;

  const activeFollowUps =
    latestAssistantMsg?.followUps && latestAssistantMsg.followUps.length > 0
      ? latestAssistantMsg.followUps
      : [];

  return (
    <div className="space-y-5">
      {/* Page Title & Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
              AI Tutor
            </h1>
            <p className="text-sm text-[#545670] mt-0.5">
              Personal academic teacher for step-by-step concepts, math working, coding, and exam prep.
            </p>
          </div>

          {/* Language Segmented Control */}
          <div
            role="group"
            aria-label="Tutor response language"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF0F8] p-1 w-fit shrink-0"
          >
            {(['English', 'Hindi', 'Hinglish', 'Bengali'] as TutorLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  language === lang
                    ? 'bg-white text-[#17152D] shadow-xs'
                    : 'text-[#545670] hover:text-[#17152D]'
                }`}
              >
                {lang === 'English'
                  ? 'English'
                  : lang === 'Hindi'
                  ? 'हिन्दी'
                  : lang === 'Hinglish'
                  ? 'Hinglish'
                  : 'বাংলা'}
              </button>
            ))}
          </div>
        </div>

        {/* Teaching Mode, Subject & Depth Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Teaching mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as TutorMode)}
            className="rounded-xl border border-[#DCE0EE] bg-white px-3 py-2 text-xs font-semibold text-[#17152D] focus:border-[#8064E8] focus:outline-none shrink-0"
          >
            {TUTOR_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                Mode: {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Subject focus"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl border border-[#DCE0EE] bg-white px-3 py-2 text-xs font-medium text-[#17152D] focus:border-[#8064E8] focus:outline-none shrink-0"
          >
            <option value="General">All Subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Explanation depth"
            value={depth}
            onChange={(e) => setDepth(e.target.value as ExplanationDepth)}
            className="rounded-xl border border-[#DCE0EE] bg-white px-3 py-2 text-xs font-medium text-[#17152D] focus:border-[#8064E8] focus:outline-none shrink-0"
          >
            <option value="Concise">Concise</option>
            <option value="Balanced">Balanced</option>
            <option value="Detailed">Detailed</option>
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Chat History Sidebar */}
        <aside className="lg:col-span-3 rounded-2xl border border-[#E6E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col max-h-[680px]">
          <button
            type="button"
            onClick={handleCreateNewThread}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#17152D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#262348] transition-colors"
          >
            <MessageSquarePlus className="h-4 w-4 text-[#C4B5FA]" />
            <span>New Chat</span>
          </button>

          <div className="mt-4 text-xs font-semibold text-[#6A6C85] px-1">
            Chat History ({threads.length})
          </div>

          <ul className="mt-2 space-y-1 overflow-y-auto flex-1">
            {threads.map((thread) => {
              const isSelected = thread.id === activeThread?.id;
              return (
                <li key={thread.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeThreadId !== thread.id) stopGeneration();
                      setActiveThreadId(thread.id);
                      setLanguage(thread.language);
                      setSubject(thread.subject);
                      if (thread.mode) setMode(thread.mode);
                      setErrorMsg(null);
                      setStoppedNotice(false);
                    }}
                    className={`flex-1 min-w-0 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#EAE5FF]/75 text-[#17152D]'
                        : 'text-[#43455E] hover:bg-[#F8F9FC]'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{thread.title}</div>
                    <div className="mt-0.5 text-[11px] text-[#6A6C85] truncate">
                      {thread.subject} · {thread.language} · {thread.updatedAt}
                    </div>
                  </button>
                  {threads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(thread.id)}
                      aria-label={`Delete conversation ${thread.title}`}
                      className="p-2 text-[#8C8FA8] hover:text-[#DC2626] opacity-70 hover:opacity-100 transition-opacity shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Active Conversation Canvas */}
        <section className="lg:col-span-9 rounded-2xl border border-[#E6E8F0] bg-white shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col h-[680px] overflow-hidden">
          {/* Chat Header with Clear Conversation */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#F0F1F7]">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#17152D] truncate">
                {activeThread?.title || 'AI Tutor Session'}
              </h2>
              <p className="text-xs text-[#6A6C85] truncate">
                {subject} · {language} · {MODE_LABELS[mode]} · {depth}
              </p>
            </div>

            <button
              type="button"
              onClick={handleClearConversation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE0EE] px-3 py-1.5 text-xs font-medium text-[#545670] hover:bg-[#F8F9FC] hover:text-[#17152D] transition-colors whitespace-nowrap shrink-0"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Clear Chat</span>
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 bg-[#FAFBFD]">
            {activeThread?.messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isWelcome = msg.id === 'm-1' || msg.id.startsWith('welcome-');
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3.5 ${
                      isUser
                        ? 'bg-[#17152D] text-white shadow-xs'
                        : 'bg-white border border-[#E6E8F0] text-[#202033] shadow-[0_1px_2px_rgba(23,21,45,0.03)]'
                    }`}
                  >
                    {!isUser && (
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#8064E8]">
                        <Sparkles className="h-3 w-3" />
                        <span>StudyMate AI</span>
                      </div>
                    )}

                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <RichText content={msg.content} />
                    )}

                    <div
                      className={`mt-3 pt-2 border-t flex flex-wrap items-center justify-between gap-3 text-[11px] ${
                        isUser
                          ? 'border-white/10 text-[#C8C5E3]'
                          : 'border-[#F2F3F8] text-[#7A7D96]'
                      }`}
                    >
                      <span>
                        {isUser ? 'You' : msg.language} · {msg.timestamp}
                      </span>

                      {!isUser && !isWelcome && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 hover:text-[#17152D] transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#16A34A]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleRegenerate(msg.id)}
                            className="inline-flex items-center gap-1 hover:text-[#17152D] disabled:opacity-40 transition-colors"
                          >
                            <RotateCw className="h-3 w-3" />
                            <span>Regenerate</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSaveNoteFromReply(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 hover:text-[#8064E8] transition-colors"
                          >
                            {savedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#16A34A]" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-3 w-3" />
                                <span>Save Note</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Dynamic Follow-up Questions from latest AI reply */}
            {!isLoading && activeFollowUps.length > 0 && (
              <div className="pt-1">
                <div className="text-[11px] font-medium text-[#7A7D96] mb-2">
                  Suggested follow-up questions:
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeFollowUps.map((followUp) => (
                    <button
                      key={followUp}
                      type="button"
                      onClick={() => sendMessage(followUp)}
                      className="rounded-xl border border-[#DCE0EE] bg-white px-3.5 py-2 text-left text-xs font-medium text-[#17152D] hover:border-[#8064E8] hover:bg-[#EAE5FF]/35 transition-colors"
                    >
                      {followUp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Typing & Skeleton Loading Indicator with Stop Action */}
            {isLoading && (
              <div className="flex justify-start">
                <div className="w-full max-w-md rounded-2xl border border-[#E6E8F0] bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#8064E8]">
                      <span className="inline-flex gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#8064E8] animate-bounce [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#8064E8] animate-bounce [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#8064E8] animate-bounce" />
                      </span>
                      <span>
                        Thinking in {language} ({MODE_LABELS[mode]})...
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2 animate-pulse">
                    <div className="h-2.5 w-4/5 rounded bg-[#EEF0F7]" />
                    <div className="h-2.5 w-3/5 rounded bg-[#EEF0F7]" />
                  </div>
                </div>
              </div>
            )}

            {stoppedNotice && !isLoading && (
              <div
                role="status"
                className="rounded-xl border border-[#DCE0EE] bg-white p-3.5 flex items-center justify-between gap-3"
              >
                <div className="text-xs text-[#545670]">
                  Generation stopped. Your question is still in the chat if you want to ask again.
                </div>
                {lastSubmittedInput && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastSubmittedInput, { retryLast: true })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] bg-[#F8F9FC] px-3 py-1.5 text-xs font-semibold text-[#17152D] hover:border-[#8064E8] shrink-0"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Ask Again</span>
                  </button>
                )}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-[#DC2626] mt-0.5 shrink-0" />
                  <div className="text-xs text-[#991B1B] leading-relaxed">
                    <div className="font-semibold">AI Tutor request failed</div>
                    <p className="mt-0.5">{errorMsg}</p>
                  </div>
                </div>
                {lastSubmittedInput && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastSubmittedInput, { retryLast: true })}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#FECACA] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] shrink-0"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Starter Suggested Prompts */}
          <div className="px-5 py-2.5 border-t border-[#F0F1F7] bg-white">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#7A7D96] shrink-0">
                Try asking:
              </span>
              {SUGGESTED_PROMPTS[language].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    sendMessage(item.prompt, {
                      overrideSubject: item.subject,
                      overrideMode: item.mode,
                    })
                  }
                  className="rounded-lg border border-[#E4E6F0] bg-[#F8F9FC] px-3 py-1.5 text-xs font-medium text-[#202033] hover:border-[#8064E8] hover:bg-[#EAE5FF]/40 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar with Stop Generating Support */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-end gap-2.5 p-4 border-t border-[#E6E8F0] bg-white"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              placeholder={
                language === 'Hindi'
                  ? 'अपना प्रश्न यहाँ लिखें (जैसे: प्रकाश संश्लेषण समझाएं)...'
                  : language === 'Hinglish'
                  ? 'Apna doubt likho (jaise: Newton ka 2nd law samjhao)...'
                  : language === 'Bengali'
                  ? 'তোমার প্রশ্ন লেখো (যেমন: নিউটনের গতিসূত্র বোঝাও)...'
                  : 'Ask any concept, math problem, or code doubt...'
              }
              aria-label="Ask AI Tutor"
              className="flex-1 resize-none rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#202033] placeholder:text-[#7A7D96] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF]"
            />
            {isLoading ? (
              <button
                type="button"
                onClick={stopGeneration}
                aria-label="Stop generating"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#17152D] px-5 text-sm font-semibold text-white hover:bg-[#2A274A] transition-colors shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#8064E8] px-5 text-sm font-semibold text-white hover:bg-[#6D50D8] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Send className="h-4 w-4" />
                <span>Send</span>
              </button>
            )}
          </form>
        </section>
      </div>
    </div>
  );
};
