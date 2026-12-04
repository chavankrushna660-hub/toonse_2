import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLiquifyToMesh,
  computeCurveWarpOffset,
  createIdentityMesh,
  deformPointByBones,
  deformPointByPins,
  scanlineFloodFill,
} from './deform';
import { findOpaqueBoundingBox } from './drawing';

test('curve warp presets deform center/edge vertices smoothly', () => {
  const arcCenter = computeCurveWarpOffset(0.5, 0.5, 'arc', 50, 0, 0, 1280, 720);
  const arcEdge = computeCurveWarpOffset(0, 0.5, 'arc', 50, 0, 0, 1280, 720);
  assert.ok(arcCenter.y < -50, `Arc center should lift upward: ${arcCenter.y}`);
  assert.ok(Math.abs(arcEdge.y) < 1e-4, `Arc edge should remain anchored: ${arcEdge.y}`);
});

test('liquify push and pull displace nearby mesh points while leaving distant points unchanged', () => {
  const mesh = createIdentityMesh(4, 4);
  const pushed = applyLiquifyToMesh(mesh, 1280, 720, 640, 360, 40, -20, 'push', 250, 0.8);
  const centerIdx = 2 * 5 + 2; // u=0.5, v=0.5 => (640, 360)
  const cornerIdx = 0; // u=0, v=0 => (0, 0)

  assert.ok(pushed.points[centerIdx].dx > 20);
  assert.ok(pushed.points[centerIdx].dy < -10);
  assert.equal(pushed.points[cornerIdx].dx, 0);
  assert.equal(pushed.points[cornerIdx].dy, 0);
});

test('puppet pin deformation moves points near the pin toward the pin offset', () => {
  const pins = [{ id: 'p1', name: 'Pin 1', x: 500, y: 300, radius: 180 }];
  const pose = { offsets: { p1: { x: 60, y: -40 } } };
  const moved = deformPointByPins(505, 302, pins, pose);
  assert.ok(moved.x > 540);
  assert.ok(moved.y < 270);
});

test('bone LBS deformation rotates nearby point with bone pose', () => {
  const bones = [
    { id: 'b1', name: 'Root', parentId: null, x: 200, y: 200, length: 120, restAngle: 0, influenceRadius: 150 },
  ];
  const moved = deformPointByBones(300, 200, bones, {
    rotations: { b1: Math.PI / 2 },
    translations: {},
  });
  assert.ok(Math.abs(moved.x - 200) < 1);
  assert.ok(Math.abs(moved.y - 300) < 1);
});

test('scanlineFloodFill fills contiguous region without leaking across solid border', () => {
  const w = 10;
  const h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  // Draw a vertical wall at x = 5
  for (let y = 0; y < h; y++) {
    const idx = (y * w + 5) * 4;
    data[idx] = 0;
    data[idx + 1] = 0;
    data[idx + 2] = 0;
    data[idx + 3] = 255;
  }

  const filled = scanlineFloodFill(data, w, h, 2, 2, [200, 75, 49, 255], 10);
  assert.equal(filled, 5 * 10); // left half x=0..4
  // Right half x=7 should stay untouched
  const rightIdx = (2 * w + 7) * 4;
  assert.equal(data[rightIdx + 3], 0);
});

test('findOpaqueBoundingBox accurately frames non-transparent pixels', () => {
  const w = 20;
  const h = 20;
  const data = new Uint8ClampedArray(w * h * 4);
  const setPx = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    data[i + 3] = 255;
  };
  setPx(6, 7);
  setPx(12, 14);
  const box = findOpaqueBoundingBox(data, w, h);
  assert.ok(box !== null);
  assert.equal(box.x, 4); // 6 - 2 pad
  assert.equal(box.y, 5); // 7 - 2 pad
  assert.equal(box.width, 11); // (12 - 6 + 1) + 4
  assert.equal(box.height, 12); // (14 - 7 + 1) + 4
});
