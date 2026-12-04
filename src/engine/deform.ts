import {
  BoneDef,
  BonePoseState,
  CurveWarpPreset,
  LiquifyBrushMode,
  MeshDeformState,
  MeshPoint,
  Point2D,
  PuppetPinDef,
  PuppetPinPoseState,
} from '../types/animation';
import { solveBoneChainFK } from './interpolation';

export function createIdentityMesh(cols = 4, rows = 4): MeshDeformState {
  const points: MeshPoint[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      points.push({
        u: c / cols,
        v: r / rows,
        dx: 0,
        dy: 0,
      });
    }
  }
  return {
    cols,
    rows,
    points,
    warpPreset: 'none',
    warpBend: 0,
    warpHorizontal: 0,
    warpVertical: 0,
  };
}

/**
 * Compute Photoshop-style parametric curve warp displacement (in canvas px)
 * for normalized coordinates (u, v) in [0, 1].
 */
export function computeCurveWarpOffset(
  u: number,
  v: number,
  preset: CurveWarpPreset,
  bendPct: number,
  horizPct: number,
  vertPct: number,
  width: number,
  height: number
): Point2D {
  const bend = bendPct / 100;
  const hDist = horizPct / 100;
  const vDist = vertPct / 100;

  const nu = u * 2 - 1; // -1..1
  const nv = v * 2 - 1; // -1..1

  let dx = 0;
  let dy = 0;

  // Parametric horizontal/vertical perspective taper
  dx += nu * nv * vDist * width * 0.16;
  dy += nu * nv * hDist * height * 0.16;

  if (preset === 'none' || Math.abs(bend) < 1e-4) {
    return { x: dx, y: dy };
  }

  switch (preset) {
    case 'arc': {
      const arch = (1 - nu * nu) * bend * height * 0.28;
      dy -= arch;
      dx += nu * nv * bend * width * 0.08;
      break;
    }
    case 'arch': {
      const arch = Math.cos((nu * Math.PI) / 2) * bend * height * 0.26;
      dy -= arch;
      break;
    }
    case 'bulge': {
      const factor = (1 - nu * nu) * (1 - nv * nv) * bend;
      dx += nu * factor * width * 0.28;
      dy += nv * factor * height * 0.28;
      break;
    }
    case 'flag': {
      dy += Math.sin(nu * Math.PI) * bend * height * 0.22;
      break;
    }
    case 'wave': {
      dy += Math.sin(nu * Math.PI * 2) * bend * height * 0.14;
      dx += Math.cos(nv * Math.PI) * bend * width * 0.05;
      break;
    }
    case 'twist': {
      const r = Math.hypot(nu, nv);
      const angle = Math.max(0, 1 - r * 0.65) * bend * 1.4;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rx = nu * cos - nv * sin;
      const ry = nu * sin + nv * cos;
      dx += (rx - nu) * width * 0.5;
      dy += (ry - nv) * height * 0.5;
      break;
    }
    case 'squeeze': {
      const pinchX = (1 - nv * nv) * bend * 0.35;
      const stretchY = (1 - nu * nu) * bend * 0.22;
      dx -= nu * pinchX * width * 0.5;
      dy += nv * stretchY * height * 0.5;
      break;
    }
  }

  return { x: dx, y: dy };
}

/**
 * Apply a Photoshop-style Liquify brush stroke step (Push, Pull/Stretch, Bloat, Pinch, Twirl, Smooth)
 * non-destructively to a MeshDeformState.
 */
