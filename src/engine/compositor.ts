import { AnimationLayer, CelDeskProject, SelectionBox } from '../types/animation';
import { hasActiveDeformation, renderDeformedImage } from './deform';
import { getCachedImage, loadImageAsync } from './imageCache';
import {
  evaluateLayerBonePose,
  evaluateLayerMesh,
  evaluateLayerPinPose,
  evaluateWorldLayerMatrix,
  resolveActiveCel,
} from './interpolation';

// Scratch offscreen canvases reused across frames to avoid GC churn
let scratchCanvas: HTMLCanvasElement | null = null;
let tintCanvas: HTMLCanvasElement | null = null;

function ensureScratch(w: number, h: number): HTMLCanvasElement {
  if (!scratchCanvas) scratchCanvas = document.createElement('canvas');
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return scratchCanvas;
}

function ensureTint(w: number, h: number): HTMLCanvasElement {
  if (!tintCanvas) tintCanvas = document.createElement('canvas');
  if (tintCanvas.width !== w || tintCanvas.height !== h) {
    tintCanvas.width = w;
    tintCanvas.height = h;
  }
  return tintCanvas;
}

export interface RenderFrameOptions {
  includeOnionSkin?: boolean;
  activeLayerId?: string;
  selection?: SelectionBox | null;
  liveStrokeCanvas?: HTMLCanvasElement | null;
  liveStrokeLayerId?: string | null;
  onAssetLoaded?: () => void;
}

function drawLayerAtFrame(
  ctx: CanvasRenderingContext2D,
  layer: AnimationLayer,
  allLayers: AnimationLayer[],
  frame: number,
  width: number,
  height: number,
  tintColor: string | null,
  alphaScale: number,
  options: RenderFrameOptions
) {
  const isCurrentFrameActiveSelection =
    !tintColor &&
    options.selection &&
    options.selection.layerId === layer.id &&
    options.selection.frame === frame;

  const activeCel = resolveActiveCel(layer, frame);
  const hasLiveStroke =
    !tintColor && options.liveStrokeCanvas && options.liveStrokeLayerId === layer.id;

  if (!activeCel && !isCurrentFrameActiveSelection && !hasLiveStroke) return;

  const mesh = evaluateLayerMesh(layer, frame);
  const bonePose = evaluateLayerBonePose(layer, frame);
  const pinPose = evaluateLayerPinPose(layer, frame);
  const deformed = hasActiveDeformation(mesh, layer.bones, bonePose, layer.pins, pinPose);
  const matrix = evaluateWorldLayerMatrix(layer, allLayers, frame, width, height);

  const scratch = ensureScratch(width, height);
  const sctx = scratch.getContext('2d')!;
  sctx.clearRect(0, 0, width, height);

  if (isCurrentFrameActiveSelection && options.selection) {
    const sel = options.selection;
    if (sel.backgroundDataUrl) {
      const bgImg = getCachedImage(sel.backgroundDataUrl, options.onAssetLoaded);
      if (bgImg) sctx.drawImage(bgImg, 0, 0);
    }
    const selImg = getCachedImage(sel.imageDataUrl, options.onAssetLoaded);
    if (selImg) {
      sctx.save();
      const cx = sel.x + sel.width / 2;
      const cy = sel.y + sel.height / 2;
      sctx.translate(cx, cy);
      sctx.rotate((sel.rotation * Math.PI) / 180);
      if (Math.abs(sel.skewX) > 0.01 || Math.abs(sel.skewY) > 0.01) {
        sctx.transform(
          1,
          Math.tan((sel.skewY * Math.PI) / 180),
          Math.tan((sel.skewX * Math.PI) / 180),
          1,
          0,
          0
        );
      }
      sctx.scale(sel.flipH ? -1 : 1, sel.flipV ? -1 : 1);
      sctx.drawImage(selImg, -sel.width / 2, -sel.height / 2, sel.width, sel.height);
      sctx.restore();
    }
  } else if (activeCel) {
    const img = getCachedImage(activeCel.dataUrl, options.onAssetLoaded);
    if (img) {
      sctx.drawImage(img, 0, 0);
    }
  }

  if (hasLiveStroke && options.liveStrokeCanvas) {
    sctx.drawImage(options.liveStrokeCanvas, 0, 0);
  }

  let sourceToDraw: HTMLCanvasElement = scratch;

  if (deformed) {
    const defCanvas = ensureTint(width, height);
    const dctx = defCanvas.getContext('2d')!;
    dctx.clearRect(0, 0, width, height);
    renderDeformedImage(dctx, scratch, width, height, mesh, layer.bones, bonePose, layer.pins, pinPose);
    sourceToDraw = defCanvas;
  }

  if (tintColor) {
    const tinted = sourceToDraw === scratch ? ensureTint(width, height) : ensureScratch(width, height);
    const tctx = tinted.getContext('2d')!;
    tctx.clearRect(0, 0, width, height);
    tctx.drawImage(sourceToDraw, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = tintColor;
    tctx.fillRect(0, 0, width, height);
    tctx.globalCompositeOperation = 'source-over';
    sourceToDraw = tinted;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * alphaScale));
  ctx.globalCompositeOperation = tintColor ? 'source-over' : layer.blendMode;
  ctx.transform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.drawImage(sourceToDraw, 0, 0);
  ctx.restore();
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: CelDeskProject,
  frame: number,
  options: RenderFrameOptions = {}
) {
  const { width, height, layers, onionSkin } = project;
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (!project.transparentBg) {
    ctx.fillStyle = project.backgroundColor || '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }

  const anySolo = layers.some((l) => l.solo);
  const visibleLayers = layers.filter((l) => l.visible && (!anySolo || l.solo));

  // 1. Onion Skinning (past & future tinted ghosts)
  if (options.includeOnionSkin && onionSkin.enabled) {
    const onionLayers = onionSkin.showAllLayers
      ? visibleLayers
      : visibleLayers.filter((l) => l.id === options.activeLayerId);

    // Past frames (farthest to nearest)
    for (let offset = onionSkin.prevFrames; offset >= 1; offset--) {
      const f = frame - offset;
      if (f < 0) continue;
      const falloff = (onionSkin.opacity * (onionSkin.prevFrames - offset + 1)) / (onionSkin.prevFrames + 1);
      for (const layer of onionLayers) {
        drawLayerAtFrame(ctx, layer, layers, f, width, height, onionSkin.prevTint, falloff, options);
      }
    }

    // Future frames (farthest to nearest)
    for (let offset = onionSkin.nextFrames; offset >= 1; offset--) {
      const f = frame + offset;
      if (f >= project.totalFrames) continue;
      const falloff = (onionSkin.opacity * (onionSkin.nextFrames - offset + 1)) / (onionSkin.nextFrames + 1);
      for (const layer of onionLayers) {
        drawLayerAtFrame(ctx, layer, layers, f, width, height, onionSkin.nextTint, falloff, options);
      }
    }
  }

  // 2. Main visible layers bottom-to-top
  for (const layer of visibleLayers) {
    drawLayerAtFrame(ctx, layer, layers, frame, width, height, null, 1, options);
  }

  ctx.restore();
}

/**
 * Ensure all cel images for a project are decoded in the image cache before exporting video or sprite sheets.
 */
export async function preloadProjectAssets(project: CelDeskProject): Promise<void> {
  const urls = new Set<string>();
  for (const layer of project.layers) {
    for (const cel of Object.values(layer.cels)) {
      if (cel.dataUrl) urls.add(cel.dataUrl);
    }
  }
  await Promise.all(Array.from(urls).map((u) => loadImageAsync(u).catch(() => null)));
}
