import { GoogleGenAI } from '@google/genai';
import type {
  DifficultyLevel,
  ExplanationDepth,
  NoteMode,
  SummaryLength,
  TutorLanguage,
  TutorMode,
} from '../types/study.ts';
import {
  computeBackoffDelayMs,
  isRetryableAiError,
  retrieveRelevantDocumentChunks,
  safeParseJson,
  trimConversationHistory,
  validateFlashcardsPayload,
  validateNotesPayload,
  validatePdfQaPayload,
  validateQuizPayload,
  validateTutorPayload,
} from '../utils/aiHelpers.ts';
import type {
  ValidatedFlashcardsPayload,
  ValidatedNotePayload,
  ValidatedPdfQaPayload,
  ValidatedQuizPayload,
  ValidatedTutorPayload,
} from '../utils/aiHelpers.ts';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

export class AiServiceError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status = 500, code = 'AI_REQUEST_FAILED', retryable = false) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Please verify GEMINI_API_KEY in Settings > Secrets.',
      503,
      'MISSING_API_KEY',
      false
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  return cachedClient;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

async function executeWithRetry<T>(
  operation: () => Promise<T>,
  options?: { maxRetries?: number; signal?: AbortSignal }
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  const signal = options?.signal;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false);
    }

    try {
      return await raceWithAbort(operation(), signal);
    } catch (err) {
      if (signal?.aborted || (err instanceof AiServiceError && err.code === 'REQUEST_ABORTED')) {
        throw new AiServiceError('Request cancelled by user.', 499, 'REQUEST_ABORTED', false);
      }
      if (attempt < maxRetries && isRetryableAiError(err)) {
        const delayMs = computeBackoffDelayMs(attempt);
        await sleepWithAbort(delayMs, signal);
        continue;
      }
      throw err;
    }
  }

  throw new AiServiceError('Gemini AI request failed after retries.', 503, 'AI_REQUEST_FAILED', true);
}

export function formatGeminiError(err: unknown): {
  status: number;
  message: string;
  code: string;
  retryable: boolean;
} {
  if (err instanceof AiServiceError) {
    return {
      status: err.status,
      message: err.message,
      code: err.code,
      retryable: err.retryable,
    };
  }

  const error = err as { status?: number; statusCode?: number; code?: string; message?: string; name?: string };
  const rawMessage = error?.message || 'An unexpected error occurred while contacting Gemini AI.';
  const status = error?.status || error?.statusCode || 500;

  if (error?.name === 'AbortError' || error?.code === 'REQUEST_ABORTED') {
    return {
      status: 499,
      message: 'Generation was stopped.',
      code: 'REQUEST_ABORTED',
      retryable: false,
    };
  }

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    status === 401 ||
    status === 403
  ) {
    return {
      status: 403,
      message:
        'Your Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      code: 'API_KEY_INVALID',
      retryable: false,
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached. Please wait a few seconds and try again, or check your quota in Settings > Secrets.',
      code: 'RATE_LIMITED',
      retryable: true,
    };
  }

  if (status >= 500 || rawMessage.toLowerCase().includes('fetch failed') || rawMessage.toLowerCase().includes('timeout')) {
    return {
      status: 503,
      message: 'Gemini AI is temporarily busy or unreachable. Please retry in a moment.',
      code: 'UPSTREAM_UNAVAILABLE',
      retryable: true,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
    code: error?.code || 'AI_REQUEST_FAILED',
    retryable: false,
  };
}

function getLanguageDirective(language: TutorLanguage): string {
  switch (language) {
    case 'Hindi':
      return 'Respond clearly in natural, student-friendly Hindi (Devanagari script). Keep core academic/technical terms in brackets alongside simple Hindi explanations so students can write exams confidently.';
    case 'Hinglish':
      return 'Respond clearly in natural, conversational Hinglish (Hindi written in Roman/Latin script mixed naturally with standard English academic & technical terms — e.g. "Entropy ka matlab hota hai disorder ya randomness..."). Keep explanations warm, structured, and easy for Indian school & college students to read quickly.';
    case 'Bengali':
      return 'Respond clearly in natural, student-friendly Bengali (বাংলা script). Keep key academic terms in brackets alongside simple Bengali explanations so students grasp them easily.';
    default:
      return 'Respond in clear, encouraging, student-friendly English. Break complex ideas into intuitive building blocks and relatable real-world analogies.';
  }
}

