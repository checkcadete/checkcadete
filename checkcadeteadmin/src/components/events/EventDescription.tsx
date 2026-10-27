"use client";

import React, { useState } from "react";

/**
 * Descrição de um evento da Intra. Vem em Markdown, muitas vezes com links
 * enormes (Google Calendar, Zoom) que, mostrados em cru, enchem o cartão.
 * Aqui só se trata o que aparece nestas descrições: links `[texto](url)`,
 * URLs soltos (mostrados pelo domínio) e `**negrito**`. O resto fica texto.
 */

// [texto](url) | url solto | **negrito**
const TOKEN = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)|\*\*([\s\S]+?)\*\*/g;

/** Descrições acima disto começam recolhidas. */
const COLLAPSE_AFTER = 400;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 30);
  }
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={href}
      className="text-module-on-surface dark:text-module-accent font-bold underline underline-offset-2 hover:opacity-80"
    >
      {children}
    </a>
  );
}

function renderInline(text: string, keyPrefix = ""): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let index = 0;

  for (const match of text.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const key = `${keyPrefix}${index++}`;

    const [, linkText, linkUrl, bareUrl, bold] = match;
    if (linkUrl) {
      nodes.push(
        <ExternalLink key={key} href={linkUrl}>
          {linkText}
        </ExternalLink>,
      );
    } else if (bareUrl) {
      nodes.push(
        <ExternalLink key={key} href={bareUrl}>
          {hostOf(bareUrl)}
        </ExternalLink>,
      );
    } else if (bold) {
      // O negrito pode ter links lá dentro ("**🔗 [Sign up](…)**").
      nodes.push(
        <strong key={key} className="text-text-primary font-bold">
          {renderInline(bold, `${key}-`)}
        </strong>,
      );
    }
    last = start + match[0].length;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function EventDescription({ text }: { text: string | null | undefined }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const content = (text ?? "").trim();

  if (!content) {
    return <p className="text-text-muted mt-3 text-sm">Sem descrição.</p>;
  }

  const isLong = content.length > COLLAPSE_AFTER;
  const isCollapsed = isLong && !isExpanded;

  return (
    <div className="mt-3">
      <div className="relative">
        <p
          className={`text-text-secondary text-sm leading-6 [overflow-wrap:anywhere] break-words whitespace-pre-line ${
            isCollapsed ? "max-h-36 overflow-hidden" : ""
          }`}
        >
          {renderInline(content)}
        </p>
        {isCollapsed && (
          <div className="from-background pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t to-transparent" />
        )}
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setIsExpanded((value) => !value)}
          className="text-module-on-surface dark:text-module-accent mt-2 text-xs font-black tracking-wider uppercase hover:underline"
        >
          {isExpanded ? "Ver menos" : "Ver mais"}
        </button>
      )}
    </div>
  );
}
