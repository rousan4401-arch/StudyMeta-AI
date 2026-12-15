import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  RefreshCw,
  Send,
  Square,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { StudyDocument } from '../types/study';
import { askPdfQuestion, fetchPdfSuggestedQuestions, isAbortError } from '../services/aiClient';
import { splitDocumentIntoPages } from '../utils/studyLogic';
import { RichText } from './RichText';

interface PdfChatViewProps {
  documents: StudyDocument[];
  onUpdateDocuments: (docs: StudyDocument[]) => void;
  onRecordActivity: (title: string, subject: string, meta: string) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

const QUICK_DOC_ACTIONS = [
  {
    label: 'Summarize PDF',
    prompt: 'Summarize the main concepts and key points of this document clearly with page citations.',
  },
  {
    label: 'Revision Notes',
    prompt: 'Create structured exam revision notes from this document with bullet points and page references.',
  },
  {
    label: 'Key Formulas & Terms',
    prompt: 'List the most important definitions, laws, or formulas mentioned in this document with exact page numbers.',
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const PdfChatView: React.FC<PdfChatViewProps> = ({
  documents,
  onUpdateDocuments,
  onRecordActivity,
  onNotify,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id || '');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingProgress, setProcessingProgress] = useState<number | null>(null);
  const [processingLabel, setProcessingLabel] = useState<string>('');
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [isRefreshingQuestions, setIsRefreshingQuestions] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [stoppedNotice, setStoppedNotice] = useState(false);
  const [lastAskedQuestion, setLastAskedQuestion] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const askAbortRef = useRef<AbortController | null>(null);
  const askInFlightRef = useRef(false);

  const activeDoc = documents.find((d) => d.id === selectedDocId) || documents[0];

  const documentPages = useMemo(
    () => (activeDoc ? splitDocumentIntoPages(activeDoc.textContent) : []),
    [activeDoc]
  );

  useEffect(() => {
    return () => {
      askAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
    setStoppedNotice(false);
    setQaError(null);
  }, [activeDoc?.id]);

  const stopAsking = () => {
    if (askAbortRef.current) {
      askAbortRef.current.abort();
      askAbortRef.current = null;
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const file = fileList[0];

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isText =
      file.type.startsWith('text/') ||
      file.name.toLowerCase().endsWith('.txt') ||
      file.name.toLowerCase().endsWith('.md');

    if (!isPdf && !isText) {
      setUploadError('Please upload a PDF (.pdf) or text study file (.txt, .md).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds the 15 MB upload limit. Please select a smaller document.');
      return;
    }

    try {
      setProcessingProgress(25);
      setProcessingLabel(`Reading ${file.name}...`);

      if (isPdf) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setProcessingProgress(Math.min(75, Math.round((ev.loaded / ev.total) * 70) + 15));
            }
          };
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read PDF file.'));
          reader.readAsDataURL(file);
        });

        setProcessingProgress(90);
        setProcessingLabel('Preparing PDF reader & Gemini context...');

        const objectUrl = URL.createObjectURL(file);
        const estimatedPages = Math.max(1, Math.round(file.size / 65000));
        const newDoc: StudyDocument = {
          id: `doc-${Date.now()}`,
          name: file.name,
          subject: 'Uploaded PDF',
          fileSize: formatBytes(file.size),
          pageCount: estimatedPages,
          uploadedAt: 'Just now',
          sourceType: 'uploaded-pdf',
          textContent: '',
          pdfBase64: base64,
          objectUrl,
          suggestedQuestions: [
            'Summarize the main thesis and key takeaways of this PDF with page citations.',
            'List all key definitions, formulas, or concepts introduced in this document.',
            'What are the most likely exam questions based on this material?',
            'Explain the most complex section in simple language.',
          ],
          messages: [
            {
              id: `pdf-init-${Date.now()}`,
              role: 'assistant',
              content: `Indexed **${file.name}** (${formatBytes(file.size)}). Your PDF is ready for page-referenced Gemini AI Q&A.`,
              timestamp: 'Ready',
              citedPages: [1],
            },
          ],
        };

        setProcessingProgress(100);
        setTimeout(() => {
          onUpdateDocuments([newDoc, ...documents]);
          setSelectedDocId(newDoc.id);
          setProcessingProgress(null);
          onRecordActivity(`Uploaded ${file.name}`, 'PDF Study', formatBytes(file.size));
          onNotify?.('Document ready', `${file.name} indexed for AI Q&A.`, 'success');
        }, 220);
      } else {
        const text = await file.text();
        setProcessingProgress(90);
        setProcessingLabel('Splitting pages & indexing text...');

        const pageCount = Math.max(1, Math.ceil(text.length / 2200));
        const newDoc: StudyDocument = {
          id: `doc-${Date.now()}`,
          name: file.name,
          subject: 'Study Document',
          fileSize: formatBytes(file.size),
          pageCount,
          uploadedAt: 'Just now',
          sourceType: 'uploaded-text',
          textContent: text,
          suggestedQuestions: [
            'Summarize this document in 5 crisp bullet points.',
            'Highlight the key terms and definitions.',
            'Create 3 practice questions from this passage.',
          ],
          messages: [
            {
              id: `txt-init-${Date.now()}`,
              role: 'assistant',
              content: `Indexed **${file.name}** (${formatBytes(file.size)}). Ask me anything about this document.`,
              timestamp: 'Ready',
              citedPages: [1],
            },
          ],
        };

        setProcessingProgress(100);
        setTimeout(() => {
          onUpdateDocuments([newDoc, ...documents]);
          setSelectedDocId(newDoc.id);
          setProcessingProgress(null);
          onNotify?.('Document ready', `${file.name} loaded into reader.`, 'success');
        }, 220);
      }
    } catch (err) {
      setProcessingProgress(null);
      setUploadError(err instanceof Error ? err.message : 'Could not process the uploaded file.');
    }
  };

  const handleDeleteDoc = (id: string) => {
    if (selectedDocId === id) {
      stopAsking();
    }
    const remaining = documents.filter((d) => d.id !== id);
    onUpdateDocuments(remaining);
    if (selectedDocId === id) {
      setSelectedDocId(remaining[0]?.id || '');
    }
    onNotify?.('Document removed', 'Removed from your document library.', 'info');
  };

  const handleAsk = async (questionText: string, options?: { retryLast?: boolean }) => {
    const trimmed = questionText.trim();
    if (!trimmed || !activeDoc || isAsking || askInFlightRef.current) return;

    const alreadyAppended =
      Boolean(options?.retryLast) &&
      activeDoc.messages.length > 0 &&
      activeDoc.messages[activeDoc.messages.length - 1].role === 'user' &&
      activeDoc.messages[activeDoc.messages.length - 1].content === trimmed;

    const userMsg = alreadyAppended
      ? null
      : {
          id: `q-${Date.now()}`,
          role: 'user' as const,
          content: trimmed,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

    const priorHistory = activeDoc.messages
      .slice(1, alreadyAppended ? -1 : undefined)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextMessages = userMsg ? [...activeDoc.messages, userMsg] : activeDoc.messages;

    const docsWithUser = documents.map((d) =>
      d.id === activeDoc.id ? { ...d, messages: nextMessages } : d
    );
    onUpdateDocuments(docsWithUser);
    if (!alreadyAppended) setQuestionInput('');
    setQaError(null);
    setStoppedNotice(false);
    setLastAskedQuestion(trimmed);
    setIsAsking(true);
    askInFlightRef.current = true;

    const controller = new AbortController();
    askAbortRef.current = controller;

    try {
      const { reply, citedPages } = await askPdfQuestion(
        {
          question: trimmed,
          documentTitle: activeDoc.name,
          documentText: activeDoc.textContent || undefined,
          pdfBase64: activeDoc.pdfBase64 || undefined,
          history: priorHistory,
        },
        { signal: controller.signal }
      );

      const assistantMsg = {
        id: `ans-${Date.now()}`,
        role: 'assistant' as const,
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citedPages: Array.isArray(citedPages) ? citedPages : [],
      };

      onUpdateDocuments(
        docsWithUser.map((d) =>
          d.id === activeDoc.id ? { ...d, messages: [...nextMessages, assistantMsg] } : d
        )
      );
      setLastAskedQuestion(null);
      if (citedPages && citedPages.length > 0) {
        const firstCited = Math.min(Math.max(1, citedPages[0]), Math.max(1, documentPages.length));
        setCurrentPage(firstCited);
      }
      onRecordActivity(`PDF Q&A: ${activeDoc.name}`, activeDoc.subject, 'Gemini Document Q&A');
    } catch (err) {
      if (isAbortError(err)) {
        setStoppedNotice(true);
      } else {
        setQaError(
          err instanceof Error ? err.message : 'Failed to analyze the document with Gemini AI.'
        );
      }
    } finally {
      askInFlightRef.current = false;
      if (askAbortRef.current === controller) {
        askAbortRef.current = null;
      }
      setIsAsking(false);
    }
  };

  const handleRefreshSuggestions = async () => {
    if (!activeDoc || isRefreshingQuestions) return;
    setIsRefreshingQuestions(true);
    setQaError(null);
    try {
      const { questions } = await fetchPdfSuggestedQuestions({
        documentTitle: activeDoc.name,
        documentText: activeDoc.textContent || undefined,
        pdfBase64: activeDoc.pdfBase64 || undefined,
      });
      if (questions.length > 0) {
        onUpdateDocuments(
          documents.map((d) =>
            d.id === activeDoc.id ? { ...d, suggestedQuestions: questions } : d
          )
        );
        onNotify?.('Questions updated', 'Generated fresh study prompts for this PDF.', 'success');
      }
    } catch (err) {
      setQaError(
        err instanceof Error ? err.message : 'Unable to generate suggested questions right now.'
      );
    } finally {
      setIsRefreshingQuestions(false);
    }
  };

  const totalPreviewPages = Math.max(1, documentPages.length || activeDoc?.pageCount || 1);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
          Chat with PDF
        </h1>
        <p className="text-sm text-[#545670] mt-0.5">
          Read study PDFs alongside page-referenced Gemini AI answers in a clean split-screen workspace.
        </p>
      </div>

      {/* Top Row: Upload Dropzone + Document Library */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Drag-and-drop Upload Area */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(23,21,45,0.04)]">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-[#8064E8] bg-[#EAE5FF]/35'
                : 'border-[#D5D8E8] bg-[#FAFBFD] hover:border-[#8064E8]/70'
            }`}
          >
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE5FF]/70 text-[#8064E8]">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div className="mt-2.5 font-display text-sm font-semibold text-[#17152D]">
              Drop your PDF study material here
            </div>
            <p className="mt-1 text-xs text-[#6A6C85]">
              PDF, TXT, and Markdown files up to 15 MB
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3.5 rounded-xl bg-[#17152D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262348] transition-colors"
            >
              Browse Files
            </button>
          </div>

          {/* Document Processing Progress */}
          {processingProgress !== null && (
            <div className="mt-3.5 space-y-1.5" role="status" aria-live="polite">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#17152D] truncate">{processingLabel}</span>
                <span className="font-mono font-semibold text-[#8064E8] tabular-nums">
                  {processingProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#EEF0F7] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#8064E8] transition-all duration-200"
                  style={{ width: `${processingProgress}%` }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <div role="alert" className="mt-3 flex items-center gap-2 text-xs text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Document Library */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-[#17152D]">
              Document Library ({documents.length})
            </h2>
            <span className="text-xs text-[#6A6C85]">Select a document to preview & chat</span>
          </div>

          {documents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <BookOpen className="h-7 w-7 text-[#B4B7CE]" />
              <div className="mt-2 text-sm font-semibold text-[#17152D]">No documents uploaded</div>
              <p className="mt-1 text-xs text-[#6A6C85] max-w-xs">
                Upload a PDF chapter or lecture slide deck on the left to start asking document-grounded questions.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F1F7] overflow-y-auto max-h-44">
              {documents.map((doc) => {
                const isSelected = doc.id === activeDoc?.id;
                return (
                  <li
                    key={doc.id}
                    className={`flex items-center justify-between gap-3 py-2.5 px-2.5 rounded-xl transition-colors ${
                      isSelected ? 'bg-[#EAE5FF]/60' : 'hover:bg-[#F8F9FC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedDocId !== doc.id) stopAsking();
                        setSelectedDocId(doc.id);
                        setQaError(null);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg shrink-0 ${
                          isSelected
                            ? 'bg-[#17152D] text-[#EAE5FF]'
                            : 'bg-[#F3F4FA] text-[#545670]'
                        }`}
                      >
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#17152D] truncate">
                          {doc.name}
                        </div>
                        <div className="text-xs text-[#6A6C85] truncate">
                          {doc.subject} · {doc.pageCount} pages · {doc.fileSize} · {doc.uploadedAt}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      aria-label={`Remove ${doc.name}`}
                      className="p-2 text-[#8C8FA8] hover:text-[#DC2626] transition-colors shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Split-Screen PDF Reader + AI Q&A */}
      {activeDoc ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Document Preview Reader */}
          <section className="xl:col-span-6 rounded-2xl border border-[#E6E8F0] bg-white shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col h-[640px] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#F0F1F7]">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-[#17152D] truncate">
                  {activeDoc.name}
                </h2>
                <p className="text-xs text-[#6A6C85]">
                  {activeDoc.subject} · {activeDoc.fileSize}
                </p>
              </div>

              {activeDoc.sourceType !== 'uploaded-pdf' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous document page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE0EE] text-[#17152D] hover:bg-[#F8F9FC] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs font-medium text-[#17152D] tabular-nums px-2 whitespace-nowrap">
                    Page {currentPage} / {totalPreviewPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPreviewPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPreviewPages, p + 1))}
                    aria-label="Next document page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE0EE] text-[#17152D] hover:bg-[#F8F9FC] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto bg-[#F6F7FB] p-5">
              {activeDoc.sourceType === 'uploaded-pdf' && activeDoc.objectUrl ? (
                <iframe
                  title={`PDF preview of ${activeDoc.name}`}
                  src={activeDoc.objectUrl}
                  className="h-full w-full rounded-xl border border-[#E6E8F0] bg-white"
                />
              ) : (
                <article className="mx-auto max-w-2xl rounded-xl border border-[#E6E8F0] bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(23,21,45,0.04)]">
                  <div className="flex items-center justify-between text-xs text-[#6A6C85] pb-3 mb-4 border-b border-[#F0F1F7]">
                    <span className="font-semibold text-[#8064E8]">{activeDoc.subject}</span>
                    <span className="font-mono tabular-nums">Page {currentPage} of {totalPreviewPages}</span>
                  </div>
                  <div className="space-y-4 text-sm text-[#202033] leading-relaxed whitespace-pre-line font-sans">
                    {documentPages[currentPage - 1] ||
                      activeDoc.textContent ||
                      'PDF loaded and ready for Gemini AI questions.'}
                  </div>
                </article>
              )}
            </div>
          </section>

          {/* AI Question & Answer Panel */}
          <section className="xl:col-span-6 rounded-2xl border border-[#E6E8F0] bg-white shadow-[0_1px_2px_rgba(23,21,45,0.04)] flex flex-col h-[640px] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#F0F1F7]">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-[#17152D]">
                  AI Document Q&A
                </h2>
                <p className="text-xs text-[#6A6C85] truncate">
                  Page-referenced answers from {activeDoc.name}
                </p>
              </div>
              <button
                type="button"
                disabled={isRefreshingQuestions}
                onClick={handleRefreshSuggestions}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE0EE] px-3 py-1.5 text-xs font-medium text-[#17152D] hover:bg-[#F8F9FC] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshingQuestions ? 'animate-spin' : ''}`}
                />
                <span>Suggest Questions</span>
              </button>
            </div>

            {/* Q&A Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAFBFD]">
              {activeDoc.messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3.5 ${
                        isUser
                          ? 'bg-[#17152D] text-white'
                          : 'bg-white border border-[#E6E8F0] text-[#202033]'
                      }`}
                    >
                      {isUser ? (
                        <p className="text-sm leading-relaxed">{msg.content}</p>
                      ) : (
                        <RichText content={msg.content} />
                      )}

                      {/* Page Reference Indicators */}
                      {!isUser && msg.citedPages && msg.citedPages.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#F2F3F8] flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[#6A6C85]">
                            Sources:
                          </span>
                          {msg.citedPages.map((pg) => (
                            <button
                              key={pg}
                              type="button"
                              onClick={() =>
                                setCurrentPage(Math.min(Math.max(1, pg), totalPreviewPages))
                              }
                              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                                currentPage === pg
                                  ? 'bg-[#8064E8] text-white'
                                  : 'bg-[#EAE5FF]/70 text-[#17152D] hover:bg-[#DDD5FF]'
                              }`}
                            >
                              Page {pg}
                            </button>
                          ))}
                        </div>
                      )}

                      <div
                        className={`mt-2 text-[11px] ${
                          isUser ? 'text-[#C8C5E3]' : 'text-[#7A7D96]'
                        }`}
                      >
                        {isUser ? 'You' : 'Document AI'} · {msg.timestamp}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isAsking && (
                <div className="rounded-2xl border border-[#E6E8F0] bg-white p-4 max-w-sm space-y-2">
                  <div className="text-xs font-medium text-[#8064E8]">
                    Reading relevant pages & citing references...
                  </div>
                  <div className="space-y-1.5 animate-pulse">
                    <div className="h-2.5 w-4/5 rounded bg-[#EEF0F7]" />
                    <div className="h-2.5 w-2/3 rounded bg-[#EEF0F7]" />
                  </div>
                </div>
              )}

              {stoppedNotice && !isAsking && (
                <div
                  role="status"
                  className="rounded-xl border border-[#DCE0EE] bg-white p-3.5 flex items-center justify-between gap-3 text-xs text-[#545670]"
                >
                  <span>Document analysis stopped.</span>
                  {lastAskedQuestion && (
                    <button
                      type="button"
                      onClick={() => handleAsk(lastAskedQuestion, { retryLast: true })}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] bg-[#F8F9FC] px-2.5 py-1 text-xs font-semibold text-[#17152D] hover:border-[#8064E8] shrink-0"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Ask Again</span>
                    </button>
                  )}
                </div>
              )}

              {qaError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start justify-between gap-3 text-xs text-[#991B1B]"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                    <span>{qaError}</span>
                  </div>
                  {lastAskedQuestion && (
                    <button
                      type="button"
                      onClick={() => handleAsk(lastAskedQuestion, { retryLast: true })}
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#FECACA] px-2.5 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] shrink-0"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Document Actions & Suggested Questions */}
            <div className="px-4 py-2.5 border-t border-[#F0F1F7] bg-white space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#7A7D96] mr-1">Quick actions:</span>
                {QUICK_DOC_ACTIONS.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    disabled={isAsking}
                    onClick={() => handleAsk(act.prompt)}
                    className="rounded-lg border border-[#DCE0EE] bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#17152D] hover:border-[#8064E8] hover:bg-[#EAE5FF]/40 transition-colors disabled:opacity-50"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-1.5">
                {activeDoc.suggestedQuestions.slice(0, 2).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isAsking}
                    onClick={() => handleAsk(q)}
                    className="w-full truncate rounded-lg border border-[#E4E6F0] bg-[#F8F9FC] px-3 py-1.5 text-left text-xs text-[#202033] hover:border-[#8064E8] hover:bg-[#EAE5FF]/35 transition-colors disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Question Input with Stop Action */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk(questionInput);
              }}
              className="flex items-center gap-2 p-4 border-t border-[#E6E8F0] bg-white"
            >
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask a question about this PDF..."
                aria-label="Ask a question about this document"
                className="flex-1 rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#202033] placeholder:text-[#7A7D96] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF]"
              />
              {isAsking ? (
                <button
                  type="button"
                  onClick={stopAsking}
                  aria-label="Stop analyzing document"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#17152D] px-4 text-xs font-semibold text-white hover:bg-[#2A274A] transition-colors shrink-0"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!questionInput.trim()}
                  aria-label="Send PDF question"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#8064E8] px-4 text-xs font-semibold text-white hover:bg-[#6D50D8] disabled:opacity-50 transition-colors shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Ask</span>
                </button>
              )}
            </form>
          </section>
        </div>
      ) : (
        <section className="rounded-2xl border border-[#E6E8F0] bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-[#B4B7CE]" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#17152D]">
            Your PDF workspace is empty
          </h2>
          <p className="mt-1 text-sm text-[#6A6C85] max-w-md mx-auto">
            Upload a lecture PDF or textbook chapter above to preview pages and ask Gemini AI document-grounded questions.
          </p>
        </section>
      )}
    </div>
  );
};
