export function normalizeHex(raw: string | undefined | null): string | null {
  let s = String(raw || '').trim();
  if (!s) return null;
  if (!s.startsWith('#')) s = '#' + s;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  }
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : null;
}

export interface AccentTokens {
  hex: string;
  soft: string;
  border: string;
  fg: string;
}

export function computeCustomAccentTokens(hex: string): AccentTokens {
  const valid = normalizeHex(hex) || '#2563EB';
  const r = parseInt(valid.slice(1, 3), 16);
  const g = parseInt(valid.slice(3, 5), 16);
  const b = parseInt(valid.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    hex: valid,
    soft: `rgba(${r}, ${g}, ${b}, 0.16)`,
    border: `rgba(${r}, ${g}, ${b}, 0.58)`,
    fg: lum > 0.58 ? '#0A0A0C' : '#FFFFFF'
  };
}
