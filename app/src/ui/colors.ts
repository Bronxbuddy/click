// Click's palette. Text colours meet WCAG AA contrast on the cream background.
export const C = {
  cream: '#FFF7EF',
  ink: '#2B211C',
  muted: '#6B5A50',
  coral: '#C8432B',
  coralDark: '#9E3220',
  coralSoft: '#FBE3DC',
  teal: '#1F6F68',
  tealSoft: '#DCEFEC',
  line: '#F0E2D6',
  lineStrong: '#E2C9B8',
  sand: '#F4ECE4',
  plum: '#7A4B8C',
};

const SWATCHES = ['#1F6F68', '#7A4B8C', '#9A6B12', '#2F5E8C', '#C8432B', '#5E7A2B', '#8C3F5E'];

/** the same name always gets the same colour */
export function colorFor(text: string): string {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return SWATCHES[Math.abs(h) % SWATCHES.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return s.toUpperCase();
}
