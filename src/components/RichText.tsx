import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface RichTextProps {
  content: string;
  className?: string;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#2A2847] bg-[#17152D] text-[#F4F5FA]">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] text-[#C4C1DF]">
        <span className="font-mono font-medium">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#EAE5FF] hover:bg-white/10 transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#4ADE80]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-[#EEF0FF]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function formatMathExpression(raw: string): string {
  return raw
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1 / $2)')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\div/g, '÷')
    .replace(/\\pm/g, '±')
    .replace(/\\leq?/g, '≤')
    .replace(/\\geq?/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\infty/g, '∞')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\eta/g, 'η')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\sum/g, '∑')
    .replace(/\\int/g, '∫')
    .replace(/\\rightarrow|\\to/g, '→')
    .replace(/\\ /g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(==(?:(?!==)[^\n])+?==|\*\*[^*]+\*\*|`[^`]+`|\$[^$\n]+\$|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('==') && token.endsWith('==')) {
      parts.push(
        <mark
          key={key++}
          className="rounded bg-[#EAE5FF] px-1 py-0.5 font-medium text-[#17152D]"
        >
          {token.slice(2, -2)}
        </mark>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#17152D]">
          {renderInlineFormatting(token.slice(2, -2))}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-[#F1F2F9] border border-[#E3E5F1] px-1.5 py-0.5 font-mono text-[0.84em] text-[#17152D]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
      parts.push(
        <span
          key={key++}
          className="rounded bg-[#F6F4FF] px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-[#17152D]"
        >
          {formatMathExpression(token.slice(1, -1))}
        </span>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-[#32344D]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export const RichText: React.FC<RichTextProps> = ({ content, className = '' }) => {
  // Split out fenced code blocks first so their contents stay intact
  const segments = content.split(/(```[\w+-]*\n[\s\S]*?```)/g);
  const elements: React.ReactNode[] = [];
  let blockKey = 0;

  for (const segment of segments) {
    if (segment.startsWith('```') && segment.endsWith('```')) {
      const inner = segment.slice(3, -3);
      const newlineIdx = inner.indexOf('\n');
      const language = newlineIdx > -1 ? inner.slice(0, newlineIdx).trim() : 'code';
      const code = newlineIdx > -1 ? inner.slice(newlineIdx + 1).replace(/\n$/, '') : inner;
      elements.push(<CodeBlock key={`code-${blockKey++}`} language={language} code={code} />);
      continue;
    }

    const lines = segment.split('\n');
    let listItems: string[] = [];
    let listOrdered = false;

    const flushList = () => {
      if (listItems.length === 0) return;
      if (listOrdered) {
        elements.push(
          <ol key={`list-${blockKey++}`} className="my-2 list-decimal space-y-1.5 pl-5">
            {listItems.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInlineFormatting(item)}
              </li>
            ))}
          </ol>
        );
      } else {
        elements.push(
          <ul key={`list-${blockKey++}`} className="my-2 list-disc space-y-1.5 pl-5">
            {listItems.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInlineFormatting(item)}
              </li>
            ))}
          </ul>
        );
      }
      listItems = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }

      if (/^-{3,}$/.test(line)) {
        flushList();
        elements.push(<hr key={`hr-${blockKey++}`} className="my-3 border-[#ECEEF6]" />);
      } else if (line.startsWith('$$') && line.endsWith('$$') && line.length > 4) {
        flushList();
        elements.push(
          <div
            key={`math-${blockKey++}`}
            className="my-2.5 rounded-xl border border-[#E4DFFE] bg-[#F7F6FF] px-4 py-2.5 font-mono text-sm font-semibold text-[#17152D] overflow-x-auto"
          >
            {formatMathExpression(line.slice(2, -2))}
          </div>
        );
      } else if (line.startsWith('### ')) {
        flushList();
        elements.push(
          <h4
            key={`h4-${blockKey++}`}
            className="mt-3.5 mb-1 font-display text-sm font-semibold text-[#17152D]"
          >
            {renderInlineFormatting(line.slice(4))}
          </h4>
        );
      } else if (line.startsWith('## ')) {
        flushList();
        elements.push(
          <h3
            key={`h3-${blockKey++}`}
            className="mt-4 mb-1.5 font-display text-[15px] font-semibold text-[#17152D]"
          >
            {renderInlineFormatting(line.slice(3))}
          </h3>
        );
      } else if (line.startsWith('# ')) {
        flushList();
        elements.push(
          <h2
            key={`h2-${blockKey++}`}
            className="mt-4 mb-2 font-display text-base font-bold text-[#17152D]"
          >
            {renderInlineFormatting(line.slice(2))}
          </h2>
        );
      } else if (line.startsWith('> ')) {
        flushList();
        elements.push(
          <blockquote
            key={`bq-${blockKey++}`}
            className="my-2.5 rounded-xl border border-[#E6E8F2] bg-[#F8F9FC] px-4 py-2.5 text-xs text-[#43455E] leading-relaxed"
          >
            {renderInlineFormatting(line.slice(2))}
          </blockquote>
        );
      } else if (/^[-*•]\s+/.test(line)) {
        if (listItems.length > 0 && listOrdered) flushList();
        listOrdered = false;
        listItems.push(line.replace(/^[-*•]\s+/, ''));
      } else if (/^\d+\.\s+/.test(line)) {
        if (listItems.length > 0 && !listOrdered) flushList();
        listOrdered = true;
        listItems.push(line.replace(/^\d+\.\s+/, ''));
      } else {
        flushList();
        elements.push(
          <p key={`p-${blockKey++}`} className="my-1.5 leading-relaxed">
            {renderInlineFormatting(line)}
          </p>
        );
      }
    }

    flushList();
  }

  return <div className={`text-sm text-[#202033] ${className}`}>{elements}</div>;
};