export function applyLiquifyToMesh(
  mesh: MeshDeformState,
  canvasW: number,
  canvasH: number,
  cursorX: number,
  cursorY: number,
  deltaX: number,
  deltaY: number,
  mode: LiquifyBrushMode,
  radius: number,
  strength: number
): MeshDeformState {
  const r2 = radius * radius;
  const nextPoints = mesh.points.map((pt) => {
    const px = pt.u * canvasW + pt.dx;
    const py = pt.v * canvasH + pt.dy;
    const vx = px - cursorX;
    const vy = py - cursorY;
    const dist2 = vx * vx + vy * vy;

    if (dist2 >= r2 || radius <= 1) return pt;

    const dist = Math.sqrt(dist2);
    const falloff = Math.pow(1 - dist / radius, 2);
    const weight = falloff * strength;

    let addX = 0;
    let addY = 0;

    switch (mode) {
      case 'push': {
        addX = deltaX * weight * 1.15;
        addY = deltaY * weight * 1.15;
        break;
      }
      case 'pull': {
        // Elastic stretch pull that stretches more intensely along stroke vector
        addX = deltaX * weight * 1.75;
        addY = deltaY * weight * 1.75;
        break;
      }
      case 'bloat': {
        if (dist > 0.5) {
          addX = (vx / dist) * weight * 18;
          addY = (vy / dist) * weight * 18;
        }
        break;
      }
      case 'pinch': {
        if (dist > 0.5) {
          addX = -(vx / dist) * weight * 18;
          addY = -(vy / dist) * weight * 18;
        }
        break;
      }
      case 'twirlCW':
      case 'twirlCCW': {
        const dir = mode === 'twirlCW' ? 1 : -1;
        const angle = dir * weight * 0.35;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const rx = vx * cos - vy * sin;
        const ry = vx * sin + vy * cos;
        addX = rx - vx;
        addY = ry - vy;
        break;
      }
      case 'smooth': {
        addX = -pt.dx * weight * 0.45;
        addY = -pt.dy * weight * 0.45;
        break;
      }
    }

    return {
      ...pt,
      dx: pt.dx + addX,
      dy: pt.dy + addY,
    };
  });

  return {
    ...mesh,
    points: nextPoints,
  };
}

/**
 * Direct pixel-level Liquify baked directly onto ImageData (for direct per-frame Photoshop liquify).
 */
export function applyDirectLiquifyToImageData(
  imageData: ImageData,
  cx: number,
  cy: number,
  deltaX: number,
  deltaY: number,
  mode: LiquifyBrushMode,
  radius: number,
  strength: number
): ImageData {
  const { width, height, data } = imageData;
  const src = new Uint8ClampedArray(data);

  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));
  const r2 = radius * radius;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const vx = x - cx;
      const vy = y - cy;
      const d2 = vx * vx + vy * vy;
      if (d2 >= r2) continue;

      const dist = Math.sqrt(d2);
      const falloff = Math.pow(1 - dist / radius, 2);
      const w = falloff * strength;

      // Inverse mapping: find where this output pixel samples from
      let sx = x;
      let sy = y;

      switch (mode) {
        case 'push':
          sx = x - deltaX * w;
          sy = y - deltaY * w;
          break;
        case 'pull':
          sx = x - deltaX * w * 1.6;
          sy = y - deltaY * w * 1.6;
          break;
        case 'bloat':
          sx = x - vx * w * 0.35;
          sy = y - vy * w * 0.35;
          break;
        case 'pinch':
          sx = x + vx * w * 0.35;
          sy = y + vy * w * 0.35;
          break;
        case 'twirlCW':
        case 'twirlCCW': {
          const dir = mode === 'twirlCW' ? -1 : 1; // inverse rotation
          const ang = dir * w * 0.4;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          sx = cx + vx * cos - vy * sin;
          sy = cy + vx * sin + vy * cos;
          break;
        }
        case 'smooth':
          // Subtle box blur smoothing inside brush
          sx = x;
          sy = y;
          break;
      }

      // Bilinear sampling
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const fx = sx - ix;
      const fy = sy - iy;
      const dstIdx = (y * width + x) * 4;

      if (ix < 0 || iy < 0 || ix >= width - 1 || iy >= height - 1) {
        data[dstIdx] = 0;
        data[dstIdx + 1] = 0;
        data[dstIdx + 2] = 0;
        data[dstIdx + 3] = 0;
        continue;
      }

      const i00 = (iy * width + ix) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + width * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      for (let c = 0; c < 4; c++) {
        data[dstIdx + c] = Math.round(
          src[i00 + c] * w00 + src[i10 + c] * w10 + src[i01 + c] * w01 + src[i11 + c] * w11
        );
      }
    }
  }

  return imageData;
}

/**
 * Distance from point (px, py) to line segment (ax, ay)-(bx, by).
 */
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Deform a canvas point using Linear Blend Skinning (LBS) from a 2D bone hierarchy.
 */
