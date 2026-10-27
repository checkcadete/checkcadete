import React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renderiza texto em markdown (GFM) com o estilo do cadet app.
 * HTML embutido não é interpretado, evitando XSS em conteúdo vindo da Intra.
 */
const components: Components = {
  h1: ({ children }) => <h4 className="font-heading font-black text-lg text-ink uppercase mt-4 mb-2">{children}</h4>,
  h2: ({ children }) => <h5 className="font-heading font-black text-base text-ink uppercase mt-4 mb-2">{children}</h5>,
  h3: ({ children }) => <h6 className="font-bold text-sm text-ink uppercase mt-3 mb-1">{children}</h6>,
  h4: ({ children }) => <h6 className="font-bold text-sm text-ink mt-3 mb-1">{children}</h6>,
  p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-purple font-bold underline underline-offset-2 hover:text-turquoise break-all">
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-bold text-ink">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-turquoise pl-3 my-3 text-gray italic">{children}</blockquote>
  ),
  code: ({ children }) => (
    <code className="font-mono text-xs bg-lavender/20 text-purple px-1 py-0.5 rounded-sm">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="font-mono text-xs bg-lavender/10 border border-lavender/30 p-3 rounded-sm overflow-x-auto mb-3">{children}</pre>
  ),
  hr: () => <hr className="my-4 border-lavender/30" />,
  table: ({ children }) => (
    <div className="overflow-x-auto mb-3">
      <table className="w-full text-xs border border-lavender/30">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-lavender/30 bg-lavender/10 px-2 py-1 text-left font-bold">{children}</th>,
  td: ({ children }) => <td className="border border-lavender/30 px-2 py-1">{children}</td>,
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt ?? ""} className="max-w-full rounded-sm my-3" />
    ) : null,
};

interface MarkdownProps {
  children: string;
  className?: string;
}

export function Markdown({ children, className = "" }: MarkdownProps) {
  return (
    <div className={`text-sm text-gray-dark leading-relaxed break-words ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
