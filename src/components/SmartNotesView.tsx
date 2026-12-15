import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  BookOpen,
  Check,
  Copy,
  Download,
  Heading2,
  Highlighter,
  List,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { SUBJECTS } from '../types/study';
import type { NoteMode, SmartNote, SummaryLength } from '../types/study';
import { generateSmartNote } from '../services/aiClient';
import { filterNotesBySubjectAndQuery, formatNoteAsMarkdown } from '../utils/studyLogic';
import { RichText, renderInlineFormatting } from './RichText';

interface SmartNotesViewProps {
  notes: SmartNote[];
  onAddNote: (note: Omit<SmartNote, 'id' | 'createdAt' | 'pinned'>) => SmartNote;
  onUpdateNote: (id: string, updates: Partial<SmartNote>) => void;
  onTogglePin: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onNotify?: (title: string, description?: string, tone?: 'success' | 'info' | 'error') => void;
}

const NOTE_MODES: Array<{ id: NoteMode; label: string; helper: string }> = [
  {
    id: 'generate',
    label: 'Generate Notes',
    helper: 'Enter a topic or paste raw lecture text to create structured study notes with highlighted concepts.',
  },
  {
    id: 'summarize',
    label: 'Summarize Chapter',
    helper: 'Paste a lengthy textbook chapter to distill high-yield takeaways and core definitions.',
  },
  {
    id: 'simplify',
    label: 'Simplify Language',
    helper: 'Turn dense academic jargon into clear, intuitive explanations with analogies.',
  },
  {
    id: 'revision',
    label: 'Revision Sheet',
    helper: 'Create focused exam cram notes with formulas, comparisons, and memory hooks.',
  },
];

function serializeSectionsToMarkdown(note: SmartNote): string {
  const parts: string[] = [];
  if (note.keyTakeaways.length > 0) {
    parts.push('## Key Takeaways');
    parts.push(note.keyTakeaways.map((t) => `- ${t}`).join('\n'));
  }
  for (const sec of note.sections) {
    parts.push(`## ${sec.heading}`);
    parts.push(sec.body);
  }
  return parts.join('\n\n').trim();
}

function parseMarkdownToNoteStructure(rawBody: string): {
  keyTakeaways: string[];
  sections: Array<{ heading: string; body: string }>;
  extractedHighlights: string[];
} {
  const highlights = new Set<string>();
  const highlightMatches = rawBody.matchAll(/==((?:(?!==)[^\n])+?)==/g);
  for (const match of highlightMatches) {
    const clean = match[1].trim();
    if (clean) highlights.add(clean);
  }

  const lines = rawBody.split('\n');
  const sections: Array<{ heading: string; bodyLines: string[] }> = [];
  let current: { heading: string; bodyLines: string[] } | null = null;

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      if (current) sections.push(current);
      current = { heading: headingMatch[1].trim(), bodyLines: [] };
    } else {
      if (!current) {
        current = { heading: 'Study Notes', bodyLines: [] };
      }
      current.bodyLines.push(line);
    }
  }
  if (current) sections.push(current);

  const keyTakeaways: string[] = [];
  const finalSections: Array<{ heading: string; body: string }> = [];

  for (const sec of sections) {
    const body = sec.bodyLines.join('\n').trim();
    if (!body) continue;
    if (sec.heading.toLowerCase() === 'key takeaways') {
      const bullets = body
        .split('\n')
        .map((l) => l.replace(/^[-*•]\s+/, '').trim())
        .filter(Boolean);
      keyTakeaways.push(...bullets);
    } else {
      finalSections.push({ heading: sec.heading, body });
    }
  }

  if (keyTakeaways.length === 0 && finalSections.length > 0) {
    const firstLines = finalSections[0].body
      .split('\n')
      .map((l) => l.replace(/^[-*•]\s+/, '').trim())
      .filter(Boolean)
      .slice(0, 3);
    keyTakeaways.push(...firstLines);
  }

  return {
    keyTakeaways,
    sections: finalSections.length > 0 ? finalSections : [{ heading: 'Study Notes', body: rawBody.trim() }],
    extractedHighlights: Array.from(highlights).slice(0, 8),
  };
}

