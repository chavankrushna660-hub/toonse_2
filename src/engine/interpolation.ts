import {
  AnimationLayer,
  BoneDef,
  BonePoseState,
  CubicBezierSpec,
  DEFAULT_EASING,
  DEFAULT_TRANSFORM,
  EasingPreset,
  LayerKeyframe,
  LayerTransform,
  MeshDeformState,
  Point2D,
  PuppetPinPoseState,
} from '../types/animation';

export const EASING_PRESETS: Record<Exclude<EasingPreset, 'custom'>, CubicBezierSpec> = {
  step: { preset: 'step', x1: 0, y1: 0, x2: 0, y2: 0 },
  linear: { preset: 'linear', x1: 0, y1: 0, x2: 1, y2: 1 },
  easeIn: { preset: 'easeIn', x1: 0.42, y1: 0, x2: 1, y2: 1 },
  easeOut: { preset: 'easeOut', x1: 0, y1: 0, x2: 0.58, y2: 1 },
  easeInOut: { preset: 'easeInOut', x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  overshoot: { preset: 'overshoot', x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 },
  bounce: { preset: 'bounce', x1: 0.25, y1: 1.35, x2: 0.5, y2: 0.92 },
};

function sampleBezier(a: number, b: number, t: number): number {
  // B(t) = 3*(1-t)^2*t*a + 3*(1-t)*t^2*b + t^3
  const mt = 1 - t;
  return 3 * mt * mt * t * a + 3 * mt * t * t * b + t * t * t;
}

function sampleBezierDerivative(a: number, b: number, t: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * a + 6 * mt * t * (b - a) + 3 * t * t * (1 - b);
}

/**
 * Evaluate a cubic-bezier easing curve at normalized time u in [0, 1].
 */
export function evaluateEasing(u: number, easing: CubicBezierSpec = DEFAULT_EASING): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (easing.preset === 'step') return 0;
  if (easing.preset === 'linear') return u;

  // Solve X(t) = u for t via Newton-Raphson with bisection fallback
  let t = u;
  for (let i = 0; i < 6; i++) {
    const x = sampleBezier(easing.x1, easing.x2, t) - u;
    if (Math.abs(x) < 1e-5) break;
    const dx = sampleBezierDerivative(easing.x1, easing.x2, t);
    if (Math.abs(dx) < 1e-6) break;
    t -= x / dx;
  }

  if (t < 0 || t > 1 || Number.isNaN(t)) {
    let lo = 0;
    let hi = 1;
    t = u;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      const x = sampleBezier(easing.x1, easing.x2, mid);
      if (x < u) lo = mid;
      else hi = mid;
      t = mid;
    }
  }

  return sampleBezier(easing.y1, easing.y2, Math.max(0, Math.min(1, t)));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpTransform(a: LayerTransform, b: LayerTransform, t: number): LayerTransform {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scaleX: lerp(a.scaleX, b.scaleX, t),
    scaleY: lerp(a.scaleY, b.scaleY, t),
    rotation: lerp(a.rotation, b.rotation, t),
    skewX: lerp(a.skewX, b.skewX, t),
    skewY: lerp(a.skewY, b.skewY, t),
    pivotX: lerp(a.pivotX, b.pivotX, t),
    pivotY: lerp(a.pivotY, b.pivotY, t),
  };
}

export function lerpMesh(a: MeshDeformState, b: MeshDeformState, t: number): MeshDeformState {
  if (a.points.length !== b.points.length) {
    return t < 0.5 ? a : b;
  }
  return {
    cols: a.cols,
    rows: a.rows,
    warpPreset: t < 0.5 ? a.warpPreset : b.warpPreset,
    warpBend: lerp(a.warpBend, b.warpBend, t),
    warpHorizontal: lerp(a.warpHorizontal, b.warpHorizontal, t),
    warpVertical: lerp(a.warpVertical, b.warpVertical, t),
    points: a.points.map((pt, idx) => ({
      u: pt.u,
      v: pt.v,
      dx: lerp(pt.dx, b.points[idx].dx, t),
      dy: lerp(pt.dy, b.points[idx].dy, t),
    })),
  };
}

