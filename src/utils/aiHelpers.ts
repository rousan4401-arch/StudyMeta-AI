export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface DocumentChunk {
  pageNumber: number;
  text: string;
  score: number;
}

export interface ValidatedTutorPayload {
  reply: string;
  followUps: string[];
}

export interface ValidatedPdfQaPayload {
  reply: string;
  citedPages: number[];
}

export interface ValidatedNotePayload {
  title: string;
  summary: string;
  highlightedConcepts: string[];
  keyTakeaways: string[];
  sections: Array<{ heading: string; body: string }>;
  glossary: Array<{ term: string; definition: string }>;
}

export interface ValidatedQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ValidatedQuizPayload {
  quizTitle: string;
  questions: ValidatedQuizQuestion[];
}

export interface ValidatedFlashcardItem {
  question: string;
  answer: string;
  hint: string;
}

export interface ValidatedFlashcardsPayload {
  deckTitle: string;
  cards: ValidatedFlashcardItem[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'what', 'when', 'where',
  'which', 'who', 'why', 'how', 'are', 'was', 'were', 'been', 'have', 'has',
  'had', 'does', 'did', 'can', 'could', 'would', 'should', 'about', 'into',
  'your', 'their', 'there', 'they', 'them', 'then', 'than', 'also', 'just',
  'only', 'some', 'more', 'most', 'very', 'explain', 'tell', 'give', 'please',
  'document', 'page', 'pages', 'pdf', 'chapter', 'notes', 'study',
]);

/**
 * Trims conversation history to the most recent turns within a strict character budget
 * to keep token usage predictable while preserving recent conversational context.
 */
export function trimConversationHistory(
  rawHistory: unknown,
  maxTurns = 10,
  maxTotalChars = 7000,
  maxTurnChars = 1400
): ChatTurn[] {
  if (!Array.isArray(rawHistory) || maxTurns <= 0 || maxTotalChars <= 0) {
    return [];
  }

  const normalized: ChatTurn[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { role?: unknown; content?: unknown };
    if (typeof candidate.content !== 'string') continue;
    const cleaned = candidate.content.trim();
    if (!cleaned) continue;
    const role: 'user' | 'assistant' = candidate.role === 'assistant' ? 'assistant' : 'user';
    const clipped =
      cleaned.length > maxTurnChars
        ? `${cleaned.slice(0, maxTurnChars).trimEnd()}...`
        : cleaned;
    normalized.push({ role, content: clipped });
  }

  const recentSlice = normalized.slice(-maxTurns);
  const selected: ChatTurn[] = [];
  let charCount = 0;

  for (let i = recentSlice.length - 1; i >= 0; i--) {
    const turn = recentSlice[i];
    if (charCount + turn.content.length > maxTotalChars && selected.length > 0) {
      break;
    }
    selected.unshift(turn);
    charCount += turn.content.length;
  }

  return selected;
}

/**
 * Splits a text document into page-numbered chunks and retrieves the most relevant pages
 * for a student's question, optimizing token usage on long study documents.
 */
