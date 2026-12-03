export type Piece = { text: string; kind: 'same' | 'added' | 'removed' };

const LIMIT = 1_500_000;

/** Diferencia palabra a palabra (LCS). Devuelve null si los textos son demasiado largos para compararlos así. */
export function wordDiff(before: string, after: string): Piece[] | null {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  if (a.length * b.length > LIMIT) return null;

  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const pieces: Piece[] = [];
  const push = (text: string, kind: Piece['kind']) => {
    const last = pieces.at(-1);
    if (last?.kind === kind) last.text += text;
    else pieces.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(a[i], 'same');
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) push(a[i++], 'removed');
    else push(b[j++], 'added');
  }
  while (i < a.length) push(a[i++], 'removed');
  while (j < b.length) push(b[j++], 'added');
  return pieces;
}

export function listDiff(before: unknown[], after: unknown[]) {
  function excess(items: unknown[], reference: unknown[]) {
    const counts = new Map<string, number>();
    for (const item of reference) {
      const key = JSON.stringify(item);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return items.filter((item) => {
      const key = JSON.stringify(item);
      const count = counts.get(key) ?? 0;
      if (!count) return true;
      counts.set(key, count - 1);
      return false;
    });
  }
  return { added: excess(after, before), removed: excess(before, after) };
}
