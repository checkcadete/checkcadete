// Construção das mensagens do Slack (Block Kit + mrkdwn).
// Todo o texto que vem de pessoas (cadetes, staff) passa por escape(); só a formatação é nossa.

export type SlackBlock = Record<string, unknown>;

export interface SlackMessage {
    text: string; // Texto simples: notificações do Slack, leitores de ecrã e clientes sem blocos
    blocks: SlackBlock[];
}

const SECTION_LIMIT = 2900; // O Slack aceita até 3000 caracteres por secção

// Escapa os caracteres de controlo do mrkdwn (& < >), para o texto não criar links nem menções
export const escape = (text: string): string =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const truncate = (text: string, max: number): string =>
    text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

// Citação (barra lateral do Slack), linha a linha
export const quote = (text: string): string =>
    escape(text)
        .split(/\r?\n/)
        .map((line) => `>${line ? ` ${line}` : ''}`)
        .join('\n');

// ★★★★☆ para uma nota de 1 a 5
export const stars = (rating: number, max = 5): string => {
    const value = Math.max(0, Math.min(max, Math.round(rating)));
    return '★'.repeat(value) + '☆'.repeat(max - value);
};

export const link = (url: string, label: string): string => `<${url}|${escape(label)}>`;

export const section = (mrkdwn: string): SlackBlock => ({
    type: 'section',
    text: { type: 'mrkdwn', text: truncate(mrkdwn, SECTION_LIMIT) },
});

// Linha pequena e cinzenta (autor, contexto, links)
export const context = (...items: (string | null | undefined | false)[]): SlackBlock | null => {
    const elements = items
        .filter((item): item is string => Boolean(item))
        .map((text) => ({ type: 'mrkdwn', text }));

    return elements.length > 0 ? { type: 'context', elements } : null;
};

export const message = (text: string, ...blocks: (SlackBlock | null)[]): SlackMessage => ({
    text: truncate(text, SECTION_LIMIT),
    blocks: blocks.filter((block): block is SlackBlock => block !== null),
});
