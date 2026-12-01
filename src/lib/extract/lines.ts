import type { Cell, Line } from "./parse";

// Helpers that turn each library's output into lines of positioned cells for the parser.

// Spreadsheet rows: the column index is the position.
export const linesFromRows = (rows: unknown[][]): Line[] =>
  rows.map((row) => ({
    cells: row
      .map((value, i) => ({ text: String(value ?? "").trim(), x0: i, x1: i + 1 }))
      .filter((c) => c.text),
  }));

// Pasted text: rows copied from a spreadsheet are tab-separated; typed tables use runs of spaces or semicolons.
export const linesFromText = (text: string): Line[] =>
  linesFromRows(text.split(/\r?\n/).map((row) => (row.includes("\t") ? row.split("\t") : row.split(/\s{2,}|\s*;\s*/))));

export type Glyphs = { text: string; x0: number; x1: number; y: number; size: number; confidence?: number };

// Text runs from a PDF page or words from OCR: group into lines by height, then into cells by the gaps between them.
export function linesFromGlyphs(glyphs: Glyphs[], gapFactor = 1): Line[] {
  const sorted = glyphs.filter((g) => g.text.trim()).sort((a, b) => a.y - b.y || a.x0 - b.x0);
  const rows: Glyphs[][] = [];
  for (const g of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - g.y) < Math.max(row[0].size, g.size) * 0.5) row.push(g);
    else rows.push([g]);
  }

  return rows.map((row) => {
    row.sort((a, b) => a.x0 - b.x0);
    const cells: (Cell & { scores: number[] })[] = [];
    for (const g of row) {
      const cell = cells[cells.length - 1];
      if (cell && g.x0 - cell.x1 < g.size * gapFactor) {
        cell.text += (g.x0 - cell.x1 > g.size * 0.15 ? " " : "") + g.text.trim();
        cell.x1 = Math.max(cell.x1, g.x1);
        if (g.confidence !== undefined) cell.scores.push(g.confidence);
      } else {
        cells.push({ text: g.text.trim(), x0: g.x0, x1: g.x1, scores: g.confidence === undefined ? [] : [g.confidence] });
      }
    }
    return {
      cells: cells.map(({ scores, ...c }) => (scores.length ? { ...c, confidence: Math.min(...scores) } : c)),
    };
  });
}
