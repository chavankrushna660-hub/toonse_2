import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EASING_PRESETS,
  applyMatrixToPoint,
  evaluateEasing,
  evaluateLayerTransform,
  evaluateWorldLayerMatrix,
  resolveActiveCel,
  solveBoneChainFK,
} from './interpolation';
import { AnimationLayer, DEFAULT_TRANSFORM } from '../types/animation';

function makeTestLayer(partial: Partial<AnimationLayer>): AnimationLayer {
  return {
    id: partial.id ?? 'layer-1',
    name: partial.name ?? 'Layer 1',
    visible: true,
    locked: false,
    solo: false,
    opacity: 1,
    blendMode: 'source-over',
    colorTag: '#C84B31',
    parentLayerId: null,
    parentBoneId: null,
    cels: {},
    emptyFrames: [],
    keyframes: {},
    bones: [],
    pins: [],
    meshCols: 4,
    meshRows: 4,
    ...partial,
  };
}

test('cubic-bezier easing honors step, linear, easeInOut, and overshoot curves', () => {
  assert.equal(evaluateEasing(0, EASING_PRESETS.linear), 0);
  assert.equal(evaluateEasing(1, EASING_PRESETS.linear), 1);
  assert.equal(evaluateEasing(0.5, EASING_PRESETS.linear), 0.5);
  assert.equal(evaluateEasing(0.8, EASING_PRESETS.step), 0);

  const midEaseIn = evaluateEasing(0.5, EASING_PRESETS.easeIn);
  const midEaseOut = evaluateEasing(0.5, EASING_PRESETS.easeOut);
  assert.ok(midEaseIn < 0.45, `easeIn midpoint should lag behind linear: ${midEaseIn}`);
  assert.ok(midEaseOut > 0.55, `easeOut midpoint should lead linear: ${midEaseOut}`);

  const overshootVal = evaluateEasing(0.7, EASING_PRESETS.overshoot);
  assert.ok(overshootVal > 1.0, `overshoot curve should exceed 1.0 before settling: ${overshootVal}`);
});

test('keyframed layer transform interpolates smoothly between frames', () => {
  const layer = makeTestLayer({
    keyframes: {
      0: {
        frame: 0,
        transform: { ...DEFAULT_TRANSFORM, x: 0, rotation: 0 },
        easing: EASING_PRESETS.linear,
      },
      10: {
        frame: 10,
        transform: { ...DEFAULT_TRANSFORM, x: 200, rotation: 90 },
        easing: EASING_PRESETS.linear,
      },
    },
  });

  const mid = evaluateLayerTransform(layer, 5);
  assert.equal(mid.x, 100);
  assert.equal(mid.rotation, 45);
});

test('hierarchical parent-child layer matrices compose correctly', () => {
  const parent = makeTestLayer({
    id: 'parent',
    keyframes: {
      0: {
        frame: 0,
        transform: { ...DEFAULT_TRANSFORM, x: 100, y: 50 },
        easing: EASING_PRESETS.linear,
      },
    },
  });
  const child = makeTestLayer({
    id: 'child',
    parentLayerId: 'parent',
    keyframes: {
      0: {
        frame: 0,
        transform: { ...DEFAULT_TRANSFORM, x: 40, y: -20 },
        easing: EASING_PRESETS.linear,
      },
    },
  });

  const m = evaluateWorldLayerMatrix(child, [parent, child], 0, 1280, 720);
  const pt = applyMatrixToPoint(m, { x: 0, y: 0 });
  assert.ok(Math.abs(pt.x - 140) < 0.01);
  assert.ok(Math.abs(pt.y - 30) < 0.01);
});

test('FK bone chain propagates parent rotation to child bone', () => {
  const bones = [
    { id: 'b1', name: 'Upper', parentId: null, x: 100, y: 100, length: 100, restAngle: 0, influenceRadius: 80 },
    { id: 'b2', name: 'Lower', parentId: 'b1', x: 200, y: 100, length: 80, restAngle: 0, influenceRadius: 80 },
  ];
  const solved = solveBoneChainFK(bones, {
    rotations: { b1: Math.PI / 2 },
    translations: {},
  });
  assert.equal(solved.length, 2);
  // After rotating b1 by +90deg around (100, 100), b1 end and b2 start move to (100, 200)
  assert.ok(Math.abs(solved[0].endX - 100) < 0.01);
  assert.ok(Math.abs(solved[0].endY - 200) < 0.01);
  assert.ok(Math.abs(solved[1].startX - 100) < 0.01);
  assert.ok(Math.abs(solved[1].startY - 200) < 0.01);
  assert.ok(Math.abs(solved[1].endY - 280) < 0.01);
});

test('resolveActiveCel honors extended holds and explicit empty frames', () => {
  const layer = makeTestLayer({
    cels: {
      0: { id: 'c0', dataUrl: 'data:image/png;base64,AAA' },
      5: { id: 'c5', dataUrl: 'data:image/png;base64,BBB' },
    },
    emptyFrames: [3],
  });

  assert.equal(resolveActiveCel(layer, 2)?.celFrame, 0);
  assert.equal(resolveActiveCel(layer, 3), null);
  assert.equal(resolveActiveCel(layer, 4), null);
  assert.equal(resolveActiveCel(layer, 6)?.celFrame, 5);
});
