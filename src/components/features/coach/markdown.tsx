"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Safe markdown (no raw HTML) styled for chat bubbles. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-2.5 text-[14.5px] leading-relaxed [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="flex list-disc flex-col gap-1 pl-5 marker:text-accent-text">{children}</ul>,
          ol: ({ children }) => <ol className="flex list-decimal flex-col gap-1 pl-5 marker:text-ink-3">{children}</ol>,
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          h1: ({ children }) => <h3 className="text-[15.5px] font-semibold text-ink">{children}</h3>,
          h2: ({ children }) => <h3 className="text-[15px] font-semibold text-ink">{children}</h3>,
          h3: ({ children }) => <h4 className="text-[14.5px] font-semibold text-ink">{children}</h4>,
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noreferrer" className="text-accent-text underline underline-offset-2">
              {children}
            </a>
          ),
          code: ({ children, className }) =>
            className ? (
              <code className="block overflow-x-auto rounded-xl bg-surface-3 p-3 font-mono text-[12.5px]">{children}</code>
            ) : (
              <code className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[12.5px]">{children}</code>
            ),
          pre: ({ children }) => <pre className="whitespace-pre-wrap">{children}</pre>,
          blockquote: ({ children }) => <blockquote className="border-l-2 border-accent/60 pl-3 text-ink-2">{children}</blockquote>,
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line px-2 py-1.5 text-left font-medium text-ink-2">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-2 py-1.5 tabular">{children}</td>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