export function retrieveRelevantDocumentChunks(
  documentText: string,
  query: string,
  maxChunks = 5,
  maxTotalChars = 22000
): { contextText: string; selectedPages: number[]; totalPages: number } {
  const cleanedDoc = (documentText || '').trim();
  if (!cleanedDoc) {
    return { contextText: '', selectedPages: [], totalPages: 0 };
  }

  // Split by explicit --- PAGE X --- markers when present, otherwise chunk by ~2200 chars
  const pageMarkerRegex = /---\s*PAGE\s+(\d+)\s*---/gi;
  const matches = [...cleanedDoc.matchAll(pageMarkerRegex)];
  const pages: Array<{ pageNumber: number; text: string }> = [];

  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const startIdx = (matches[i].index ?? 0) + matches[i][0].length;
      const endIdx = i + 1 < matches.length ? (matches[i + 1].index ?? cleanedDoc.length) : cleanedDoc.length;
      const pageNumber = Number(matches[i][1]) || i + 1;
      const text = cleanedDoc.slice(startIdx, endIdx).trim();
      if (text) {
        pages.push({ pageNumber, text });
      }
    }
  } else {
    const paragraphs = cleanedDoc.split(/\n{2,}/).filter((p) => p.trim());
    let buffer = '';
    let pageNum = 1;
    for (const para of paragraphs) {
      if (buffer.length + para.length > 2200 && buffer.trim()) {
        pages.push({ pageNumber: pageNum++, text: buffer.trim() });
        buffer = para;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }
    if (buffer.trim()) {
      pages.push({ pageNumber: pageNum, text: buffer.trim() });
    }
  }

  const totalPages = pages.length;
  if (totalPages === 0) {
    return { contextText: '', selectedPages: [], totalPages: 0 };
  }

  // If the entire document fits comfortably in budget, include all pages in order
  if (cleanedDoc.length <= maxTotalChars && totalPages <= maxChunks) {
    return {
      contextText: pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
      selectedPages: pages.map((p) => p.pageNumber),
      totalPages,
    };
  }

  const normalizedQuery = query.toLowerCase();
  const isOverviewQuery =
    /\b(summarize|summary|overview|main points|key takeaways|revision notes|all formulas|entire|whole)\b/i.test(
      normalizedQuery
    );

  const queryTerms = normalizedQuery
    .replace(/[^a-z0-9\u0900-\u097f\u0980-\u09ff\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const scored: DocumentChunk[] = pages.map((p) => {
    const lowerText = p.text.toLowerCase();
    let score = 0;

    // Explicit page reference boost (e.g., "page 3")
    const explicitPageRegex = new RegExp(`\\bpage\\s*${p.pageNumber}\\b`, 'i');
    if (explicitPageRegex.test(query)) {
      score += 50;
    }

    for (const term of queryTerms) {
      if (lowerText.includes(term)) {
        score += 3;
        // Extra weight for multiple occurrences capped per term
        const occurrences = lowerText.split(term).length - 1;
        score += Math.min(occurrences - 1, 4);
      }
    }

    if (isOverviewQuery && p.pageNumber <= 2) {
      score += 2;
    }

    return {
      pageNumber: p.pageNumber,
      text: p.text,
      score,
    };
  });

  const hasKeywordHits = scored.some((c) => c.score > 0);
  let chosen: DocumentChunk[];

  if (hasKeywordHits) {
    chosen = [...scored]
      .sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber)
      .slice(0, maxChunks)
      .sort((a, b) => a.pageNumber - b.pageNumber);
  } else {
    // Fallback to evenly spaced / opening pages for broad questions
    chosen = scored.slice(0, maxChunks);
  }

  const assembled: string[] = [];
  const selectedPages: number[] = [];
  let usedChars = 0;

  for (const chunk of chosen) {
    const block = `[Page ${chunk.pageNumber}]\n${chunk.text}`;
    if (usedChars + block.length > maxTotalChars && assembled.length > 0) {
      const remaining = maxTotalChars - usedChars;
      if (remaining > 400) {
        assembled.push(`${block.slice(0, remaining).trimEnd()}...`);
        selectedPages.push(chunk.pageNumber);
      }
      break;
    }
    assembled.push(block);
    selectedPages.push(chunk.pageNumber);
    usedChars += block.length + 2;
  }

  return {
    contextText: assembled.join('\n\n'),
    selectedPages,
    totalPages,
  };
}

/**
 * Classifies whether an AI upstream error should be retried with backoff.
 * Never retries client validation errors (400), auth/key errors (401/403), or aborted requests.
 */
export function isRetryableAiError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const error = err as {
    name?: string;
    code?: string;
    status?: number;
    statusCode?: number;
    message?: string;
  };

  if (
    error.name === 'AbortError' ||
    error.code === 'ABORT_ERR' ||
    error.code === 'REQUEST_ABORTED' ||
    error.code === 'MISSING_API_KEY' ||
    error.code === 'API_KEY_INVALID'
  ) {
    return false;
  }

  const status = error.status ?? error.statusCode;
  if (typeof status === 'number') {
    if (status === 400 || status === 401 || status === 403 || status === 404 || status === 422) {
      return false;
    }
    if (status === 408 || status === 429 || (status >= 500 && status <= 599)) {
      return true;
    }
  }

  const msg = (error.message || '').toLowerCase();
  if (
    msg.includes('abort') ||
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('invalid_argument')
  ) {
    return false;
  }

  return (
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('network')
  );
}

/**
 * Computes bounded exponential backoff delay in milliseconds with optional jitter.
 */
export function computeBackoffDelayMs(attempt: number, baseMs = 600, maxMs = 4000, jitterRatio = 0.25): number {
  const safeAttempt = Math.max(0, attempt);
  const exp = Math.min(maxMs, baseMs * Math.pow(2, safeAttempt));
  const jitter = Math.floor(exp * jitterRatio * Math.random());
  return Math.min(maxMs, exp + jitter);
}

/**
 * Safely parses JSON from Gemini output_text, stripping accidental markdown code fences if present.
 */
export function safeParseJson<T = Record<string, unknown>>(rawText: string | undefined): T | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function validateTutorPayload(raw: unknown): ValidatedTutorPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { reply?: unknown; followUps?: unknown };
  const reply = typeof obj.reply === 'string' ? obj.reply.trim() : '';
  if (!reply) return null;

  const followUps = Array.isArray(obj.followUps)
    ? Array.from(
        new Set(
          obj.followUps
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .map((q) => q.trim())
        )
      ).slice(0, 3)
    : [];

  return { reply, followUps };
}