export function deformPointByBones(
  px: number,
  py: number,
  bones: BoneDef[],
  pose: BonePoseState
): Point2D {
  if (bones.length === 0) return { x: px, y: py };
  const solved = solveBoneChainFK(bones, pose);

  let totalWeight = 0;
  let outX = 0;
  let outY = 0;

  for (const sb of solved) {
    const restEndX = sb.restStartX + Math.cos(sb.restAngle) * sb.length;
    const restEndY = sb.restStartY + Math.sin(sb.restAngle) * sb.length;
    const d = distToSegment(px, py, sb.restStartX, sb.restStartY, restEndX, restEndY);
    const radius = Math.max(40, sb.influenceRadius);
    const w = 1 / Math.pow(d / radius + 0.15, 3);

    // Rigid transform of (px, py) by bone's rest->world transform
    const rx = px - sb.restStartX;
    const ry = py - sb.restStartY;
    const cos = Math.cos(sb.deltaAngle);
    const sin = Math.sin(sb.deltaAngle);
    const tx = sb.startX + rx * cos - ry * sin;
    const ty = sb.startY + rx * sin + ry * cos;

    outX += tx * w;
    outY += ty * w;
    totalWeight += w;
  }

  if (totalWeight <= 1e-6) return { x: px, y: py };
  return { x: outX / totalWeight, y: outY / totalWeight };
}

/**
 * Deform a point using Puppet Pins (Inverse Distance Weighted radial basis deformation).
 */
export function deformPointByPins(
  px: number,
  py: number,
  pins: PuppetPinDef[],
  pinPose: PuppetPinPoseState
): Point2D {
  if (pins.length === 0) return { x: px, y: py };

  let dx = 0;
  let dy = 0;
  let totalW = 0;

  for (const pin of pins) {
    const off = pinPose.offsets[pin.id] ?? { x: 0, y: 0 };
    const dist = Math.hypot(px - pin.x, py - pin.y);
    const radius = Math.max(40, pin.radius);
    const falloff = Math.exp(-(dist * dist) / (2 * radius * radius));
    const w = 1 / (Math.pow(dist / radius, 2.2) + 0.08);
    dx += off.x * w * (0.35 + 0.65 * falloff);
    dy += off.y * w * (0.35 + 0.65 * falloff);
    totalW += w;
  }

  if (totalW <= 1e-6) return { x: px, y: py };
  return { x: px + dx / totalW, y: py + dy / totalW };
}

/**
 * Compute full deformed lattice positions combining Mesh manual/liquify offsets,
 * Curve Warp preset, 2D Bones (LBS), and Puppet Pins.
 */
export function evaluateDeformedGrid(
  width: number,
  height: number,
  mesh: MeshDeformState | null,
  bones: BoneDef[],
  bonePose: BonePoseState,
  pins: PuppetPinDef[],
  pinPose: PuppetPinPoseState
): { cols: number; rows: number; srcPoints: Point2D[]; dstPoints: Point2D[] } {
  const effectiveMesh = mesh ?? createIdentityMesh(bones.length > 0 || pins.length > 0 ? 8 : 4, bones.length > 0 || pins.length > 0 ? 6 : 4);
  const { cols, rows, points } = effectiveMesh;

  const srcPoints: Point2D[] = [];
  const dstPoints: Point2D[] = [];

  for (const pt of points) {
    const sx = pt.u * width;
    const sy = pt.v * height;
    srcPoints.push({ x: sx, y: sy });

    const warpOff = computeCurveWarpOffset(
      pt.u,
      pt.v,
      effectiveMesh.warpPreset,
      effectiveMesh.warpBend,
      effectiveMesh.warpHorizontal,
      effectiveMesh.warpVertical,
      width,
      height
    );

    let dx = sx + pt.dx + warpOff.x;
    let dy = sy + pt.dy + warpOff.y;

    if (bones.length > 0) {
      const boned = deformPointByBones(dx, dy, bones, bonePose);
      dx = boned.x;
      dy = boned.y;
    }

    if (pins.length > 0) {
      const pinned = deformPointByPins(dx, dy, pins, pinPose);
      dx = pinned.x;
      dy = pinned.y;
    }

    dstPoints.push({ x: dx, y: dy });
  }

  return { cols, rows, srcPoints, dstPoints };
}

export function hasActiveDeformation(
  mesh: MeshDeformState | null,
  bones: BoneDef[],
  bonePose: BonePoseState,
  pins: PuppetPinDef[],
  pinPose: PuppetPinPoseState
): boolean {
  if (mesh) {
    if (mesh.warpPreset !== 'none' && Math.abs(mesh.warpBend) > 0.01) return true;
    if (Math.abs(mesh.warpHorizontal) > 0.01 || Math.abs(mesh.warpVertical) > 0.01) return true;
    for (const pt of mesh.points) {
      if (Math.abs(pt.dx) > 0.1 || Math.abs(pt.dy) > 0.1) return true;
    }
  }
  if (bones.length > 0) {
    for (const v of Object.values(bonePose.rotations)) {
      if (Math.abs(v) > 0.001) return true;
    }
    for (const t of Object.values(bonePose.translations)) {
      if (Math.abs(t.x) > 0.1 || Math.abs(t.y) > 0.1) return true;
    }
  }
  if (pins.length > 0) {
    for (const off of Object.values(pinPose.offsets)) {
      if (Math.abs(off.x) > 0.1 || Math.abs(off.y) > 0.1) return true;
    }
  }
  return false;
}

