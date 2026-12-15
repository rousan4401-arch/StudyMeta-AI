import type {
  DifficultyLevel,
  ExplanationDepth,
  NoteMode,
  QuizQuestion,
  SummaryLength,
  TutorLanguage,
  TutorMode,
} from '../types/study';

export class AiClientError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  aborted: boolean;

  constructor(
    message: string,
    options?: { status?: number; code?: string; retryable?: boolean; aborted?: boolean }
  ) {
    super(message);
    this.name = 'AiClientError';
    this.status = options?.status ?? 500;
    this.code = options?.code ?? 'AI_REQUEST_FAILED';
    this.retryable = options?.retryable ?? false;
    this.aborted = options?.aborted ?? false;
  }
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof AiClientError) return err.aborted;
  const e = err as { name?: string; code?: string };
  return e.name === 'AbortError' || e.code === 'REQUEST_ABORTED';
}

// Tracks active in-flight channels to prevent accidental duplicate rapid submissions
const activeChannels = new Set<string>();

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(
      new AiClientError('Generation was stopped.', { status: 499, code: 'REQUEST_ABORTED', aborted: true })
    );
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        new AiClientError('Generation was stopped.', { status: 499, code: 'REQUEST_ABORTED', aborted: true })
      );
    };
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function postJson<T>(
  url: string,
  body: unknown,
  options?: { signal?: AbortSignal; channel?: string; maxRetries?: number }
): Promise<T> {
  const channel = options?.channel;
  if (channel && activeChannels.has(channel)) {
    throw new AiClientError('A request is already in progress. Please wait or stop it first.', {
      status: 409,
      code: 'DUPLICATE_REQUEST',
      retryable: false,
    });
  }

  if (channel) activeChannels.add(channel);

  const maxRetries = options?.maxRetries ?? 1;
  const signal = options?.signal;

  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) {
        throw new AiClientError('Generation was stopped.', {
          status: 499,
          code: 'REQUEST_ABORTED',
          aborted: true,
        });
      }

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          const message =
            typeof data?.error === 'string' && data.error.trim()
              ? data.error
              : response.status === 429
              ? 'Rate limit reached. Please wait a few seconds and retry.'
              : `Request failed with status ${response.status}.`;
          const code = typeof data?.code === 'string' ? data.code : 'AI_REQUEST_FAILED';
          const retryable =
            Boolean(data?.retryable) ||
            response.status === 502 ||
            response.status === 503 ||
            response.status === 504;

          // Only auto-retry transient gateway/upstream failures once on the client (server handles 429 backoff)
          if (attempt < maxRetries && (response.status === 502 || response.status === 503 || response.status === 504)) {
            await sleepAbortable(700 * (attempt + 1), signal);
            continue;
          }

          throw new AiClientError(message, {
            status: response.status,
            code,
            retryable,
            aborted: response.status === 499,
          });
        }

        return data as T;
      } catch (err) {
        if (err instanceof AiClientError) {
          throw err;
        }
        if ((err as { name?: string })?.name === 'AbortError' || signal?.aborted) {
          throw new AiClientError('Generation was stopped.', {
            status: 499,
            code: 'REQUEST_ABORTED',
            aborted: true,
          });
        }
        if (attempt < maxRetries) {
          await sleepAbortable(700 * (attempt + 1), signal);
          continue;
        }
        throw new AiClientError(
          'Network error while contacting StudyMate AI server. Check your connection and try again.',
          { status: 0, code: 'NETWORK_ERROR', retryable: true }
        );
      }
    }

    throw new AiClientError('Unable to complete AI request right now.', { retryable: true });
  } finally {
    if (channel) activeChannels.delete(channel);
  }
}

export async function askAiTutor(
  params: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    language: TutorLanguage;
    subject: string;
    depth: ExplanationDepth;
    mode?: TutorMode;
  },
  options?: { signal?: AbortSignal }
): Promise<{ reply: string; followUps: string[]; model?: string }> {
  return postJson('/api/ai/tutor', params, {
    signal: options?.signal,
    channel: 'tutor',
    maxRetries: 1,
  });
}

export async function askPdfQuestion(
  params: {
    question: string;
    documentTitle: string;
    documentText?: string;
    pdfBase64?: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
  },
  options?: { signal?: AbortSignal }
): Promise<{ reply: string; citedPages: number[]; model?: string }> {
  return postJson('/api/ai/pdf-qa', params, {
    signal: options?.signal,
    channel: 'pdf-qa',
    maxRetries: 1,
  });
}

export async function fetchPdfSuggestedQuestions(
  params: {
    documentTitle: string;
    documentText?: string;
    pdfBase64?: string;
  },
  options?: { signal?: AbortSignal }
): Promise<{ questions: string[]; model?: string }> {
  return postJson('/api/ai/pdf-suggest', params, {
    signal: options?.signal,
    channel: 'pdf-suggest',
    maxRetries: 1,
  });
}

export async function generateSmartNote(
  params: {
    mode: NoteMode;
    subject: string;
    summaryLength: SummaryLength;
    inputText: string;
  },
  options?: { signal?: AbortSignal }
): Promise<{
  note: {
    title: string;
    summary: string;
    highlightedConcepts?: string[];
    keyTakeaways: string[];
    sections: Array<{ heading: string; body: string }>;
    glossary?: Array<{ term: string; definition: string }>;
  };
}> {
  return postJson('/api/ai/notes', params, {
    signal: options?.signal,
    channel: 'notes',
    maxRetries: 1,
  });
}

export async function generateQuizWithAi(
  params: {
    subject: string;
    topic: string;
    difficulty: DifficultyLevel;
    count: number;
  },
  options?: { signal?: AbortSignal }
): Promise<{
  quizTitle: string;
  questions: Array<Omit<QuizQuestion, 'id'>>;
}> {
  return postJson('/api/ai/quiz', params, {
    signal: options?.signal,
    channel: 'quiz',
    maxRetries: 1,
  });
}

export async function generateFlashcardsWithAi(
  params: {
    subject: string;
    topic: string;
    count: number;
  },
  options?: { signal?: AbortSignal }
): Promise<{
  deckTitle: string;
  cards: Array<{ question: string; answer: string; hint: string }>;
}> {
  return postJson('/api/ai/flashcards', params, {
    signal: options?.signal,
    channel: 'flashcards',
    maxRetries: 1,
  });
}
