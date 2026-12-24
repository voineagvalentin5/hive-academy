// Number text shared by the laboratories. Formatting only; it never rounds a value the model goes on using.
const UP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
/** 1.39 × 10⁻⁵; an exact zero is just 0 */
export function sci(v, digits = 2) { if (!Number.isFinite(v)) return '–'; if (v === 0) return '0'; const [m, e] = v.toExponential(digits).split('e'); return `${m.replace('-', '−')} × 10${[...String(Number(e))].map((c) => UP[c]).join('')}`; }
/** a real minus sign, and no minus in front of zero */
export function signed(v, digits = 1) { const t = v.toFixed(digits); return (Number(t) === 0 ? t.replace('-', '') : t).replace('-', '−'); }
