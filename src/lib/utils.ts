export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");

const int = new Intl.NumberFormat("en-US");
const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

// Light items keep a decimal, so a read value like 32.5 kg is shown as read.
export const fmtKg = (kg: number) => `${kg < 100 ? oneDecimal.format(kg) : int.format(Math.round(kg))} kg`;
export const fmtM = (m: number, digits = 2) => m.toFixed(digits);
export const fmtPct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;
export const fmtInt = (n: number) => int.format(n);
export const fmtMs = (ms: number) => (ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`);
