import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Match markdown links, bold (**...**), inline code (`...`), or italic (*...*)
  const tokenRegex =
    /(\[[^\]]+\]\([^)]+\)|\*\*(?:(?!\*\*).)+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const url = linkMatch[2].trim();
        if (url.startsWith('/')) {
          nodes.push(
            <Link
              key={key}
              to={url}
              className="font-semibold text-violet-brand underline decoration-violet-brand/40 underline-offset-2 hover:text-violet-hover"
            >
              {label}
            </Link>
          );
        } else if (/^https?:\/\//i.test(url)) {
          nodes.push(
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-violet-brand underline decoration-violet-brand/40 underline-offset-2 hover:text-violet-hover"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      nodes.push(
        <strong key={key} className="font-bold text-navy">
          {renderInline(inner, `${key}-b`)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-lavender-surface px-1 py-0.5 font-mono text-[11px] text-navy"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const inner = token.slice(1, -1);
      nodes.push(
        <em key={key} className="italic">
          {renderInline(inner, `${key}-i`)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface MarkdownMessageProps {
  text: string;
}

export default function MarkdownMessage({ text }: MarkdownMessageProps) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule (*** or --- or ___)
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-2.5 border-lavender-border" />);
      i++;
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      const headingClass =
        level <= 2
          ? 'mt-3 mb-1 font-heading text-[13px] font-bold text-navy first:mt-0'
          : 'mt-2.5 mb-1 font-heading text-xs font-bold text-navy first:mt-0';
      blocks.push(
        <h3 key={`h-${i}`} className={headingClass}>
          {renderInline(content, `h-${i}`)}
        </h3>
      );
      i++;
      continue;
    }

    // Unordered list (*, -, •)
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: Array<{ indent: number; content: string; lineIndex: number }> = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const m = /^(\s*)[-*•]\s+(.+)$/.exec(lines[i]);
        if (m) {
          items.push({
            indent: m[1].length,
            content: m[2],
            lineIndex: i,
          });
        }
        i++;
      }
      blocks.push(
        <ul key={`ul-${items[0]?.lineIndex ?? i}`} className="my-1.5 list-disc space-y-1 pl-4">
          {items.map((item) => (
            <li
              key={`li-${item.lineIndex}`}
              className={item.indent >= 2 ? 'ml-3 leading-relaxed' : 'leading-relaxed'}
            >
              {renderInline(item.content, `ul-${item.lineIndex}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1., 2., etc.)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: Array<{ content: string; lineIndex: number }> = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const m = /^\s*\d+\.\s+(.+)$/.exec(lines[i]);
        if (m) {
          items.push({
            content: m[1],
            lineIndex: i,
          });
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${items[0]?.lineIndex ?? i}`} className="my-1.5 list-decimal space-y-1 pl-4">
          {items.map((item) => (
            <li key={`oli-${item.lineIndex}`} className="leading-relaxed">
              {renderInline(item.content, `ol-${item.lineIndex}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph: collect contiguous normal text lines
    const paraLines: string[] = [];
    const startIdx = i;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(\*{3,}|-{3,}|_{3,})$/.test(lines[i].trim()) &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${startIdx}`} className="my-1.5 leading-relaxed first:mt-0 last:mb-0">
        {renderInline(paraLines.join(' '), `p-${startIdx}`)}
      </p>
    );
  }

  return <div className="space-y-1 text-xs text-navy">{blocks}</div>;
}