export function lerpBonePose(a: BonePoseState, b: BonePoseState, t: number): BonePoseState {
  const rotKeys = new Set([...Object.keys(a.rotations), ...Object.keys(b.rotations)]);
  const transKeys = new Set([...Object.keys(a.translations), ...Object.keys(b.translations)]);

  const rotations: Record<string, number> = {};
  for (const id of rotKeys) {
    rotations[id] = lerp(a.rotations[id] ?? 0, b.rotations[id] ?? 0, t);
  }

  const translations: Record<string, Point2D> = {};
  for (const id of transKeys) {
    const pa = a.translations[id] ?? { x: 0, y: 0 };
    const pb = b.translations[id] ?? { x: 0, y: 0 };
    translations[id] = { x: lerp(pa.x, pb.x, t), y: lerp(pa.y, pb.y, t) };
  }

  return { rotations, translations };
}

export function lerpPinPose(a: PuppetPinPoseState, b: PuppetPinPoseState, t: number): PuppetPinPoseState {
  const keys = new Set([...Object.keys(a.offsets), ...Object.keys(b.offsets)]);
  const offsets: Record<string, Point2D> = {};
  for (const id of keys) {
    const pa = a.offsets[id] ?? { x: 0, y: 0 };
    const pb = b.offsets[id] ?? { x: 0, y: 0 };
    offsets[id] = { x: lerp(pa.x, pb.x, t), y: lerp(pa.y, pb.y, t) };
  }
  return { offsets };
}

function findBracketingKeyframes<K extends keyof Pick<LayerKeyframe, 'transform' | 'mesh' | 'bonePose' | 'pinPose'>>(
  keyframes: Record<number, LayerKeyframe>,
  frame: number,
  prop: K
): { prev: LayerKeyframe | null; next: LayerKeyframe | null } {
  const frames = Object.values(keyframes)
    .filter((kf) => kf[prop] !== undefined)
    .sort((a, b) => a.frame - b.frame);

  let prev: LayerKeyframe | null = null;
  let next: LayerKeyframe | null = null;

  for (const kf of frames) {
    if (kf.frame <= frame) {
      prev = kf;
    } else if (!next) {
      next = kf;
      break;
    }
  }
  return { prev, next };
}

export function evaluateLayerTransform(layer: AnimationLayer, frame: number): LayerTransform {
  const { prev, next } = findBracketingKeyframes(layer.keyframes, frame, 'transform');
  if (!prev && !next) return { ...DEFAULT_TRANSFORM };
  if (prev && (!next || prev.frame === frame)) return { ...prev.transform! };
  if (!prev && next) return { ...next.transform! };
  const span = next!.frame - prev!.frame;
  const u = span > 0 ? (frame - prev!.frame) / span : 0;
  const eased = evaluateEasing(u, prev!.easing);
  return lerpTransform(prev!.transform!, next!.transform!, eased);
}

export function evaluateLayerMesh(layer: AnimationLayer, frame: number): MeshDeformState | null {
  const { prev, next } = findBracketingKeyframes(layer.keyframes, frame, 'mesh');
  if (!prev && !next) return null;
  if (prev && (!next || prev.frame === frame)) return prev.mesh!;
  if (!prev && next) return next.mesh!;
  const span = next!.frame - prev!.frame;
  const u = span > 0 ? (frame - prev!.frame) / span : 0;
  const eased = evaluateEasing(u, prev!.easing);
  return lerpMesh(prev!.mesh!, next!.mesh!, eased);
}

export function evaluateLayerBonePose(layer: AnimationLayer, frame: number): BonePoseState {
  const { prev, next } = findBracketingKeyframes(layer.keyframes, frame, 'bonePose');
  if (!prev && !next) return { rotations: {}, translations: {} };
  if (prev && (!next || prev.frame === frame)) return prev.bonePose!;
  if (!prev && next) return next.bonePose!;
  const span = next!.frame - prev!.frame;
  const u = span > 0 ? (frame - prev!.frame) / span : 0;
  const eased = evaluateEasing(u, prev!.easing);
  return lerpBonePose(prev!.bonePose!, next!.bonePose!, eased);
}