function getTutorModeDirective(mode: TutorMode): string {
  switch (mode) {
    case 'beginner':
      return 'TEACHING MODE — Explain Like I\'m a Beginner: Start from absolute zero prerequisites. Use a simple everyday analogy first, avoid heavy jargon until explained, and walk step-by-step so a first-time learner feels confident.';
    case 'exam':
      return 'TEACHING MODE — Exam Preparation: Structure the explanation for maximum exam marks — clear definition, key formula/law, high-yield points examiners look for, a model exam-style solved question, and Common Mistakes to Avoid.';
    case 'programming':
      return 'TEACHING MODE — Programming Tutor: Explain the intuition and algorithm logic first, provide clean well-commented fenced code blocks (```language), trace a dry-run example line by line, state Time & Space complexity, and highlight common bugs/edge cases.';
    case 'math':
      return 'TEACHING MODE — Mathematics Tutor: Identify what is given and what to find, state the exact formula or theorem, show every algebraic/calculus step cleanly on separate lines, verify the final answer, and highlight common calculation mistakes.';
    case 'revision':
      return 'TEACHING MODE — Quick Revision: Deliver high-density rapid revision notes — 1-line core takeaway, crisp bullet points, must-remember formulas/rules, a quick memory hook, and 2 common traps.';
    default:
      return 'TEACHING MODE — Expert Personal Teacher: Teach like a patient, experienced professor. Build from basics to insight, break hard problems into numbered steps, include a practical real-world example or worked calculation, and close with a brief "Common Mistakes to Avoid" section.';
  }
}

function getDepthDirective(depth: ExplanationDepth): string {
  switch (depth) {
    case 'Concise':
      return 'Length target: Concise and scannable (roughly 140–220 words), focusing on core steps without fluff.';
    case 'Detailed':
      return 'Length target: Thorough, comprehensive walkthrough with complete derivations, worked example, and deep intuition.';
    default:
      return 'Length target: Balanced clarity and depth — clear overview, numbered step-by-step breakdown, one worked example/analogy, and common mistakes.';
  }
}

export async function runTutorInteraction(params: {
  message: string;
  history?: unknown;
  language?: TutorLanguage;
  subject?: string;
  depth?: ExplanationDepth;
  mode?: TutorMode;
  signal?: AbortSignal;
}): Promise<ValidatedTutorPayload & { model: string }> {
  const cleanedMessage = params.message.trim();
  if (!cleanedMessage) {
    throw new AiServiceError('Please enter a question or topic for the AI Tutor.', 400, 'VALIDATION_ERROR');
  }

  const language: TutorLanguage =
    params.language === 'Hindi' || params.language === 'Hinglish' || params.language === 'Bengali'
      ? params.language
      : 'English';
  const depth: ExplanationDepth =
    params.depth === 'Concise' || params.depth === 'Detailed' ? params.depth : 'Balanced';
  const mode: TutorMode =
    params.mode === 'beginner' ||
    params.mode === 'exam' ||
    params.mode === 'programming' ||
    params.mode === 'math' ||
    params.mode === 'revision'
      ? params.mode
      : 'standard';
  const subject = typeof params.subject === 'string' && params.subject.trim() ? params.subject.trim() : 'General';

  const trimmedHistory = trimConversationHistory(params.history, 10, 6500, 1300);

  const systemInstruction = [
    'You are StudyMate AI Tutor, an experienced, patient personal academic teacher for school and college students.',
    `Active Subject Focus: ${subject}.`,
    getLanguageDirective(language),
    getTutorModeDirective(mode),
    getDepthDirective(depth),
    'Student Input Resilience: Gracefully understand spelling mistakes, informal phrasing, typos, and incomplete questions. If a question is slightly ambiguous, briefly state your helpful assumption and answer clearly.',
    'Pedagogical Quality: Break complicated problems into numbered steps, explain formulas and calculations transparently, give practical real-world examples, and include a concise "Common Mistakes to Avoid" callout when relevant.',
    'Formatting: Use clean Markdown with headings (##), bold key terms, numbered steps, bullet lists, and fenced code blocks (```python, ```cpp, ```js, etc.) for code or algorithms.',
    `Follow-ups: Return exactly 3 concise, relevant next questions the student can ask in ${language}.`,
  ].join('\n');

  const historyBlock =
    trimmedHistory.length > 0
      ? [
          'Recent Conversation Context:',
          ...trimmedHistory.map(
            (turn) => `${turn.role === 'assistant' ? 'Teacher' : 'Student'}: ${turn.content}`
          ),
          '',
          `Current Student Question:\n${cleanedMessage}`,
        ].join('\n')
      : cleanedMessage;

  const ai = getGeminiClient();

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: historyBlock,
        system_instruction: systemInstruction,
        store: false,
        generation_config: {
          thinking_level: mode === 'math' || mode === 'programming' ? 'high' : 'medium',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description:
                  'Complete Markdown-formatted teacher explanation with clear headings, steps, formulas/code where needed, and common mistakes.',
              },
              followUps: {
                type: 'array',
                items: { type: 'string' },
                description: '3 concise follow-up questions in the exact same language as the reply.',
              },
            },
            required: ['reply', 'followUps'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson(interaction.output_text);
  const validated = validateTutorPayload(parsed);

  if (!validated) {
    throw new AiServiceError(
      'Gemini returned an incomplete response. Please try asking again.',
      502,
      'INVALID_AI_RESPONSE',
      true
    );
  }

  return { ...validated, model: GEMINI_MODEL };
}