/**
 * Draw one textured triangle using an affine canvas transform (with tiny 0.5px seam bleed).
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const denom = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
  if (Math.abs(denom) < 1e-4) return;

  const a = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / denom;
  const c = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / denom;
  const d = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / denom;
  const e =
    (dx0 * (sx1 * sy2 - sx2 * sy1) +
      dx1 * (sx2 * sy0 - sx0 * sy2) +
      dx2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;
  const f =
    (dy0 * (sx1 * sy2 - sx2 * sy1) +
      dy1 * (sx2 * sy0 - sx0 * sy2) +
      dy2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;

  // Expand clip triangle slightly from centroid to prevent hairline seams between triangles
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const bleed = 0.6;
  const expand = (x: number, y: number) => {
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [x + (vx / len) * bleed, y + (vy / len) * bleed];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Render an image source deformed by mesh / curve warp / bones / puppet pins onto ctx.
 */
export function renderDeformedImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  width: number,
  height: number,
  mesh: MeshDeformState | null,
  bones: BoneDef[],
  bonePose: BonePoseState,
  pins: PuppetPinDef[],
  pinPose: PuppetPinPoseState
) {
  // Subdivide grid cleanly when bones or pins exist so curves remain smooth
  const { cols, rows, srcPoints, dstPoints } = evaluateDeformedGrid(
    width,
    height,
    mesh,
    bones,
    bonePose,
    pins,
    pinPose
  );

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i00 = r * stride + c;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;

      const s00 = srcPoints[i00];
      const s10 = srcPoints[i10];
      const s01 = srcPoints[i01];
      const s11 = srcPoints[i11];

      const d00 = dstPoints[i00];
      const d10 = dstPoints[i10];
      const d01 = dstPoints[i01];
      const d11 = dstPoints[i11];

      drawTexturedTriangle(ctx, img, s00.x, s00.y, s10.x, s10.y, s11.x, s11.y, d00.x, d00.y, d10.x, d10.y, d11.x, d11.y);
      drawTexturedTriangle(ctx, img, s00.x, s00.y, s11.x, s11.y, s01.x, s01.y, d00.x, d00.y, d11.x, d11.y, d01.x, d01.y);
    }
  }
}

/**
 * Fast scanline flood fill on an ImageData buffer.
 * Returns number of pixels filled.
 */
export function scanlineFloodFill(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillRgba: [number, number, number, number],
  tolerance = 28
): number {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return 0;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = fillRgba;
  if (sr === fr && sg === fg && sb === fb && sa === fa) return 0;

  const tol = Math.max(0, Math.min(255, tolerance));
  const visited = new Uint8Array(width * height);

  const matches = (idx: number): boolean => {
    const p = idx * 4;
    return (
      Math.abs(data[p] - sr) <= tol &&
      Math.abs(data[p + 1] - sg) <= tol &&
      Math.abs(data[p + 2] - sb) <= tol &&
      Math.abs(data[p + 3] - sa) <= tol
    );
  };

  const stack: number[] = [sx, sy];
  let filled = 0;

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;

    let left = x;
    while (left >= 0 && !visited[y * width + left] && matches(y * width + left)) {
      left--;
    }
    left++;

    let right = x;
    while (right < width && !visited[y * width + right] && matches(y * width + right)) {
      right++;
    }
    right--;

    let spanAbove = false;
    let spanBelow = false;

    for (let px = left; px <= right; px++) {
      const idx = y * width + px;
      visited[idx] = 1;
      const p = idx * 4;
      data[p] = fr;
      data[p + 1] = fg;
      data[p + 2] = fb;
      data[p + 3] = fa;
      filled++;

      if (y > 0) {
        const upIdx = (y - 1) * width + px;
        const ok = !visited[upIdx] && matches(upIdx);
        if (!spanAbove && ok) {
          stack.push(px, y - 1);
          spanAbove = true;
        } else if (spanAbove && !ok) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const dnIdx = (y + 1) * width + px;
        const ok = !visited[dnIdx] && matches(dnIdx);
        if (!spanBelow && ok) {
          stack.push(px, y + 1);
          spanBelow = true;
        } else if (spanBelow && !ok) {
          spanBelow = false;
        }
      }
    }
  }

  return filled;
}
