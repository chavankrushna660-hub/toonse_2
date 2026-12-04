import { BrushSettings, Point2D, PressureCurve, ShapeKind, SymmetryMode, ToolType } from '../types/animation';
import { hexToRgb } from './color';

export interface StrokePoint extends Point2D {
  pressure: number;
}

export function applyPressureCurve(pressure: number, curve: PressureCurve): number {
  const p = Math.max(0.05, Math.min(1, pressure || 0.5));
  switch (curve) {
    case 'flat':
      return 1;
    case 'soft':
      return Math.pow(p, 0.55);
    case 'firm':
      return Math.pow(p, 1.8);
    case 'linear':
    default:
      return p;
  }
}

export function stabilizePoint(prev: StrokePoint | null, raw: StrokePoint, stabilizer: number): StrokePoint {
  if (!prev || stabilizer <= 0) return raw;
  const alpha = 1 / (1 + stabilizer * 0.55);
  return {
    x: prev.x + (raw.x - prev.x) * alpha,
    y: prev.y + (raw.y - prev.y) * alpha,
    pressure: prev.pressure + (raw.pressure - prev.pressure) * alpha,
  };
}

export function getSymmetryTransforms(
  point: Point2D,
  width: number,
  height: number,
  mode: SymmetryMode
): Point2D[] {
  const cx = width * 0.5;
  const cy = height * 0.5;
  switch (mode) {
    case 'vertical':
      return [point, { x: width - point.x, y: point.y }];
    case 'horizontal':
      return [point, { x: point.x, y: height - point.y }];
    case 'quad':
      return [
        point,
        { x: width - point.x, y: point.y },
        { x: point.x, y: height - point.y },
        { x: width - point.x, y: height - point.y },
      ];
    case 'radial6': {
      const pts: Point2D[] = [];
      const vx = point.x - cx;
      const vy = point.y - cy;
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        pts.push({
          x: cx + vx * cos - vy * sin,
          y: cy + vx * sin + vy * cos,
        });
      }
      return pts;
    }
    case 'none':
    default:
      return [point];
  }
}

export function drawStrokeSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolType,
  color: string,
  settings: BrushSettings,
  canvasW: number,
  canvasH: number
) {
  const fromPts = getSymmetryTransforms(from, canvasW, canvasH, settings.symmetry);
  const toPts = getSymmetryTransforms(to, canvasW, canvasH, settings.symmetry);

  const p = applyPressureCurve(to.pressure, settings.pressureCurve);
  const radius = Math.max(0.8, (settings.size * (settings.pressureSize ? 0.25 + 0.75 * p : 1)) * 0.5);
  const alpha = settings.opacity * (settings.pressureOpacity ? 0.25 + 0.75 * p : 1);
  const rgb = hexToRgb(color);

  ctx.save();

  if (tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
  } else if (tool === 'marker') {
    ctx.globalCompositeOperation = 'source-over';
  }

  for (let s = 0; s < fromPts.length; s++) {
    const a = fromPts[s];
    const b = toPts[s];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const step = Math.max(1, radius * (tool === 'airbrush' ? 0.45 : tool === 'pencil' ? 0.35 : 0.25));
    const count = Math.max(1, Math.ceil(dist / step));

    if (tool === 'brush' || tool === 'eraser') {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle =
        tool === 'eraser'
          ? `rgba(0,0,0,${alpha})`
          : `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
      ctx.lineWidth = radius * 2;
      if (settings.hardness < 0.85) {
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = (1 - settings.hardness) * radius * 0.8;
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (tool === 'pencil') {
      // Graphite pencil with deterministic paper tooth speckles
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const grains = Math.max(4, Math.ceil(radius * 2.2));
        for (let g = 0; g < grains; g++) {
          const seed = Math.sin(x * 12.9898 + y * 78.233 + g * 37.719) * 43758.5453;
          const rnd1 = seed - Math.floor(seed);
          const seed2 = Math.sin(x * 39.346 + y * 11.135 + g * 83.155) * 24634.6345;
          const rnd2 = seed2 - Math.floor(seed2);
          const ang = rnd1 * Math.PI * 2;
          const rad = Math.sqrt(rnd2) * radius;
          ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha * 0.48})`;
          ctx.fillRect(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, 1.5, 1.5);
        }
      }
    } else if (tool === 'marker') {
      // Chisel nib marker
      ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.42, alpha * 0.45)})`;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-Math.PI / 6);
        ctx.fillRect(-radius, -radius * 0.38, radius * 2, radius * 0.76);
        ctx.restore();
      }
    } else if (tool === 'airbrush') {
      const rAir = Math.max(4, radius * 2.2);
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, rAir);
        grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha * 0.22})`);
        grad.addColorStop(0.55, `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha * 0.08})`);
        grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, rAir, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export function drawGeometricShape(
  ctx: CanvasRenderingContext2D,
  start: Point2D,
  end: Point2D,
  kind: ShapeKind,
  color: string,
  size: number,
  opacity: number,
  filled: boolean
) {
  const rgb = hexToRgb(color);
  ctx.save();
  ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity})`;
  ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity})`;
  ctx.lineWidth = Math.max(1, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const w = Math.abs(end.x - start.x);
  const h = Math.abs(end.y - start.y);

  ctx.beginPath();
  switch (kind) {
    case 'line':
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      break;
    case 'rect':
      if (filled) ctx.fillRect(x, y, w, h);
      else ctx.strokeRect(x, y, w, h);
      break;
    case 'ellipse':
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    case 'triangle':
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    case 'arc': {
      const mx = (start.x + end.x) / 2;
      const my = (start.y + end.y) / 2 - Math.hypot(w, h) * 0.35;
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(mx, my, end.x, end.y);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Scan an ImageData buffer and compute the tight bounding box around non-transparent pixels.
 */
export function findOpaqueBoundingBox(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 8
): BoundingBox | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[rowOff + x * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  const pad = 2;
  const rx = Math.max(0, minX - pad);
  const ry = Math.max(0, minY - pad);
  const rw = Math.min(width - rx, maxX - minX + 1 + pad * 2);
  const rh = Math.min(height - ry, maxY - minY + 1 + pad * 2);
  return { x: rx, y: ry, width: rw, height: rh };
}
