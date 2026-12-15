import test from 'node:test';
import assert from 'node:assert/strict';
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
} from './aiHelpers';

test('trimConversationHistory enforces turn limit and character budget', () => {
  const history = Array.from({ length: 14 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `Turn ${i + 1}: ` + 'x'.repeat(300),
  }));

  const trimmed = trimConversationHistory(history, 6, 1000, 350);
  assert.ok(trimmed.length <= 6);
  assert.ok(trimmed.length >= 2);
  // Keeps the most recent turn
  assert.ok(trimmed[trimmed.length - 1].content.startsWith('Turn 14:'));
  const totalChars = trimmed.reduce((sum, item) => sum + item.content.length, 0);
  assert.ok(totalChars <= 1000);
});

test('retrieveRelevantDocumentChunks picks matching pages and respects explicit page numbers', () => {
  const doc = [
    '--- PAGE 1 ---',
    'Introduction to thermodynamics and system boundaries. ' + 'filler '.repeat(200),
    '--- PAGE 2 ---',
    'First Law of Thermodynamics: delta U equals Q minus W. ' + 'filler '.repeat(200),
    '--- PAGE 3 ---',
    'Carnot engine efficiency formula eta = 1 - Tc / Th and entropy cycles. ' + 'filler '.repeat(200),
    '--- PAGE 4 ---',
    'Boltzmann statistical entropy S = kB ln W and microstates. ' + 'filler '.repeat(200),
  ].join('\n');

  const result = retrieveRelevantDocumentChunks(doc, 'How is Carnot engine efficiency calculated?', 2, 4000);
  assert.equal(result.totalPages, 4);
  assert.ok(result.selectedPages.includes(3));
  assert.ok(result.contextText.includes('[Page 3]'));

  const pageRefResult = retrieveRelevantDocumentChunks(doc, 'Explain page 4 concept', 2, 4000);
  assert.ok(pageRefResult.selectedPages.includes(4));
});

test('isRetryableAiError retries transient 429/503/network errors but never 400/403/AbortError', () => {
  assert.equal(isRetryableAiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }), true);
  assert.equal(isRetryableAiError({ status: 503, message: 'Service unavailable' }), true);
  assert.equal(isRetryableAiError({ message: 'fetch failed due to network timeout' }), true);

  assert.equal(isRetryableAiError({ status: 400, message: 'INVALID_ARGUMENT' }), false);
  assert.equal(isRetryableAiError({ status: 403, message: 'PERMISSION_DENIED' }), false);
  assert.equal(isRetryableAiError({ name: 'AbortError', message: 'The operation was aborted' }), false);
  assert.equal(isRetryableAiError({ code: 'MISSING_API_KEY', message: 'Missing key' }), false);
});

test('computeBackoffDelayMs scales exponentially and respects max bound', () => {
  const d0 = computeBackoffDelayMs(0, 500, 3000, 0);
  const d1 = computeBackoffDelayMs(1, 500, 3000, 0);
  const d4 = computeBackoffDelayMs(4, 500, 3000, 0);
  assert.equal(d0, 500);
  assert.equal(d1, 1000);
  assert.equal(d4, 3000);
});

test('safeParseJson handles raw JSON and markdown-fenced JSON', () => {
  assert.deepEqual(safeParseJson('{"reply":"ok"}'), { reply: 'ok' });
  assert.deepEqual(safeParseJson('```json\n{"reply":"fenced"}\n```'), { reply: 'fenced' });
  assert.equal(safeParseJson('not valid json'), null);
});

test('payload validators reject malformed outputs and sanitize valid outputs', () => {
  assert.equal(validateTutorPayload({ reply: '   ', followUps: [] }), null);
  const validTutor = validateTutorPayload({
    reply: '## Concept\nClear explanation.',
    followUps: ['Q1', 'Q1', 'Q2', 'Q3', 'Q4'],
  });
  assert.deepEqual(validTutor, {
    reply: '## Concept\nClear explanation.',
    followUps: ['Q1', 'Q2', 'Q3'],
  });

  const validPdf = validatePdfQaPayload({
    reply: 'See [Page 2].',
    citedPages: [3, 2, 2, -1, 0, 'invalid'],
  });
  assert.deepEqual(validPdf, { reply: 'See [Page 2].', citedPages: [2, 3] });

  const validQuiz = validateQuizPayload(
    {
      quizTitle: 'Physics Quiz',
      questions: [
        {
          question: 'Unit of force?',
          options: ['Newton', 'Joule', 'Watt', 'Pascal'],
          correctIndex: 0,
          explanation: 'SI unit of force is Newton.',
        },
        {
          question: 'Broken question with 2 options',
          options: ['A', 'B'],
          correctIndex: 0,
          explanation: 'Invalid',
        },
      ],
    },
    'Fallback',
    5
  );
  assert.equal(validQuiz?.questions.length, 1);

  const validNotes = validateNotesPayload(
    {
      title: 'Thermodynamics',
      summary: 'Energy conservation summary.',
      highlightedConcepts: ['Entropy', 'Carnot Cycle'],
      keyTakeaways: ['Energy is conserved'],
      sections: [{ heading: 'First Law', body: 'Delta U = Q - W' }],
      glossary: [{ term: 'Entropy', definition: 'Disorder measure' }],
    },
    'Physics'
  );
  assert.equal(validNotes?.title, 'Thermodynamics');

  const validCards = validateFlashcardsPayload(
    {
      deckTitle: 'Cell Bio',
      cards: [{ question: 'Powerhouse?', answer: 'Mitochondria', hint: 'Produces ATP' }],
    },
    'Fallback Deck',
    6
  );
  assert.equal(validCards?.cards.length, 1);
});