function autoStructurePlainText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const blocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block, index) => {
      if (/^#{1,3}\s+/.test(block)) return block;
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 1 && lines[0].length < 70 && !lines[0].endsWith('.')) {
        return `## ${lines[0]}`;
      }
      const heading = index === 0 ? '## Key Concepts' : `## Section ${index + 1}`;
      const formattedLines = lines.map((line) =>
        /^[-*•]\s+/.test(line) ? line : `- ${line}`
      );
      return `${heading}\n${formattedLines.join('\n')}`;
    })
    .join('\n\n');
}

export const SmartNotesView: React.FC<SmartNotesViewProps> = ({
  notes,
  onAddNote,
  onUpdateNote,
  onTogglePin,
  onDeleteNote,
  onNotify,
}) => {
  const [mode, setMode] = useState<NoteMode>('generate');
  const [summaryLength, setSummaryLength] = useState<SummaryLength>('detailed');
  const [subject, setSubject] = useState<string>('Physics');
  const [sourceText, setSourceText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(notes[0]?.id || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Manual note composer state
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualSubject, setManualSubject] = useState<string>('Physics');
  const [manualSummary, setManualSummary] = useState('');
  const [manualBody, setManualBody] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const manualTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Inline note editor state for activeNote
  const [isEditingActive, setIsEditingActive] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('Physics');
  const [editSummary, setEditSummary] = useState('');
  const [editConceptsText, setEditConceptsText] = useState('');
  const [editBody, setEditBody] = useState('');
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const filteredNotes = useMemo(
    () => filterNotesBySubjectAndQuery(notes, subjectFilter, searchQuery),
    [notes, subjectFilter, searchQuery]
  );

  const activeNote =
    notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || notes[0] || null;

  const currentModeInfo = NOTE_MODES.find((m) => m.id === mode) || NOTE_MODES[0];

  const applyFormatToTextarea = (
    ref: React.RefObject<HTMLTextAreaElement | null>,
    currentVal: string,
    setVal: (next: string) => void,
    kind: 'heading' | 'bullet' | 'highlight' | 'bold' | 'auto'
  ) => {
    if (kind === 'auto') {
      setVal(autoStructurePlainText(currentVal));
      return;
    }

    const el = ref.current;
    const start = el ? el.selectionStart : currentVal.length;
    const end = el ? el.selectionEnd : currentVal.length;
    const selected = currentVal.slice(start, end);

    let insertion = '';
    if (kind === 'heading') {
      insertion = `\n## ${selected || 'Section Heading'}\n`;
    } else if (kind === 'bullet') {
      insertion = `\n- ${selected || 'Key takeaway point'}`;
    } else if (kind === 'highlight') {
      insertion = `==${selected || 'important concept'}==`;
    } else if (kind === 'bold') {
      insertion = `**${selected || 'key term'}**`;
    }

    const next = currentVal.slice(0, start) + insertion + currentVal.slice(end);
    setVal(next);

    window.requestAnimationFrame(() => {
      if (el) {
        el.focus();
        const cursor = start + insertion.length;
        el.setSelectionRange(cursor, cursor);
      }
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceText.trim().length < 5) {
      setErrorMsg('Please enter a topic or paste at least a short passage of text.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const { note } = await generateSmartNote({
        mode,
        subject,
        summaryLength,
        inputText: sourceText,
      });

      const created = onAddNote({
        title: note.title || `${subject} Study Note`,
        subject,
        mode,
        summary: note.summary || '',
        highlightedConcepts: Array.isArray(note.highlightedConcepts)
          ? note.highlightedConcepts
          : [],
        keyTakeaways: Array.isArray(note.keyTakeaways) ? note.keyTakeaways : [],
        sections: Array.isArray(note.sections) ? note.sections : [],
        glossary: Array.isArray(note.glossary) ? note.glossary : [],
      });

      setSelectedNoteId(created.id);
      setIsEditingActive(false);
      setSubjectFilter('All');
      setSourceText('');
      onNotify?.('Smart Note generated', `Saved "${created.title}" to ${subject}.`, 'success');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate Smart Notes right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualTitle.trim().length < 2 || manualBody.trim().length < 5) {
      setManualError('Please provide both a note title and study content.');
      return;
    }

    const parsed = parseMarkdownToNoteStructure(manualBody);
    const created = onAddNote({
      title: manualTitle.trim(),
      subject: manualSubject,
      mode: 'generate',
      summary: manualSummary.trim() || manualBody.trim().replace(/[#*=`-]/g, '').slice(0, 150),
      highlightedConcepts: parsed.extractedHighlights,
      keyTakeaways: parsed.keyTakeaways,
      sections: parsed.sections,
      glossary: [],
    });

    setSelectedNoteId(created.id);
    setIsEditingActive(false);
    setManualTitle('');
    setManualSummary('');
    setManualBody('');
    setManualError(null);
    setShowManualForm(false);
    onNotify?.('Note saved', `"${created.title}" added to ${manualSubject}.`, 'success');
  };

  const startEditingActive = (note: SmartNote) => {
    setEditTitle(note.title);
    setEditSubject(note.subject);
    setEditSummary(note.summary);
    setEditConceptsText((note.highlightedConcepts || []).join(', '));
    setEditBody(serializeSectionsToMarkdown(note));
    setIsEditingActive(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote) return;
    const cleanTitle = editTitle.trim() || activeNote.title;
    const parsed = parseMarkdownToNoteStructure(editBody);
    const manualConcepts = editConceptsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const mergedConcepts = Array.from(
      new Set([...manualConcepts, ...parsed.extractedHighlights])
    ).slice(0, 10);

    onUpdateNote(activeNote.id, {
      title: cleanTitle,
      subject: editSubject,
      summary: editSummary.trim() || activeNote.summary,
      highlightedConcepts: mergedConcepts,
      keyTakeaways: parsed.keyTakeaways,
      sections: parsed.sections,
    });
    setIsEditingActive(false);
    onNotify?.('Note updated', `Saved changes to "${cleanTitle}".`, 'success');
  };

  const handleCopyMarkdown = (note: SmartNote) => {
    const md = formatNoteAsMarkdown(note);
    navigator.clipboard?.writeText(md).catch(() => {});
    setCopiedId(note.id);
    setTimeout(() => setCopiedId(null), 1800);
    onNotify?.('Copied as Markdown', `"${note.title}" copied to clipboard.`, 'info');
  };

  const handleExportMarkdown = (note: SmartNote) => {
    const md = formatNoteAsMarkdown(note);
    const slug = note.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'study-note'}.md`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify?.('Note exported', `Downloaded ${slug || 'study-note'}.md.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#17152D]">
            Smart Notes
          </h1>
          <p className="text-sm text-[#545670] mt-0.5">
            Generate structured notes, highlight core concepts, edit in rich Markdown, and export by subject.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowManualForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0EE] bg-white px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F3F4FA] transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="h-4 w-4 text-[#8064E8]" />
          <span>{showManualForm ? 'Close Note Composer' : 'New Rich Note'}</span>
        </button>
      </div>

      {/* AI Notes Studio Card */}
      <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div
            role="tablist"
            aria-label="Smart Notes generation mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F3F4FA] p-1"
          >
            {NOTE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-white text-[#17152D] shadow-xs'
                    : 'text-[#545670] hover:text-[#17152D]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Summary Length Toggle */}
            <div
              role="group"
              aria-label="Summary length"
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#F3F4FA] p-1"
            >
              {(['short', 'detailed'] as SummaryLength[]).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setSummaryLength(len)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    summaryLength === len
                      ? 'bg-white text-[#17152D] shadow-xs'
                      : 'text-[#6A6C85] hover:text-[#17152D]'
                  }`}
                >
                  {len === 'short' ? 'Short' : 'Detailed'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="notes-subject-select" className="text-xs font-medium text-[#6A6C85]">
                Subject:
              </label>
              <select
                id="notes-subject-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-xl border border-[#DCE0EE] bg-white px-3 py-1.5 text-xs font-medium text-[#17152D] focus:border-[#8064E8] focus:outline-none"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#6A6C85]">{currentModeInfo.helper}</p>

        <form onSubmit={handleGenerate} className="mt-3 space-y-3">
          <textarea
            rows={4}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder={
              mode === 'summarize'
                ? 'Paste a lengthy chapter or lecture transcript here...'
                : mode === 'simplify'
                ? 'Paste a complicated paragraph or theorem you want explained in simple language...'
                : mode === 'revision'
                ? 'Enter exam topics or paste syllabus points to generate a rapid revision sheet...'
                : 'Enter a topic (e.g., "Quantum Tunneling and Wave-Particle Duality") or paste raw notes...'
            }
            aria-label="Source text or topic for Smart Notes"
            className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] p-3.5 text-sm text-[#202033] placeholder:text-[#7A7D96] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF]"
          />

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[#7A7D96] tabular-nums">
              {sourceText.trim().length} characters · {summaryLength === 'short' ? 'Concise format' : 'Detailed format'}
            </span>
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8064E8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#6D50D8] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating with Gemini...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{currentModeInfo.label}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Manual Rich Text Note Composer */}
      {showManualForm && (
        <section className="rounded-2xl border border-[#D4CEF7] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] animate-page-enter">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Create Rich Study Note
            </h2>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              aria-label="Close note composer"
              className="rounded-lg p-1.5 text-[#7A7D96] hover:bg-[#F3F4FA] hover:text-[#17152D]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveManual} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="manual-note-title" className="block text-xs font-medium text-[#545670] mb-1">
                  Note Title
                </label>
                <input
                  id="manual-note-title"
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g., Organic Chemistry Reaction Mechanisms"
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="manual-note-subject" className="block text-xs font-medium text-[#545670] mb-1">
                  Subject
                </label>
                <select
                  id="manual-note-subject"
                  value={manualSubject}
                  onChange={(e) => setManualSubject(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="manual-note-summary" className="block text-xs font-medium text-[#545670] mb-1">
                Short Summary (optional)
              </label>
              <input
                id="manual-note-summary"
                type="text"
                value={manualSummary}
                onChange={(e) => setManualSummary(e.target.value)}
                placeholder="One-line overview of this study sheet"
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="manual-note-body" className="text-xs font-medium text-[#545670]">
                  Rich Study Content
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      applyFormatToTextarea(manualTextareaRef, manualBody, setManualBody, 'heading')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                  >
                    <Heading2 className="h-3 w-3 text-[#8064E8]" />
                    <span>Heading</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFormatToTextarea(manualTextareaRef, manualBody, setManualBody, 'bullet')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                  >
                    <List className="h-3 w-3 text-[#8064E8]" />
                    <span>Bullet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFormatToTextarea(manualTextareaRef, manualBody, setManualBody, 'highlight')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                  >
                    <Highlighter className="h-3 w-3 text-[#8064E8]" />
                    <span>Highlight</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFormatToTextarea(manualTextareaRef, manualBody, setManualBody, 'bold')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                  >
                    <Bold className="h-3 w-3 text-[#8064E8]" />
                    <span>Bold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFormatToTextarea(manualTextareaRef, manualBody, setManualBody, 'auto')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4CEF7] bg-[#EAE5FF]/50 px-2 py-1 text-[11px] font-semibold text-[#17152D] hover:bg-[#EAE5FF]"
                  >
                    <Wand2 className="h-3 w-3 text-[#8064E8]" />
                    <span>Auto-Structure</span>
                  </button>
                </div>
              </div>
              <textarea
                ref={manualTextareaRef}
                id="manual-note-body"
                rows={5}
                value={manualBody}
                onChange={(e) => setManualBody(e.target.value)}
                placeholder={'## Core Idea\n- Write bullet points and wrap ==key concepts== to highlight them...'}
                className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] p-3.5 font-mono text-xs text-[#202033] leading-relaxed focus:border-[#8064E8] focus:bg-white focus:outline-none"
              />
            </div>

            {manualError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {manualError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="rounded-xl border border-[#DCE0EE] px-4 py-2 text-xs font-semibold text-[#545670] hover:bg-[#F8F9FC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#17152D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#262348]"
              >
                Save Note
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Saved Notes Library + Rich Viewer/Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Notes List */}
        <aside className="lg:col-span-5 rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(23,21,45,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-base font-semibold text-[#17152D]">
              Saved Notes ({filteredNotes.length})
            </h2>
          </div>

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7D96]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, topics, or highlighted concepts..."
              aria-label="Filter saved notes"
              className="w-full rounded-xl border border-[#E4E6F0] bg-[#F8F9FC] py-2 pl-9 pr-3 text-xs text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Subject Filter Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3">
            {['All', ...SUBJECTS].map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subjectFilter === subj
                    ? 'bg-[#17152D] text-white'
                    : 'bg-[#F3F4FA] text-[#545670] hover:text-[#17152D]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          {filteredNotes.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#6A6C85]">
              No saved notes match this subject or filter.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F1F7] max-h-[540px] overflow-y-auto">
              {filteredNotes.map((note) => {
                const isSelected = activeNote?.id === note.id;
                return (
                  <li key={note.id} className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNoteId(note.id);
                        setIsEditingActive(false);
                      }}
                      className={`w-full rounded-xl p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#EAE5FF]/65 text-[#17152D]'
                          : 'hover:bg-[#F8F9FC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#17152D]">
                          {note.title}
                        </span>
                        {note.pinned && (
                          <Pin className="h-3.5 w-3.5 text-[#8064E8] shrink-0 mt-0.5" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#545670] line-clamp-2 leading-relaxed">
                        {note.summary}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#6A6C85]">
                        <span className="font-medium text-[#8064E8]">{note.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{note.mode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{note.createdAt}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Note Detail Viewer / Inline Rich Editor */}
        <article className="lg:col-span-7 rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(23,21,45,0.03)] min-h-[440px]">
          {isGenerating ? (
            <div className="space-y-4 py-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8064E8]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Structuring {summaryLength} notes and highlighting key concepts...</span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-6 w-2/3 rounded-lg bg-[#ECEEF7]" />
                <div className="h-4 w-full rounded-lg bg-[#F3F4FA]" />
                <div className="h-4 w-5/6 rounded-lg bg-[#F3F4FA]" />
                <div className="h-24 w-full rounded-xl bg-[#F8F9FC]" />
              </div>
            </div>
          ) : !activeNote ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <BookOpen className="h-8 w-8 text-[#A2A5BE]" />
              <p className="mt-3 text-sm font-medium text-[#17152D]">No note selected</p>
              <p className="mt-1 text-xs text-[#6A6C85]">
                Generate a note above or select one from your library.
              </p>
            </div>
          ) : isEditingActive ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F0F1F7]">
                <h2 className="font-display text-base font-semibold text-[#17152D]">
                  Edit Study Note
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditingActive(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] px-2.5 py-1 text-xs font-medium text-[#545670] hover:bg-[#F8F9FC]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="edit-note-title" className="block text-xs font-medium text-[#545670] mb-1">
                    Title
                  </label>
                  <input
                    id="edit-note-title"
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="edit-note-subject" className="block text-xs font-medium text-[#545670] mb-1">
                    Subject
                  </label>
                  <select
                    id="edit-note-subject"
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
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

              <div>
                <label htmlFor="edit-note-summary" className="block text-xs font-medium text-[#545670] mb-1">
                  Overview Summary
                </label>
                <input
                  id="edit-note-summary"
                  type="text"
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-sm text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-note-concepts" className="block text-xs font-medium text-[#545670] mb-1">
                  Highlighted Concepts (comma separated)
                </label>
                <input
                  id="edit-note-concepts"
                  type="text"
                  value={editConceptsText}
                  onChange={(e) => setEditConceptsText(e.target.value)}
                  placeholder="Entropy, Carnot Efficiency, First Law"
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] px-3.5 py-2 text-xs text-[#202033] focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="edit-note-body" className="text-xs font-medium text-[#545670]">
                    Note Body (Markdown + ==concept== highlights)
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        applyFormatToTextarea(editTextareaRef, editBody, setEditBody, 'heading')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                    >
                      <Heading2 className="h-3 w-3 text-[#8064E8]" />
                      <span>Heading</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFormatToTextarea(editTextareaRef, editBody, setEditBody, 'bullet')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                    >
                      <List className="h-3 w-3 text-[#8064E8]" />
                      <span>Bullet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFormatToTextarea(editTextareaRef, editBody, setEditBody, 'highlight')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                    >
                      <Highlighter className="h-3 w-3 text-[#8064E8]" />
                      <span>Highlight</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFormatToTextarea(editTextareaRef, editBody, setEditBody, 'bold')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F0] bg-[#FAFBFD] px-2 py-1 text-[11px] font-medium text-[#17152D] hover:bg-[#EAE5FF]/50"
                    >
                      <Bold className="h-3 w-3 text-[#8064E8]" />
                      <span>Bold</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFormatToTextarea(editTextareaRef, editBody, setEditBody, 'auto')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4CEF7] bg-[#EAE5FF]/50 px-2 py-1 text-[11px] font-semibold text-[#17152D] hover:bg-[#EAE5FF]"
                    >
                      <Wand2 className="h-3 w-3 text-[#8064E8]" />
                      <span>Auto-Structure</span>
                    </button>
                  </div>
                </div>
                <textarea
                  ref={editTextareaRef}
                  id="edit-note-body"
                  rows={10}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE0EE] bg-[#F8F9FC] p-3.5 font-mono text-xs text-[#202033] leading-relaxed focus:border-[#8064E8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingActive(false)}
                  className="rounded-xl border border-[#DCE0EE] px-4 py-2 text-xs font-semibold text-[#545670] hover:bg-[#F8F9FC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#17152D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#262348]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            <div>
              <div className="space-y-3 pb-5 border-b border-[#F0F1F7]">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6A6C85]">
                    <span className="font-semibold text-[#8064E8]">{activeNote.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{activeNote.mode} mode</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeNote.createdAt}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingActive(activeNote)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] px-2.5 py-1.5 text-xs font-medium text-[#17152D] hover:bg-[#F8F9FC]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTogglePin(activeNote.id)}
                      aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        activeNote.pinned
                          ? 'border-[#8064E8] bg-[#EAE5FF]/50 text-[#17152D]'
                          : 'border-[#DCE0EE] text-[#545670] hover:bg-[#F8F9FC]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyMarkdown(activeNote)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] px-2.5 py-1.5 text-xs font-medium text-[#545670] hover:bg-[#F8F9FC]"
                    >
                      {copiedId === activeNote.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportMarkdown(activeNote)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0EE] px-2.5 py-1.5 text-xs font-medium text-[#17152D] hover:bg-[#F8F9FC]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>Export .md</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const title = activeNote.title;
                        onDeleteNote(activeNote.id);
                        onNotify?.('Note deleted', `Removed "${title}" from library.`, 'info');
                      }}
                      aria-label={`Delete note ${activeNote.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-[#DCE0EE] p-1.5 text-[#7A7D96] hover:border-[#FECACA] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h2 className="font-display text-xl font-bold text-[#17152D] leading-snug">
                  {activeNote.title}
                </h2>
              </div>

              <div className="mt-5 space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-[#6A6C85]">Overview</h3>
                  <p className="mt-1.5 text-sm text-[#202033] leading-relaxed">
                    {renderInlineFormatting(activeNote.summary)}
                  </p>
                </div>

                {activeNote.highlightedConcepts && activeNote.highlightedConcepts.length > 0 && (
                  <div className="rounded-xl bg-[#FAFBFD] border border-[#ECEEF5] px-4 py-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17152D]">
                      <Highlighter className="h-3.5 w-3.5 text-[#8064E8]" />
                      <span>Highlighted Concepts</span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#43455E] leading-relaxed">
                      {activeNote.highlightedConcepts.map((concept, idx) => (
                        <React.Fragment key={`${concept}-${idx}`}>
                          {idx > 0 && (
                            <span className="mx-1.5 text-[#A2A5BE]" aria-hidden="true">
                              ·
                            </span>
                          )}
                          <mark className="rounded bg-[#EAE5FF] px-1.5 py-0.5 text-[#17152D] font-medium">
                            {concept}
                          </mark>
                        </React.Fragment>
                      ))}
                    </p>
                  </div>
                )}

                {activeNote.keyTakeaways.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#6A6C85]">Key Takeaways</h3>
                    <ul className="mt-2 space-y-2">
                      {activeNote.keyTakeaways.map((point, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#202033] leading-relaxed"
                        >
                          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#8064E8] shrink-0" />
                          <span>{renderInlineFormatting(point)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeNote.sections.map((sec, idx) => (
                  <div key={idx} className="pt-3 border-t border-[#F3F4FA]">
                    <h3 className="font-display text-sm font-semibold text-[#17152D] mb-1.5">
                      {sec.heading}
                    </h3>
                    <RichText content={sec.body} />
                  </div>
                ))}

                {activeNote.glossary.length > 0 && (
                  <div className="pt-3 border-t border-[#F0F1F7]">
                    <h3 className="font-display text-sm font-semibold text-[#17152D] mb-2.5">
                      Key Terms & Glossary
                    </h3>
                    <dl className="divide-y divide-[#F0F1F7] rounded-xl border border-[#E6E8F0] bg-[#FAFBFD]">
                      {activeNote.glossary.map((entry, idx) => (
                        <div key={idx} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs font-semibold text-[#17152D]">{entry.term}</dt>
                          <dd className="sm:col-span-2 text-xs text-[#43455E] leading-relaxed">
                            {entry.definition}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