export async function runPdfQaInteraction(params: {
  question: string;
  documentTitle?: string;
  documentText?: string;
  pdfBase64?: string;
  history?: unknown;
  signal?: AbortSignal;
}): Promise<ValidatedPdfQaPayload & { model: string }> {
  const cleanedQuestion = params.question.trim();
  if (!cleanedQuestion) {
    throw new AiServiceError('Please enter a question about the document.', 400, 'VALIDATION_ERROR');
  }

  const hasPdf = Boolean(params.pdfBase64 && typeof params.pdfBase64 === 'string' && params.pdfBase64.trim());
  const hasText = Boolean(params.documentText && typeof params.documentText === 'string' && params.documentText.trim());

  if (!hasPdf && !hasText) {
    throw new AiServiceError(
      'No document content provided. Please select or upload a document first.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const documentTitle =
    typeof params.documentTitle === 'string' && params.documentTitle.trim()
      ? params.documentTitle.trim()
      : 'Study Document';

  const trimmedHistory = trimConversationHistory(params.history, 6, 3000, 750);
  const priorContext =
    trimmedHistory.length > 0
      ? '\n\nPrevious Document Q&A:\n' +
        trimmedHistory
          .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Student'}: ${m.content}`)
          .join('\n')
      : '';

  const systemInstruction = [
    'You are StudyMate AI Document Assistant.',
    'Answer student questions strictly using the provided study document or PDF.',
    'Always cite exact 1-based page numbers inline like [Page 1], [Page 2] and populate citedPages with those integers.',
    'If the answer cannot be found in the uploaded document, clearly state that the document does not contain that information rather than guessing or inventing facts, and return an empty citedPages array.',
    'Format answers cleanly with Markdown headings or bullet points for easy studying.',
  ].join('\n');

  const ai = getGeminiClient();

  let inputPayload:
    | string
    | Array<
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      >;

  if (hasPdf && params.pdfBase64) {
    const cleanedBase64 = params.pdfBase64.includes(',')
      ? params.pdfBase64.split(',')[1]
      : params.pdfBase64;
    inputPayload = [
      {
        type: 'document',
        mime_type: 'application/pdf',
        data: cleanedBase64,
      },
      {
        type: 'text',
        text: `Document Title: ${documentTitle}${priorContext}\n\nStudent Question: ${cleanedQuestion}`,
      },
    ];
  } else {
    const retrieved = retrieveRelevantDocumentChunks(
      String(params.documentText || ''),
      cleanedQuestion,
      6,
      24000
    );
    inputPayload = [
      `Document Title: ${documentTitle} (Retrieved ${retrieved.selectedPages.length} of ${retrieved.totalPages} pages)`,
      '',
      'Relevant Document Excerpts:',
      retrieved.contextText,
      priorContext,
      '',
      `Student Question: ${cleanedQuestion}`,
    ].join('\n');
  }

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputPayload,
        system_instruction: systemInstruction,
        store: false,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: 'Clear Markdown answer grounded in the document with inline [Page X] citations.',
              },
              citedPages: {
                type: 'array',
                items: { type: 'integer' },
                description: '1-based page numbers cited in the answer.',
              },
            },
            required: ['reply', 'citedPages'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson(interaction.output_text);
  const validated = validatePdfQaPayload(parsed);

  if (!validated) {
    throw new AiServiceError(
      'Gemini returned an empty answer for this document. Please try asking again.',
      502,
      'INVALID_AI_RESPONSE',
      true
    );
  }

  return { ...validated, model: GEMINI_MODEL };
}

export async function runPdfSuggestInteraction(params: {
  documentTitle?: string;
  documentText?: string;
  pdfBase64?: string;
  signal?: AbortSignal;
}): Promise<{ questions: string[]; model: string }> {
  const hasPdf = Boolean(params.pdfBase64 && typeof params.pdfBase64 === 'string' && params.pdfBase64.trim());
  const hasText = Boolean(params.documentText && typeof params.documentText === 'string' && params.documentText.trim());

  if (!hasPdf && !hasText) {
    throw new AiServiceError('Document content is required to suggest questions.', 400, 'VALIDATION_ERROR');
  }

  const documentTitle =
    typeof params.documentTitle === 'string' && params.documentTitle.trim()
      ? params.documentTitle.trim()
      : 'Study Document';

  const ai = getGeminiClient();

  const inputPayload =
    hasPdf && params.pdfBase64
      ? [
          {
            type: 'document' as const,
            mime_type: 'application/pdf',
            data: params.pdfBase64.includes(',') ? params.pdfBase64.split(',')[1] : params.pdfBase64,
          },
          {
            type: 'text' as const,
            text: `Generate 4 insightful, exam-relevant study questions a student should ask about "${documentTitle}".`,
          },
        ]
      : `Document Title: ${documentTitle}\n\n${retrieveRelevantDocumentChunks(String(params.documentText || ''), 'summarize main points', 4, 14000).contextText}\n\nGenerate 4 insightful, exam-relevant study questions a student should ask about this document.`;

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputPayload,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: { type: 'string' },
                description: '4 concise, specific questions about the document.',
              },
            },
            required: ['questions'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson<{ questions?: unknown }>(interaction.output_text);
  const questions = Array.isArray(parsed?.questions)
    ? parsed.questions
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .map((q) => q.trim())
        .slice(0, 4)
    : [];

  return { questions, model: GEMINI_MODEL };
}

