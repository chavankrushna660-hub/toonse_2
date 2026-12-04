export interface RGB {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

export interface HSB {
  h: number; // 0..360
  s: number; // 0..100
  b: number; // 0..100
}

export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function normalizeHex(input: string): string {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return '#1F1D1A';
}

export function hexToRgb(hex: string): RGB {
  const norm = normalizeHex(hex).slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    Math.round(clamp(n, 0, 255))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsb({ r, g, b }: RGB): HSB {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6;
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const br = max * 100;

  return {
    h: Math.round(h),
    s: Math.round(s),
    b: Math.round(br),
  };
}

export function hsbToRgb({ h, s, b }: HSB): RGB {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const bn = clamp(b, 0, 100) / 100;

  const c = bn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = bn - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    r1 = c;
    g1 = x;
  } else if (hn < 120) {
    r1 = x;
    g1 = c;
  } else if (hn < 180) {
    g1 = c;
    b1 = x;
  } else if (hn < 240) {
    g1 = x;
    b1 = c;
  } else if (hn < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function hexToHsb(hex: string): HSB {
  return rgbToHsb(hexToRgb(hex));
}

export function hsbToHex(hsb: HSB): string {
  return rgbToHex(hsbToRgb(hsb));
}

export interface ColorHarmonies {
  complementary: string[];
  analogous: string[];
  triadic: string[];
  shades: string[];
}

export function computeHarmonies(hex: string): ColorHarmonies {
  const base = hexToHsb(hex);
  const shiftHue = (deg: number) =>
    hsbToHex({ h: (base.h + deg + 360) % 360, s: base.s, b: base.b });

  return {
    complementary: [normalizeHex(hex), shiftHue(180)],
    analogous: [shiftHue(-30), normalizeHex(hex), shiftHue(30)],
    triadic: [normalizeHex(hex), shiftHue(120), shiftHue(240)],
    shades: [
      hsbToHex({ h: base.h, s: clamp(base.s * 0.45, 5, 100), b: clamp(base.b + 24, 0, 100) }),
      hsbToHex({ h: base.h, s: clamp(base.s * 0.75, 5, 100), b: clamp(base.b + 12, 0, 100) }),
      normalizeHex(hex),
      hsbToHex({ h: base.h, s: clamp(base.s + 8, 0, 100), b: clamp(base.b * 0.72, 0, 100) }),
      hsbToHex({ h: base.h, s: clamp(base.s + 12, 0, 100), b: clamp(base.b * 0.44, 0, 100) }),
    ],
  };
}

export interface StudioPalette {
  name: string;
  colors: string[];
}

export const STUDIO_PALETTES: StudioPalette[] = [
  {
    name: 'Cel Gouache',
    colors: ['#1F1D1A', '#C84B31', '#E38B4F', '#E9C46A', '#2B7A57', '#2D5B88', '#6B4E71', '#FAF7F0'],
  },
  {
    name: 'Graphite & Wash',
    colors: ['#181715', '#3B3732', '#686156', '#9B9284', '#C6BEB0', '#345977', '#A94438', '#EFE9DD'],
  },
  {
    name: 'Mid-Century Ink',
    colors: ['#23272A', '#D6453A', '#F0A23B', '#588157', '#3D7A8A', '#8D5A97', '#D8B4A0', '#FFF9EB'],
  },
  {
    name: 'Natural Skin & Earth',
    colors: ['#3C2415', '#6B3E26', '#9C613B', '#C98A5B', '#E3B389', '#F4D5B8', '#B56357', '#5E6B4D'],
  },
];
