import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  text: string;
  className?: string;
}

interface Segment {
  type: 'text' | 'inline-math' | 'display-math';
  content: string;
}

/**
 * Splits a string into plain text, inline $...$, and display $$...$$ segments.
 * Single currency dollars like "$15.6 billion" without a matching closing "$"
 * are safely preserved as plain text.
 */
function parseMathSegments(input: string): Segment[] {
  if (!input || !input.includes('$')) {
    return [{ type: 'text', content: input }];
  }

  const segments: Segment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\\$|[^$\n])+?(?<!\s)\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'display-math',
        content: token.slice(2, -2).trim(),
      });
    } else {
      segments.push({
        type: 'inline-math',
        content: token.slice(1, -1),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', content: input.slice(lastIndex) });
  }

  return segments;
}

export const MathText: React.FC<MathTextProps> = React.memo(({ text, className = '' }) => {
  const rendered = useMemo(() => {
    const segments = parseMathSegments(text);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
      }
      const displayMode = seg.type === 'display-math';
      // Escape unescaped underscores inside \text{...} (e.g. \text{ ___ } in fill-in-the-blank series)
      const safeLatex = seg.content.replace(/\\text\{([^{}]*)\}/g, (_, inner: string) => {
        const escaped = inner.replace(/(?<!\\)_/g, '\\_');
        return `\\text{${escaped}}`;
      });
      try {
        const html = katex.renderToString(safeLatex, {
          displayMode,
          throwOnError: false,
          strict: 'ignore',
          trust: false,
        });
        return (
          <span
            key={idx}
            className={displayMode ? 'block my-2 overflow-x-auto' : 'inline-block align-middle'}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return (
          <code
            key={idx}
            className="px-1 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-sm"
          >
            {seg.content}
          </code>
        );
      }
    });
  }, [text]);

  return <span className={`whitespace-pre-line ${className}`}>{rendered}</span>;
});

MathText.displayName = 'MathText';