export async function runSmartNotesInteraction(params: {
  mode?: NoteMode;
  subject?: string;
  summaryLength?: SummaryLength;
  inputText: string;
  signal?: AbortSignal;
}): Promise<{ note: ValidatedNotePayload; model: string }> {
  const cleanedInput = params.inputText.trim();
  if (!cleanedInput) {
    throw new AiServiceError('Please paste text or enter a topic to generate smart notes.', 400, 'VALIDATION_ERROR');
  }

  const subject = typeof params.subject === 'string' && params.subject.trim() ? params.subject.trim() : 'General';
  const mode: NoteMode =
    params.mode === 'summarize' || params.mode === 'simplify' || params.mode === 'revision'
      ? params.mode
      : 'generate';
  const summaryLength: SummaryLength = params.summaryLength === 'short' ? 'short' : 'detailed';

  const modeInstructions: Record<NoteMode, string> = {
    generate:
      'Create well-structured, comprehensive study notes with clear headings, formulas, and bullet points from the provided topic or source material.',
    summarize:
      'Condense this lengthy chapter or passage into a clear summary preserving every high-yield fact and definition.',
    simplify:
      'Rewrite complicated academic explanations into plain, everyday language with intuitive analogies suitable for a beginner.',
    revision:
      'Produce rapid-fire exam revision notes highlighting formulas, definitions, high-yield exam points, and memory hooks.',
  };

  const lengthDirective =
    summaryLength === 'short'
      ? 'Keep the summary ultra-concise (1-2 sentences) and produce 2 tight sections with crisp bullet takeaways.'
      : 'Produce a thorough, detailed summary (3-4 sentences) and 3-4 comprehensive study sections with worked examples.';

  const prompt = [
    `Subject: ${subject}`,
    `Task Mode: ${mode}`,
    `Summary Depth: ${summaryLength}`,
    `Instruction: ${modeInstructions[mode]} ${lengthDirective}`,
    'Wrap especially important exam concepts inside double equals like ==Concept Name== inside section bodies, and list the top 4-6 highlightedConcepts.',
    `Source Material / Topic:\n${cleanedInput.slice(0, 28000)}`,
  ].join('\n\n');

  const ai = getGeminiClient();

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction:
          'You are StudyMate AI Notes Architect. Produce accurate, clean, exam-ready structured study notes in strict JSON matching the schema.',
        store: false,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Clear, concise note title.' },
              summary: { type: 'string', description: 'Overview tailored to short or detailed setting.' },
              highlightedConcepts: {
                type: 'array',
                items: { type: 'string' },
                description: '4 to 6 most important exam concepts or formulas.',
              },
              keyTakeaways: {
                type: 'array',
                items: { type: 'string' },
                description: '4 to 6 crisp bullet takeaways.',
              },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    body: { type: 'string' },
                  },
                  required: ['heading', 'body'],
                },
                description: 'Structured study sections.',
              },
              glossary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    definition: { type: 'string' },
                  },
                  required: ['term', 'definition'],
                },
                description: '3 to 5 essential terms and definitions.',
              },
            },
            required: ['title', 'summary', 'highlightedConcepts', 'keyTakeaways', 'sections', 'glossary'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson(interaction.output_text);
  const validated = validateNotesPayload(parsed, subject);
  if (!validated) {
    throw new AiServiceError(
      'Gemini returned malformed notes. Please try generating again.',
      502,
      'INVALID_AI_RESPONSE',
      true
    );
  }

  return { note: validated, model: GEMINI_MODEL };
}

