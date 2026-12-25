import React from 'react';

interface MarkdownMessageProps {
  text: string;
  tone?: 'default' | 'inverted';
}

function renderInline(text: string, inverted: boolean): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={key++}
          className={inverted ? 'font-semibold text-white' : 'font-semibold text-[#1E293B]'}
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className={
            inverted
              ? 'rounded bg-white/15 px-1.5 py-0.5 font-mono text-[12px] text-white'
              : 'rounded border border-[#E2E8F0] bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[12px] text-[#2E5696]'
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ text, tone = 'default' }) => {
  const inverted = tone === 'inverted';
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code blocks & ASCII diagrams
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push(
        <div
          key={blockKey++}
          className={
            inverted
              ? 'my-2 overflow-hidden rounded-lg border border-white/20 bg-[#26457A]'
              : 'my-2 overflow-hidden rounded-lg border border-[#CBD5E1] bg-white'
          }
        >
          {lang && (
            <div
              className={
                inverted
                  ? 'border-b border-white/15 bg-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-white/80'
                  : 'border-b border-[#E2E8F0] bg-[#F4F7FB] px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#2E5696]'
              }
            >
              {lang}
            </div>
          )}
          <pre
            className={
              inverted
                ? 'overflow-x-auto p-3 font-mono text-xs leading-relaxed text-white'
                : 'overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[#1E293B]'
            }
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={blockKey++}
          className={inverted ? 'my-2 border-white/20' : 'my-2 border-[#E2E8F0]'}
        />
      );
      i += 1;
      continue;
    }

    // Markdown headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], inverted);
      const cls =
        level <= 2
          ? inverted
            ? 'mt-3 mb-1 text-sm font-bold text-white first:mt-0'
            : 'mt-3 mb-1 text-[15px] font-bold text-[#1E293B] first:mt-0'
          : inverted
            ? 'mt-2.5 mb-1 text-[13px] font-semibold text-white/95 first:mt-0'
            : 'mt-2.5 mb-1 text-[13.5px] font-semibold text-[#2E5696] first:mt-0';
      blocks.push(
        <div key={blockKey++} className={cls}>
          {content}
        </div>
      );
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('```')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={blockKey++}
          className={
            inverted
              ? 'my-2.5 overflow-x-auto rounded-lg border border-white/20'
              : 'my-2.5 overflow-x-auto rounded-lg border border-[#CBD5E1] bg-white'
          }
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className={inverted ? 'bg-white/15' : 'bg-[#F4F7FB]'}>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className={
                      inverted
                        ? 'border-b border-white/20 px-3 py-2 font-semibold text-white'
                        : 'border-b border-[#CBD5E1] px-3 py-2 font-semibold text-[#2E5696]'
                    }
                  >
                    {renderInline(h, inverted)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    inverted
                      ? 'border-t border-white/10'
                      : rIdx % 2 === 1
                        ? 'border-t border-[#E2E8F0] bg-[#F8FAFC]'
                        : 'border-t border-[#E2E8F0] bg-white'
                  }
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={
                        inverted
                          ? 'px-3 py-2 align-top text-white/95'
                          : 'px-3 py-2 align-top text-[#334155]'
                      }
                    >
                      {renderInline(row[cIdx] || '', inverted)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className={
            inverted
              ? 'my-2 border-l-2 border-white/50 pl-3 text-xs text-white/90'
              : 'my-2 border-l-2 border-[#3B6FB6] bg-[#F4F7FB] py-1.5 pl-3 pr-2 text-xs text-[#334155]'
          }
        >
          {renderInline(quoteLines.join(' '), inverted)}
        </blockquote>
      );
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ul key={blockKey++} className="my-1.5 list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, inverted)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ol key={blockKey++} className="my-1.5 list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, inverted)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (coalesce contiguous non-structural lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const candidate = lines[i].trim();
      if (
        !candidate ||
        candidate.startsWith('```') ||
        /^#{1,4}\s+/.test(candidate) ||
        /^[-*•]\s+/.test(candidate) ||
        /^\d+[.)]\s+/.test(candidate) ||
        candidate.startsWith('>') ||
        /^(-{3,}|\*{3,})$/.test(candidate) ||
        (candidate.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(candidate);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <p key={blockKey++} className="my-1.5 first:mt-0 last:mb-0">
          {renderInline(paraLines.join(' '), inverted)}
        </p>
      );
    } else {
      i += 1;
    }
  }

  return <div className="space-y-1 text-sm leading-relaxed">{blocks}</div>;
};