export function evaluateLayerPinPose(layer: AnimationLayer, frame: number): PuppetPinPoseState {
  const { prev, next } = findBracketingKeyframes(layer.keyframes, frame, 'pinPose');
  if (!prev && !next) return { offsets: {} };
  if (prev && (!next || prev.frame === frame)) return prev.pinPose!;
  if (!prev && next) return next.pinPose!;
  const span = next!.frame - prev!.frame;
  const u = span > 0 ? (frame - prev!.frame) / span : 0;
  const eased = evaluateEasing(u, prev!.easing);
  return lerpPinPose(prev!.pinPose!, next!.pinPose!, eased);
}

/** 2D affine matrix [a, b, c, d, e, f] compatible with CanvasRenderingContext2D.transform */
export type Matrix2D = [number, number, number, number, number, number];

export function identityMatrix(): Matrix2D {
  return [1, 0, 0, 1, 0, 0];
}

export function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function applyMatrixToPoint(m: Matrix2D, p: Point2D): Point2D {
  return {
    x: m[0] * p.x + m[2] * p.y + m[4],
    y: m[1] * p.x + m[3] * p.y + m[5],
  };
}

export function transformToMatrix(t: LayerTransform, canvasW: number, canvasH: number): Matrix2D {
  const px = t.pivotX * canvasW;
  const py = t.pivotY * canvasH;
  const rad = (t.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const skX = Math.tan((t.skewX * Math.PI) / 180);
  const skY = Math.tan((t.skewY * Math.PI) / 180);

  // Translate to pivot + offset
  const mTranslatePivot: Matrix2D = [1, 0, 0, 1, px + t.x, py + t.y];
  const mRotate: Matrix2D = [cos, sin, -sin, cos, 0, 0];
  const mSkew: Matrix2D = [1, skY, skX, 1, 0, 0];
  const mScale: Matrix2D = [t.scaleX, 0, 0, t.scaleY, 0, 0];
  const mInvPivot: Matrix2D = [1, 0, 0, 1, -px, -py];

  let m = multiplyMatrix(mTranslatePivot, mRotate);
  m = multiplyMatrix(m, mSkew);
  m = multiplyMatrix(m, mScale);
  m = multiplyMatrix(m, mInvPivot);
  return m;
}

export interface SolvedBoneWorld {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  worldAngle: number;
  deltaAngle: number;
  restStartX: number;
  restStartY: number;
  restAngle: number;
  length: number;
  influenceRadius: number;
}

/**
 * Forward Kinematics (FK) solver for a bone chain on a layer.
 */
export function solveBoneChainFK(bones: BoneDef[], pose: BonePoseState): SolvedBoneWorld[] {
  const byId = new Map<string, BoneDef>();
  for (const b of bones) byId.set(b.id, b);

  const solved = new Map<string, SolvedBoneWorld>();

  const solveOne = (bone: BoneDef, depth = 0): SolvedBoneWorld => {
    const existing = solved.get(bone.id);
    if (existing) return existing;
    if (depth > 32) {
      const endX = bone.x + Math.cos(bone.restAngle) * bone.length;
      const endY = bone.y + Math.sin(bone.restAngle) * bone.length;
      return {
        id: bone.id,
        startX: bone.x,
        startY: bone.y,
        endX,
        endY,
        worldAngle: bone.restAngle,
        deltaAngle: 0,
        restStartX: bone.x,
        restStartY: bone.y,
        restAngle: bone.restAngle,
        length: bone.length,
        influenceRadius: bone.influenceRadius,
      };
    }

    const deltaRot = pose.rotations[bone.id] ?? 0;
    const trans = pose.translations[bone.id] ?? { x: 0, y: 0 };

    if (!bone.parentId || !byId.has(bone.parentId)) {
      const startX = bone.x + trans.x;
      const startY = bone.y + trans.y;
      const worldAngle = bone.restAngle + deltaRot;
      const res: SolvedBoneWorld = {
        id: bone.id,
        startX,
        startY,
        endX: startX + Math.cos(worldAngle) * bone.length,
        endY: startY + Math.sin(worldAngle) * bone.length,
        worldAngle,
        deltaAngle: deltaRot,
        restStartX: bone.x,
        restStartY: bone.y,
        restAngle: bone.restAngle,
        length: bone.length,
        influenceRadius: bone.influenceRadius,
      };
      solved.set(bone.id, res);
      return res;
    }

    const parentDef = byId.get(bone.parentId)!;
    const parentSolved = solveOne(parentDef, depth + 1);

    // Offset from parent rest start to this bone's rest start, rotated by parent's accumulated deltaAngle
    const relX = bone.x - parentDef.x;
    const relY = bone.y - parentDef.y;
    const cosP = Math.cos(parentSolved.deltaAngle);
    const sinP = Math.sin(parentSolved.deltaAngle);

    const startX = parentSolved.startX + relX * cosP - relY * sinP + trans.x;
    const startY = parentSolved.startY + relX * sinP + relY * cosP + trans.y;
    const deltaAngle = parentSolved.deltaAngle + deltaRot;
    const worldAngle = bone.restAngle + deltaAngle;

    const res: SolvedBoneWorld = {
      id: bone.id,
      startX,
      startY,
      endX: startX + Math.cos(worldAngle) * bone.length,
      endY: startY + Math.sin(worldAngle) * bone.length,
      worldAngle,
      deltaAngle,
      restStartX: bone.x,
      restStartY: bone.y,
      restAngle: bone.restAngle,
      length: bone.length,
      influenceRadius: bone.influenceRadius,
    };
    solved.set(bone.id, res);
    return res;
  };

  return bones.map((b) => solveOne(b));
}

/**
 * Compute world affine matrix for a layer, traversing parentLayerId hierarchy
 * (and optional parentBoneId attachment) cleanly with cycle protection.
 */
export function evaluateWorldLayerMatrix(
  layer: AnimationLayer,
  allLayers: AnimationLayer[],
  frame: number,
  canvasW: number,
  canvasH: number,
  visited: Set<string> = new Set()
): Matrix2D {
  const localT = evaluateLayerTransform(layer, frame);
  const localM = transformToMatrix(localT, canvasW, canvasH);

  if (!layer.parentLayerId || visited.has(layer.id)) {
    return localM;
  }

  const parent = allLayers.find((l) => l.id === layer.parentLayerId);
  if (!parent) return localM;

  const nextVisited = new Set(visited);
  nextVisited.add(layer.id);
  let parentM = evaluateWorldLayerMatrix(parent, allLayers, frame, canvasW, canvasH, nextVisited);

  // Optional parent bone attachment: inherit parent bone's rigid transform
  if (layer.parentBoneId && parent.bones.length > 0) {
    const pose = evaluateLayerBonePose(parent, frame);
    const solvedBones = solveBoneChainFK(parent.bones, pose);
    const targetBone = solvedBones.find((b) => b.id === layer.parentBoneId);
    if (targetBone) {
      const cos = Math.cos(targetBone.deltaAngle);
      const sin = Math.sin(targetBone.deltaAngle);
      const mToStart: Matrix2D = [1, 0, 0, 1, targetBone.startX, targetBone.startY];
      const mRot: Matrix2D = [cos, sin, -sin, cos, 0, 0];
      const mFromRest: Matrix2D = [1, 0, 0, 1, -targetBone.restStartX, -targetBone.restStartY];
      const boneM = multiplyMatrix(multiplyMatrix(mToStart, mRot), mFromRest);
      parentM = multiplyMatrix(parentM, boneM);
    }
  }

  return multiplyMatrix(parentM, localM);
}

/**
 * Resolve which cel dataUrl is active on `frame` (accounting for extended holds and explicit empty frames).
 */
export function resolveActiveCel(
  layer: AnimationLayer,
  frame: number
): { celFrame: number; dataUrl: string } | null {
  for (let f = frame; f >= 0; f--) {
    if (layer.cels[f]) {
      return { celFrame: f, dataUrl: layer.cels[f].dataUrl };
    }
    if (layer.emptyFrames.includes(f)) {
      return null;
    }
  }
  return null;
}