export async function runQuizInteraction(params: {
  subject?: string;
  topic: string;
  difficulty?: DifficultyLevel;
  count?: number;
  signal?: AbortSignal;
}): Promise<ValidatedQuizPayload & { model: string }> {
  const cleanedTopic = params.topic.trim();
  if (!cleanedTopic) {
    throw new AiServiceError('Please specify a topic to generate quiz questions.', 400, 'VALIDATION_ERROR');
  }

  const subject = typeof params.subject === 'string' && params.subject.trim() ? params.subject.trim() : 'Physics';
  const difficulty: DifficultyLevel =
    params.difficulty === 'Easy' || params.difficulty === 'Hard' ? params.difficulty : 'Medium';
  const safeCount = Math.max(3, Math.min(15, Number(params.count) || 5));

  const ai = getGeminiClient();

  const prompt = `Create a ${difficulty} difficulty multiple-choice quiz with exactly ${safeCount} questions for the subject "${subject}" on the topic "${cleanedTopic}". Each question must have exactly 4 distinct options, one unambiguous zero-based correctIndex (0-3), and a clear educational explanation of why the correct option is right.`;

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction:
          'You are StudyMate AI Exam Coach. Create accurate, unambiguous multiple-choice questions with 4 distinct options and crisp teaching explanations.',
        store: false,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              quizTitle: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Exactly 4 distinct answer choices.',
                    },
                    correctIndex: {
                      type: 'integer',
                      description: 'Zero-based index (0 to 3) of the correct option.',
                    },
                    explanation: {
                      type: 'string',
                      description: 'Clear educational explanation of the correct answer.',
                    },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['quizTitle', 'questions'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson(interaction.output_text);
  const validated = validateQuizPayload(parsed, `${subject}: ${cleanedTopic}`, safeCount);
  if (!validated) {
    throw new AiServiceError(
      'Gemini could not generate valid quiz questions. Try refining the topic and retrying.',
      502,
      'INVALID_AI_RESPONSE',
      true
    );
  }

  return { ...validated, model: GEMINI_MODEL };
}

export async function runFlashcardsInteraction(params: {
  subject?: string;
  topic: string;
  count?: number;
  signal?: AbortSignal;
}): Promise<ValidatedFlashcardsPayload & { model: string }> {
  const cleanedTopic = params.topic.trim();
  if (!cleanedTopic) {
    throw new AiServiceError('Please enter a topic to generate flashcards.', 400, 'VALIDATION_ERROR');
  }

  const subject = typeof params.subject === 'string' && params.subject.trim() ? params.subject.trim() : 'Biology';
  const safeCount = Math.max(3, Math.min(12, Number(params.count) || 6));

  const ai = getGeminiClient();

  const prompt = `Generate ${safeCount} high-yield active-recall study flashcards for "${subject}" focusing on "${cleanedTopic}". Each flashcard must have a clear question on the front, a concise accurate answer on the back, and a brief helpful memory hint.`;

  const interaction = await executeWithRetry(
    () =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction:
          'You are StudyMate AI Active-Recall Coach. Create crisp, accurate study flashcards optimized for spaced repetition.',
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              deckTitle: { type: 'string' },
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    answer: { type: 'string' },
                    hint: { type: 'string' },
                  },
                  required: ['question', 'answer', 'hint'],
                },
              },
            },
            required: ['deckTitle', 'cards'],
          },
        },
      }),
    { maxRetries: 2, signal: params.signal }
  );

  const parsed = safeParseJson(interaction.output_text);
  const validated = validateFlashcardsPayload(parsed, `${cleanedTopic} Essentials`, safeCount);
  if (!validated) {
    throw new AiServiceError(
      'Gemini could not generate flashcards for that topic. Please try again.',
      502,
      'INVALID_AI_RESPONSE',
      true
    );
  }

  return { ...validated, model: GEMINI_MODEL };
}