export function validatePdfQaPayload(raw: unknown): ValidatedPdfQaPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { reply?: unknown; citedPages?: unknown };
  const reply = typeof obj.reply === 'string' ? obj.reply.trim() : '';
  if (!reply) return null;

  const citedPages = Array.isArray(obj.citedPages)
    ? Array.from(
        new Set<number>(
          obj.citedPages
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 1)
        )
      ).sort((a, b) => a - b)
    : [];

  return { reply, citedPages };
}

export function validateNotesPayload(raw: unknown, fallbackSubject: string): ValidatedNotePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : `${fallbackSubject} Study Notes`;
  const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';

  const sections = Array.isArray(obj.sections)
    ? obj.sections
        .filter((s): s is { heading: string; body: string } => {
          if (!s || typeof s !== 'object') return false;
          const sec = s as { heading?: unknown; body?: unknown };
          return (
            typeof sec.heading === 'string' &&
            sec.heading.trim().length > 0 &&
            typeof sec.body === 'string' &&
            sec.body.trim().length > 0
          );
        })
        .map((s) => ({ heading: s.heading.trim(), body: s.body.trim() }))
    : [];

  if (!summary && sections.length === 0) return null;

  const highlightedConcepts = Array.isArray(obj.highlightedConcepts)
    ? obj.highlightedConcepts
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c) => c.trim())
        .slice(0, 6)
    : [];

  const keyTakeaways = Array.isArray(obj.keyTakeaways)
    ? obj.keyTakeaways
        .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
        .map((k) => k.trim())
        .slice(0, 8)
    : [];

  const glossary = Array.isArray(obj.glossary)
    ? obj.glossary
        .filter((g): g is { term: string; definition: string } => {
          if (!g || typeof g !== 'object') return false;
          const item = g as { term?: unknown; definition?: unknown };
          return (
            typeof item.term === 'string' &&
            item.term.trim().length > 0 &&
            typeof item.definition === 'string' &&
            item.definition.trim().length > 0
          );
        })
        .map((g) => ({ term: g.term.trim(), definition: g.definition.trim() }))
        .slice(0, 8)
    : [];

  return {
    title,
    summary: summary || sections[0]?.body.slice(0, 220) || '',
    highlightedConcepts,
    keyTakeaways,
    sections,
    glossary,
  };
}

export function validateQuizPayload(
  raw: unknown,
  fallbackTitle: string,
  maxCount: number
): ValidatedQuizPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { quizTitle?: unknown; questions?: unknown };
  if (!Array.isArray(obj.questions)) return null;

  const validQuestions: ValidatedQuizQuestion[] = [];
  for (const item of obj.questions) {
    if (!item || typeof item !== 'object') continue;
    const q = item as {
      question?: unknown;
      options?: unknown;
      correctIndex?: unknown;
      explanation?: unknown;
    };
    const question = typeof q.question === 'string' ? q.question.trim() : '';
    const options = Array.isArray(q.options)
      ? q.options
          .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
          .map((o) => o.trim())
      : [];
    const correctIndex = Number(q.correctIndex);
    const explanation =
      typeof q.explanation === 'string' && q.explanation.trim()
        ? q.explanation.trim()
        : 'Review the core definition and steps for this concept.';

    if (
      question &&
      options.length === 4 &&
      Number.isInteger(correctIndex) &&
      correctIndex >= 0 &&
      correctIndex < 4
    ) {
      validQuestions.push({ question, options, correctIndex, explanation });
    }
  }

  if (validQuestions.length === 0) return null;

  return {
    quizTitle:
      typeof obj.quizTitle === 'string' && obj.quizTitle.trim()
        ? obj.quizTitle.trim()
        : fallbackTitle,
    questions: validQuestions.slice(0, maxCount),
  };
}

export function validateFlashcardsPayload(
  raw: unknown,
  fallbackTitle: string,
  maxCount: number
): ValidatedFlashcardsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { deckTitle?: unknown; cards?: unknown };
  if (!Array.isArray(obj.cards)) return null;

  const validCards: ValidatedFlashcardItem[] = [];
  for (const item of obj.cards) {
    if (!item || typeof item !== 'object') continue;
    const c = item as { question?: unknown; answer?: unknown; hint?: unknown };
    const question = typeof c.question === 'string' ? c.question.trim() : '';
    const answer = typeof c.answer === 'string' ? c.answer.trim() : '';
    const hint =
      typeof c.hint === 'string' && c.hint.trim()
        ? c.hint.trim()
        : 'Recall the main definition or formula.';

    if (question && answer) {
      validCards.push({ question, answer, hint });
    }
  }

  if (validCards.length === 0) return null;

  return {
    deckTitle:
      typeof obj.deckTitle === 'string' && obj.deckTitle.trim()
        ? obj.deckTitle.trim()
        : fallbackTitle,
    cards: validCards.slice(0, maxCount),
  };
}
