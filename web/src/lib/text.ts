// Mismo formato que el panel (panel/src/app/core/text.ts): si cambia uno, cambia el otro.
export type Span = { text: string; bold: boolean };
export type Block = { kind: "p"; spans: Span[] } | { kind: "ul"; items: Span[][] };

export function spans(text: string): Span[] {
  return text
    .split(/\*\*(.+?)\*\*/)
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((span) => span.text);
}

export function blocks(text: string): Block[] {
  const result: Block[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    let paragraph: string[] = [];
    let items: string[] = [];
    const flush = () => {
      if (paragraph.length) result.push({ kind: "p", spans: spans(paragraph.join(" ")) });
      if (items.length) result.push({ kind: "ul", items: items.map(spans) });
      paragraph = [];
      items = [];
    };
    for (const raw of chunk.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const item = line.match(/^[-*]\s+(.*)$/);
      if (item) {
        if (paragraph.length) flush();
        items.push(item[1]);
      } else {
        if (items.length) flush();
        paragraph.push(line);
      }
    }
    flush();
  }
  return result;
}
