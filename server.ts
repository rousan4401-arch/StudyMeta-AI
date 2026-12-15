import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  GEMINI_MODEL,
  formatGeminiError,
  isGeminiConfigured,
  runFlashcardsInteraction,
  runPdfQaInteraction,
  runPdfSuggestInteraction,
  runQuizInteraction,
  runSmartNotesInteraction,
  runTutorInteraction,
} from './src/server/geminiService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Attaches an AbortController that aborts if the client disconnects before the response ends.
 */
function attachRequestAbortSignal(res: express.Response): AbortSignal {
  const controller = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  };
  res.on('close', handleClose);
  res.on('finish', () => {
    res.off('close', handleClose);
  });
  return controller.signal;
}

function sendAiError(res: express.Response, err: unknown) {
  if (res.writableEnded || res.headersSent) return;
  const formatted = formatGeminiError(err);
  if (formatted.code === 'REQUEST_ABORTED') {
    res.status(499).end();
    return;
  }
  res.status(formatted.status).json({
    error: formatted.message,
    code: formatted.code,
    retryable: formatted.retryable,
  });
}

async function createServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: isGeminiConfigured(),
      model: GEMINI_MODEL,
    });
  });

  // 1. Expert AI Tutor (English, Hindi, Hinglish, Bengali + 6 Teacher Modes + Multi-turn Context)
  app.post('/api/ai/tutor', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const {
        message = '',
        history = [],
        language = 'English',
        subject = 'General',
        depth = 'Balanced',
        mode = 'standard',
      } = req.body ?? {};

      if (typeof message !== 'string') {
        return res.status(400).json({ error: 'Please enter a valid question for the AI Tutor.', code: 'VALIDATION_ERROR' });
      }

      const result = await runTutorInteraction({
        message,
        history,
        language,
        subject,
        depth,
        mode,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 2. Chat with PDF (Chunked Retrieval for Text Docs + Native PDF Document Input + Page Citations)
  app.post('/api/ai/pdf-qa', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const {
        question = '',
        documentTitle = 'Study Document',
        documentText = '',
        pdfBase64 = '',
        history = [],
      } = req.body ?? {};

      if (typeof question !== 'string') {
        return res.status(400).json({ error: 'Please enter a valid question about the document.', code: 'VALIDATION_ERROR' });
      }

      const result = await runPdfQaInteraction({
        question,
        documentTitle,
        documentText,
        pdfBase64,
        history,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 3. Suggested Questions for Uploaded PDF or Study Doc
  app.post('/api/ai/pdf-suggest', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const { documentTitle = 'Study Document', documentText = '', pdfBase64 = '' } = req.body ?? {};
      const result = await runPdfSuggestInteraction({
        documentTitle,
        documentText,
        pdfBase64,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 4. Smart Notes Generator
  app.post('/api/ai/notes', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const {
        mode = 'generate',
        subject = 'General',
        summaryLength = 'detailed',
        inputText = '',
      } = req.body ?? {};

      if (typeof inputText !== 'string') {
        return res.status(400).json({ error: 'Please paste text or enter a topic to generate smart notes.', code: 'VALIDATION_ERROR' });
      }

      const result = await runSmartNotesInteraction({
        mode,
        subject,
        summaryLength,
        inputText,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 5. Quiz Generator
  app.post('/api/ai/quiz', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const { subject = 'Physics', topic = '', difficulty = 'Medium', count = 5 } = req.body ?? {};

      if (typeof topic !== 'string') {
        return res.status(400).json({ error: 'Please specify a topic to generate quiz questions.', code: 'VALIDATION_ERROR' });
      }

      const result = await runQuizInteraction({
        subject,
        topic,
        difficulty,
        count,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 6. Flashcards Generator
  app.post('/api/ai/flashcards', async (req, res) => {
    const signal = attachRequestAbortSignal(res);
    try {
      const { subject = 'Biology', topic = '', count = 6 } = req.body ?? {};

      if (typeof topic !== 'string') {
        return res.status(400).json({ error: 'Please enter a topic to generate flashcards.', code: 'VALIDATION_ERROR' });
      }

      const result = await runFlashcardsInteraction({
        subject,
        topic,
        count,
        signal,
      });

      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // Vite middleware for dev, static dist for production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://localhost:${PORT}`);
  });
}

createServer();
