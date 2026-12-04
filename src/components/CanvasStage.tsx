import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimationLayer,
  BoneDef,
  BonePoseState,
  BrushSettings,
  CelDeskProject,
  LayerTransform,
  LiquifySettings,
  MeshDeformState,
  Point2D,
  PuppetPinDef,
  PuppetPinPoseState,
  RigSubMode,
  SelectionBox,
  ToolType,
  ViewportState,
} from '../types/animation';
import { renderProjectFrame } from '../engine/compositor';
import { hexToRgb, rgbToHex } from '../engine/color';
import {
  applyDirectLiquifyToImageData,
  applyLiquifyToMesh,
  createIdentityMesh,
  evaluateDeformedGrid,
  scanlineFloodFill,
} from '../engine/deform';
import { StrokePoint, drawGeometricShape, drawStrokeSegment, stabilizePoint } from '../engine/drawing';
import { getCachedImage } from '../engine/imageCache';
import {
  evaluateLayerBonePose,
  evaluateLayerMesh,
  evaluateLayerPinPose,
  evaluateLayerTransform,
  resolveActiveCel,
  solveBoneChainFK,
} from '../engine/interpolation';

interface CanvasStageProps {
  project: CelDeskProject;
  currentFrame: number;
  activeLayer: AnimationLayer;
  activeTool: ToolType;
  primaryColor: string;
  brush: BrushSettings;
  liquify: LiquifySettings;
  rigSubMode: RigSubMode;
  viewport: ViewportState;
  selection: SelectionBox | null;
  isPlaying: boolean;
  onUpdateViewport: (patch: Partial<ViewportState>) => void;
  onCommitCelDataUrl: (layerId: string, frame: number, dataUrl: string) => void;
  onPickColor: (hex: string) => void;
  onTapSelectCanvas: (canvasPt: Point2D) => void;
  onUpdateSelection: (next: SelectionBox) => void;
  onSelectionDragEnd: () => void;
  onUpdateMeshLive: (mesh: MeshDeformState, commitHistory: boolean) => void;
  onAddBone: (bone: BoneDef) => void;
  onUpdateBonePoseLive: (pose: BonePoseState, commitHistory: boolean) => void;
  onAddPin: (pin: PuppetPinDef) => void;
  onUpdatePinPoseLive: (pose: PuppetPinPoseState, commitHistory: boolean) => void;
  onUpdateTransformKeyframePoint: (frame: number, x: number, y: number, commitHistory: boolean) => void;
}

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'move';

const HANDLE_LIST: { id: Exclude<HandleId, 'rotate' | 'move'>; nx: number; ny: number; cursor: string }[] = [
  { id: 'nw', nx: 0, ny: 0, cursor: 'nwse-resize' },
  { id: 'n', nx: 0.5, ny: 0, cursor: 'ns-resize' },
  { id: 'ne', nx: 1, ny: 0, cursor: 'nesw-resize' },
  { id: 'e', nx: 1, ny: 0.5, cursor: 'ew-resize' },
  { id: 'se', nx: 1, ny: 1, cursor: 'nwse-resize' },
  { id: 's', nx: 0.5, ny: 1, cursor: 'ns-resize' },
  { id: 'sw', nx: 0, ny: 1, cursor: 'nesw-resize' },
  { id: 'w', nx: 0, ny: 0.5, cursor: 'ew-resize' },
];

export const CanvasStage: React.FC<CanvasStageProps> = ({
  project,
  currentFrame,
  activeLayer,
  activeTool,
  primaryColor,
  brush,
  liquify,
  rigSubMode,
  viewport,
  selection,
  isPlaying,
  onUpdateViewport,
  onCommitCelDataUrl,
  onPickColor,
  onTapSelectCanvas,
  onUpdateSelection,
  onSelectionDragEnd,
  onUpdateMeshLive,
  onAddBone,
  onUpdateBonePoseLive,
  onAddPin,
  onUpdatePinPoseLive,
  onUpdateTransformKeyframePoint,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [renderTick, setRenderTick] = useState(0);
  const [cursorPos, setCursorPos] = useState<Point2D | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);

  // Interactive gesture refs
  const drawingRef = useRef(false);
  const panningRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const lastStrokePtRef = useRef<StrokePoint | null>(null);
  const shapeStartRef = useRef<Point2D | null>(null);
  const workingCelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Selection handle drag state
  const selDragRef = useRef<{
    handle: HandleId;
    startPt: Point2D;
    origSel: SelectionBox;
    startAngle: number;
  } | null>(null);

  // Mesh vertex drag state
  const meshDragRef = useRef<{
    pointIndex: number;
    baseMesh: MeshDeformState;
    startPt: Point2D;
    origDx: number;
    origDy: number;
  } | null>(null);

  // Liquify drag state
  const liquifyDragRef = useRef<{
    lastPt: Point2D;
    workingMesh?: MeshDeformState;
    directCanvas?: HTMLCanvasElement;
    directCtx?: CanvasRenderingContext2D;
    directImageData?: ImageData;
  } | null>(null);

  // Rig drag state
  const boneCreateRef = useRef<{ startPt: Point2D; curPt: Point2D; parentId: string | null } | null>(null);
  const [bonePreview, setBonePreview] = useState<{ start: Point2D; end: Point2D } | null>(null);
  const bonePoseDragRef = useRef<{
    boneId: string;
    jointX: number;
    jointY: number;
    startAngle: number;
    origDelta: number;
    basePose: BonePoseState;
  } | null>(null);
  const pinDragRef = useRef<{
    pinId: string;
    startPt: Point2D;
    origOff: Point2D;
    basePose: PuppetPinPoseState;
  } | null>(null);

  // Motion path keyframe drag state
  const motionNodeDragRef = useRef<{ frame: number; startPt: Point2D; origX: number; origY: number } | null>(null);

  // Track Spacebar for quick canvas pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Ensure stroke scratch canvas matches project dimensions
  const getStrokeCanvas = useCallback(() => {
    if (!strokeCanvasRef.current) {
      strokeCanvasRef.current = document.createElement('canvas');
    }
    if (
      strokeCanvasRef.current.width !== project.width ||
      strokeCanvasRef.current.height !== project.height
    ) {
      strokeCanvasRef.current.width = project.width;
      strokeCanvasRef.current.height = project.height;
    }
    return strokeCanvasRef.current;
  }, [project.width, project.height]);

  // Trigger a clean composite redraw whenever project, frame, overlays, or cached images load
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== project.width || canvas.height !== project.height) {
      canvas.width = project.width;
      canvas.height = project.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderProjectFrame(ctx, project, currentFrame, {
      includeOnionSkin: !isPlaying,
      activeLayerId: activeLayer.id,
      selection,
      liveStrokeCanvas: drawingRef.current ? strokeCanvasRef.current : null,
      liveStrokeLayerId: drawingRef.current ? activeLayer.id : null,
      onAssetLoaded: () => setRenderTick((t) => t + 1),
    });

    // Optional Animation Field Guide Grid (12-field studio rule)
    if (viewport.showGrid && !isPlaying) {
      ctx.save();
      ctx.strokeStyle = 'rgba(45, 91, 136, 0.14)';
      ctx.lineWidth = 1;
      const stepX = project.width / 12;
      const stepY = project.height / 8;
      for (let i = 1; i < 12; i++) {
        ctx.beginPath();
        ctx.moveTo(i * stepX, 0);
        ctx.lineTo(i * stepX, project.height);
        ctx.stroke();
      }
      for (let j = 1; j < 8; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * stepY);
        ctx.lineTo(project.width, j * stepY);
        ctx.stroke();
      }
      // Safe action frame & center crosshair
      ctx.strokeStyle = 'rgba(200, 75, 49, 0.22)';
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(project.width * 0.05, project.height * 0.05, project.width * 0.9, project.height * 0.9);
      ctx.restore();
    }

    // Symmetry axis guides
    if (brush.symmetry !== 'none' && !isPlaying) {
      ctx.save();
      ctx.strokeStyle = 'rgba(45, 91, 136, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      const cx = project.width / 2;
      const cy = project.height / 2;
      if (brush.symmetry === 'vertical' || brush.symmetry === 'quad') {
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, project.height);
        ctx.stroke();
      }
      if (brush.symmetry === 'horizontal' || brush.symmetry === 'quad') {
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(project.width, cy);
        ctx.stroke();
      }
      if (brush.symmetry === 'radial6') {
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(ang) * project.width, cy - Math.sin(ang) * project.width);
          ctx.lineTo(cx + Math.cos(ang) * project.width, cy + Math.sin(ang) * project.width);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }, [project, currentFrame, activeLayer.id, selection, isPlaying, viewport.showGrid, brush.symmetry]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas, renderTick]);

  // Convert client screen pointer coords to project canvas pixel coords (accounting for pan, zoom, and desk rotation)
  const clientToCanvasPoint = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const stage = stageRef.current;
      if (!stage) return { x: 0, y: 0 };
      const rect = stage.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2 + viewport.panX;
      const centerY = rect.top + rect.height / 2 + viewport.panY;

      const dx = (clientX - centerX) / viewport.zoom;
      const dy = (clientY - centerY) / viewport.zoom;

      const rad = (-viewport.rotation * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;

      return {
        x: rx + project.width / 2,
        y: ry + project.height / 2,
      };
    },
    [viewport.panX, viewport.panY, viewport.zoom, viewport.rotation, project.width, project.height]
  );

  // Helper to materialize the active cel onto a scratch canvas for painting/erasing/filling/direct-liquify
  const loadWorkingCelCanvas = useCallback((): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = project.width;
    c.height = project.height;
    const ctx = c.getContext('2d')!;
    const activeCel = resolveActiveCel(activeLayer, currentFrame);
    if (activeCel) {
      const img = getCachedImage(activeCel.dataUrl);
      if (img) ctx.drawImage(img, 0, 0);
    }
    return c;
  }, [project.width, project.height, activeLayer, currentFrame]);

  // Compute current evaluated mesh, bone pose, pin pose, and motion path for SVG overlays
  const currentMesh = useMemo(
    () => evaluateLayerMesh(activeLayer, currentFrame) ?? createIdentityMesh(activeLayer.meshCols, activeLayer.meshRows),
    [activeLayer, currentFrame]
  );
  const currentBonePose = useMemo(() => evaluateLayerBonePose(activeLayer, currentFrame), [activeLayer, currentFrame]);
  const currentPinPose = useMemo(() => evaluateLayerPinPose(activeLayer, currentFrame), [activeLayer, currentFrame]);
  const solvedBones = useMemo(
    () => solveBoneChainFK(activeLayer.bones, currentBonePose),
    [activeLayer.bones, currentBonePose]
  );
  const deformedGrid = useMemo(
    () =>
      evaluateDeformedGrid(
        project.width,
        project.height,
        currentMesh,
        activeLayer.bones,
        currentBonePose,
        activeLayer.pins,
        currentPinPose
      ),
    [project.width, project.height, currentMesh, activeLayer.bones, currentBonePose, activeLayer.pins, currentPinPose]
  );

  // Motion path samples for active layer
  const motionPathData = useMemo(() => {
    if (!viewport.showMotionPaths) return null;
    const kfList = Object.values(activeLayer.keyframes)
      .filter((k) => k.transform)
      .sort((a, b) => a.frame - b.frame);
    if (kfList.length === 0) return null;

    const samples: Point2D[] = [];
    for (let f = 0; f < project.totalFrames; f++) {
      const t: LayerTransform = evaluateLayerTransform(activeLayer, f);
      samples.push({ x: project.width * t.pivotX + t.x, y: project.height * t.pivotY + t.y });
    }
    const nodes = kfList.map((k) => ({
      frame: k.frame,
      x: project.width * k.transform!.pivotX + k.transform!.x,
      y: project.height * k.transform!.pivotY + k.transform!.y,
      tx: k.transform!.x,
      ty: k.transform!.y,
    }));
    return { samples, nodes };
  }, [viewport.showMotionPaths, activeLayer, project.totalFrames, project.width, project.height]);

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    const nextZoom = Math.max(0.2, Math.min(4, Number((viewport.zoom * factor).toFixed(3))));
    onUpdateViewport({ zoom: nextZoom });
  };

  // Start canvas pointer interaction
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 1 || activeTool === 'hand' || spaceDown) {
      e.currentTarget.setPointerCapture(e.pointerId);
      panningRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
      };
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);
    setCursorPos(pt);

    if (activeTool === 'eyedropper') {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const ix = Math.max(0, Math.min(project.width - 1, Math.floor(pt.x)));
        const iy = Math.max(0, Math.min(project.height - 1, Math.floor(pt.y)));
        const px = ctx?.getImageData(ix, iy, 1, 1).data;
        if (px) {
          onPickColor(rgbToHex({ r: px[0], g: px[1], b: px[2] }));
        }
      }
      return;
    }

    if (activeLayer.locked) return;

    // STRICT Select-Tool One-Tap Selection!
    if (activeTool === 'select') {
      onTapSelectCanvas(pt);
      return;
    }

    // Scanline Flood Fill
    if (activeTool === 'fill') {
      const work = loadWorkingCelCanvas();
      const ctx = work.getContext('2d')!;
      const imgData = ctx.getImageData(0, 0, project.width, project.height);
      const rgb = hexToRgb(primaryColor);
      const filled = scanlineFloodFill(
        imgData.data,
        project.width,
        project.height,
        pt.x,
        pt.y,
        [rgb.r, rgb.g, rgb.b, Math.round(brush.opacity * 255)],
        brush.fillTolerance
      );
      if (filled > 0) {
        ctx.putImageData(imgData, 0, 0);
        onCommitCelDataUrl(activeLayer.id, currentFrame, work.toDataURL('image/png'));
      }
      return;
    }

    // Liquify Tool (Keyframed Mesh OR Direct Pixel Bake)
    if (activeTool === 'liquify') {
      e.currentTarget.setPointerCapture(e.pointerId);
      if (liquify.target === 'mesh') {
        const workingMesh = structuredClone(currentMesh);
        liquifyDragRef.current = { lastPt: pt, workingMesh };
      } else {
        const work = loadWorkingCelCanvas();
        const ctx = work.getContext('2d')!;
        const imgData = ctx.getImageData(0, 0, project.width, project.height);
        liquifyDragRef.current = {
          lastPt: pt,
          directCanvas: work,
          directCtx: ctx,
          directImageData: imgData,
        };
      }
      return;
    }

    // Rig tool: Add Bone or Drop Puppet Pin on canvas surface
    if (activeTool === 'rig') {
      if (rigSubMode === 'bone-add') {
        e.currentTarget.setPointerCapture(e.pointerId);
        // Auto-snap to nearest existing bone end to create a parent-child chain
        let parentId: string | null = null;
        let startPt = pt;
        for (const sb of solvedBones) {
          if (Math.hypot(sb.endX - pt.x, sb.endY - pt.y) < 36) {
            parentId = sb.id;
            startPt = { x: sb.endX, y: sb.endY };
            break;
          }
        }
        boneCreateRef.current = { startPt, curPt: pt, parentId };
        setBonePreview({ start: startPt, end: pt });
      } else if (rigSubMode === 'pin') {
        const newPin: PuppetPinDef = {
          id: `pin-${Date.now()}`,
          name: `Pin ${activeLayer.pins.length + 1}`,
          x: Math.round(pt.x),
          y: Math.round(pt.y),
          radius: 170,
        };
        onAddPin(newPin);
      }
      return;
    }

    // Geometric Shapes
    if (activeTool === 'shape') {
      e.currentTarget.setPointerCapture(e.pointerId);
      drawingRef.current = true;
      shapeStartRef.current = pt;
      const sc = getStrokeCanvas();
      sc.getContext('2d')!.clearRect(0, 0, project.width, project.height);
      return;
    }

    // Pressure-Sensitive Drawing Tools (Brush, Pencil, Marker, Airbrush, Eraser)
    if (
      activeTool === 'brush' ||
      activeTool === 'pencil' ||
      activeTool === 'marker' ||
      activeTool === 'airbrush' ||
      activeTool === 'eraser'
    ) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drawingRef.current = true;
      const pressure = e.pressure > 0 ? e.pressure : 0.65;
      const sp: StrokePoint = { x: pt.x, y: pt.y, pressure };
      lastStrokePtRef.current = sp;

      if (activeTool === 'eraser') {
        // Erase directly on a working copy of the cel so destination-out previews cleanly
        const work = loadWorkingCelCanvas();
        workingCelCanvasRef.current = work;
        const wctx = work.getContext('2d')!;
        drawStrokeSegment(wctx, sp, { ...sp, x: sp.x + 0.1 }, 'eraser', primaryColor, brush, project.width, project.height);
        const sc = getStrokeCanvas();
        const sctx = sc.getContext('2d')!;
        sctx.clearRect(0, 0, project.width, project.height);
        sctx.drawImage(work, 0, 0);
        // Push immediately for real-time eraser feedback
        onCommitCelDataUrl(activeLayer.id, currentFrame, work.toDataURL('image/png'));
      } else {
        const sc = getStrokeCanvas();
        const sctx = sc.getContext('2d')!;
        sctx.clearRect(0, 0, project.width, project.height);
        drawStrokeSegment(sctx, sp, { ...sp, x: sp.x + 0.1 }, activeTool, primaryColor, brush, project.width, project.height);
        redrawCanvas();
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panningRef.current) {
      onUpdateViewport({
        panX: panningRef.current.origPanX + (e.clientX - panningRef.current.startX),
        panY: panningRef.current.origPanY + (e.clientY - panningRef.current.startY),
      });
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);
    setCursorPos(pt);

    if (boneCreateRef.current) {
      boneCreateRef.current.curPt = pt;
      setBonePreview({ start: boneCreateRef.current.startPt, end: pt });
      return;
    }

    if (liquifyDragRef.current) {
      const ld = liquifyDragRef.current;
      const dx = pt.x - ld.lastPt.x;
      const dy = pt.y - ld.lastPt.y;
      ld.lastPt = pt;

      if (liquify.target === 'mesh' && ld.workingMesh) {
        ld.workingMesh = applyLiquifyToMesh(
          ld.workingMesh,
          project.width,
          project.height,
          pt.x,
          pt.y,
          dx,
          dy,
          liquify.mode,
          liquify.radius,
          liquify.strength
        );
        onUpdateMeshLive(ld.workingMesh, false);
      } else if (ld.directImageData && ld.directCtx && ld.directCanvas) {
        applyDirectLiquifyToImageData(
          ld.directImageData,
          pt.x,
          pt.y,
          dx,
          dy,
          liquify.mode,
          liquify.radius,
          liquify.strength
        );
        ld.directCtx.putImageData(ld.directImageData, 0, 0);
        // Live preview direct liquify on canvas
        const mainCtx = canvasRef.current?.getContext('2d');
        if (mainCtx) {
          redrawCanvas();
          mainCtx.drawImage(ld.directCanvas, 0, 0);
        }
      }
      return;
    }

    if (!drawingRef.current) return;

    if (activeTool === 'shape' && shapeStartRef.current) {
      const sc = getStrokeCanvas();
      const sctx = sc.getContext('2d')!;
      sctx.clearRect(0, 0, project.width, project.height);
      drawGeometricShape(
        sctx,
        shapeStartRef.current,
        pt,
        brush.shapeKind,
        primaryColor,
        brush.size,
        brush.opacity,
        brush.shapeFilled
      );
      redrawCanvas();
      return;
    }

    if (lastStrokePtRef.current) {
      const pressure = e.pressure > 0 ? e.pressure : 0.65;
      const raw: StrokePoint = { x: pt.x, y: pt.y, pressure };
      const next = stabilizePoint(lastStrokePtRef.current, raw, brush.stabilizer);

      if (activeTool === 'eraser' && workingCelCanvasRef.current) {
        const wctx = workingCelCanvasRef.current.getContext('2d')!;
        drawStrokeSegment(wctx, lastStrokePtRef.current, next, 'eraser', primaryColor, brush, project.width, project.height);
        onCommitCelDataUrl(activeLayer.id, currentFrame, workingCelCanvasRef.current.toDataURL('image/png'));
      } else {
        const sc = getStrokeCanvas();
        const sctx = sc.getContext('2d')!;
        drawStrokeSegment(sctx, lastStrokePtRef.current, next, activeTool, primaryColor, brush, project.width, project.height);
        redrawCanvas();
      }
      lastStrokePtRef.current = next;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (panningRef.current) {
      panningRef.current = null;
      return;
    }

    if (boneCreateRef.current) {
      const { startPt, curPt, parentId } = boneCreateRef.current;
      boneCreateRef.current = null;
      setBonePreview(null);
      const length = Math.hypot(curPt.x - startPt.x, curPt.y - startPt.y);
      if (length >= 16) {
        const bone: BoneDef = {
          id: `bone-${Date.now()}`,
          name: `Bone ${activeLayer.bones.length + 1}`,
          parentId,
          x: Math.round(startPt.x),
          y: Math.round(startPt.y),
          length: Math.round(length),
          restAngle: Math.atan2(curPt.y - startPt.y, curPt.x - startPt.x),
          influenceRadius: Math.max(90, Math.round(length * 0.85)),
        };
        onAddBone(bone);
      }
      return;
    }

    if (liquifyDragRef.current) {
      const ld = liquifyDragRef.current;
      liquifyDragRef.current = null;
      if (liquify.target === 'mesh' && ld.workingMesh) {
        onUpdateMeshLive(ld.workingMesh, true);
      } else if (ld.directCanvas) {
        onCommitCelDataUrl(activeLayer.id, currentFrame, ld.directCanvas.toDataURL('image/png'));
      }
      return;
    }

    if (drawingRef.current) {
      drawingRef.current = false;
      if (activeTool === 'eraser') {
        workingCelCanvasRef.current = null;
      } else {
        const work = loadWorkingCelCanvas();
        const wctx = work.getContext('2d')!;
        const sc = getStrokeCanvas();
        wctx.drawImage(sc, 0, 0);
        sc.getContext('2d')!.clearRect(0, 0, project.width, project.height);
        onCommitCelDataUrl(activeLayer.id, currentFrame, work.toDataURL('image/png'));
      }
      lastStrokePtRef.current = null;
      shapeStartRef.current = null;
    }
  };

  // Global window pointer handlers for SVG overlay drags (Selection handles, Mesh nodes, Bones, Pins, Motion Path nodes)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const pt = clientToCanvasPoint(e.clientX, e.clientY);

      if (selDragRef.current) {
        const { handle, startPt, origSel, startAngle } = selDragRef.current;
        const dx = pt.x - startPt.x;
        const dy = pt.y - startPt.y;

        if (handle === 'move') {
          onUpdateSelection({ ...origSel, x: origSel.x + dx, y: origSel.y + dy });
          return;
        }
        if (handle === 'rotate') {
          const cx = origSel.x + origSel.width / 2;
          const cy = origSel.y + origSel.height / 2;
          const curAng = Math.atan2(pt.y - cy, pt.x - cx);
          const deltaDeg = ((curAng - startAngle) * 180) / Math.PI;
          onUpdateSelection({ ...origSel, rotation: Math.round(origSel.rotation + deltaDeg) });
          return;
        }

        // Rotate delta into local box coordinates for smooth resizing at any angle
        const rad = (-origSel.rotation * Math.PI) / 180;
        const ldx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ldy = dx * Math.sin(rad) + dy * Math.cos(rad);

        let nextX = origSel.x;
        let nextY = origSel.y;
        let nextW = origSel.width;
        let nextH = origSel.height;

        if (handle.includes('e')) nextW = Math.max(16, origSel.width + ldx);
        if (handle.includes('s')) nextH = Math.max(16, origSel.height + ldy);
        if (handle.includes('w')) {
          const clamped = Math.min(origSel.width - 16, ldx);
          nextX = origSel.x + clamped;
          nextW = origSel.width - clamped;
        }
        if (handle.includes('n')) {
          const clamped = Math.min(origSel.height - 16, ldy);
          nextY = origSel.y + clamped;
          nextH = origSel.height - clamped;
        }
        onUpdateSelection({ ...origSel, x: nextX, y: nextY, width: nextW, height: nextH });
        return;
      }

      if (meshDragRef.current) {
        const md = meshDragRef.current;
        const dx = pt.x - md.startPt.x;
        const dy = pt.y - md.startPt.y;
        const nextPoints = md.baseMesh.points.map((p, idx) =>
          idx === md.pointIndex ? { ...p, dx: md.origDx + dx, dy: md.origDy + dy } : p
        );
        onUpdateMeshLive({ ...md.baseMesh, points: nextPoints }, false);
        return;
      }

      if (bonePoseDragRef.current) {
        const bd = bonePoseDragRef.current;
        const curAng = Math.atan2(pt.y - bd.jointY, pt.x - bd.jointX);
        const diff = curAng - bd.startAngle;
        const nextPose: BonePoseState = {
          rotations: { ...bd.basePose.rotations, [bd.boneId]: bd.origDelta + diff },
          translations: { ...bd.basePose.translations },
        };
        onUpdateBonePoseLive(nextPose, false);
        return;
      }

      if (pinDragRef.current) {
        const pd = pinDragRef.current;
        const nextPose: PuppetPinPoseState = {
          offsets: {
            ...pd.basePose.offsets,
            [pd.pinId]: {
              x: pd.origOff.x + (pt.x - pd.startPt.x),
              y: pd.origOff.y + (pt.y - pd.startPt.y),
            },
          },
        };
        onUpdatePinPoseLive(nextPose, false);
        return;
      }

      if (motionNodeDragRef.current) {
        const mn = motionNodeDragRef.current;
        onUpdateTransformKeyframePoint(
          mn.frame,
          Math.round(mn.origX + (pt.x - mn.startPt.x)),
          Math.round(mn.origY + (pt.y - mn.startPt.y)),
          false
        );
      }
    };

    const onUp = () => {
      if (selDragRef.current) {
        selDragRef.current = null;
        onSelectionDragEnd();
      }
      if (meshDragRef.current) {
        meshDragRef.current = null;
        onUpdateMeshLive(currentMesh, true);
      }
      if (bonePoseDragRef.current) {
        bonePoseDragRef.current = null;
        onUpdateBonePoseLive(currentBonePose, true);
      }
      if (pinDragRef.current) {
        pinDragRef.current = null;
        onUpdatePinPoseLive(currentPinPose, true);
      }
      if (motionNodeDragRef.current) {
        const mn = motionNodeDragRef.current;
        motionNodeDragRef.current = null;
        const kf = activeLayer.keyframes[mn.frame]?.transform;
        if (kf) {
          onUpdateTransformKeyframePoint(mn.frame, kf.x, kf.y, true);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [
    clientToCanvasPoint,
    onUpdateSelection,
    onSelectionDragEnd,
    onUpdateMeshLive,
    onUpdateBonePoseLive,
    onUpdatePinPoseLive,
    onUpdateTransformKeyframePoint,
    currentMesh,
    currentBonePose,
    currentPinPose,
    activeLayer.keyframes,
  ]);

  const showSelectionBox = activeTool === 'select' && selection !== null && !isPlaying;
  const showMeshCage = (viewport.showMeshOverlay || activeTool === 'warp') && !isPlaying;
  const showRig = (viewport.showRigOverlay || activeTool === 'rig') && !isPlaying;

  const canvasCursor =
    activeTool === 'hand' || spaceDown
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'select'
        ? 'cursor-default'
        : activeTool === 'eyedropper'
          ? 'cursor-crosshair'
          : 'cursor-crosshair';

  return (
    <div
      ref={stageRef}
      onWheel={handleWheel}
      className="relative flex-1 min-w-0 min-h-0 overflow-hidden lightbox-desk-bg flex items-center justify-center select-none"
    >
      {/* Rotatable / Zoomable Animation Lightbox Sheet + Traditional Peg Bar */}
      <div
        className="relative origin-center will-change-transform"
        style={{
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) rotate(${viewport.rotation}deg) scale(${viewport.zoom})`,
          width: project.width,
          height: project.height,
        }}
      >
        {/* Traditional Acme Animation Peg-Bar Strip mounted above the lightbox cel sheet */}
        <div
          aria-hidden="true"
          className="absolute -top-7 left-1/2 -translate-x-1/2 w-[420px] h-7 bg-[#E7DEC9] border border-[#C6BBA3] rounded-t-md flex items-center justify-between px-12 shadow-xs pointer-events-none"
        >
          <span className="w-3.5 h-3.5 rounded-full bg-[#B7AB93] border border-[#8E836E] shadow-inner" />
          <span className="w-9 h-3 rounded-full bg-[#B7AB93] border border-[#8E836E] shadow-inner" />
          <span className="w-3.5 h-3.5 rounded-full bg-[#B7AB93] border border-[#8E836E] shadow-inner" />
        </div>

        {/* Backlit Animation Sheet Container */}
        <div
          className="relative w-full h-full rounded-[3px] shadow-[0_12px_36px_rgba(48,38,24,0.18),0_0_0_1px_rgba(140,126,104,0.35)] overflow-visible canvas-checker"
        >
          <canvas
            ref={canvasRef}
            data-testid="animation-canvas"
            width={project.width}
            height={project.height}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={() => setCursorPos(null)}
            className={`block w-full h-full rounded-[2px] touch-none ${canvasCursor}`}
          />

          {/* Interactive SVG Overlay Layer (Selection Cage, Mesh Lattice, Liquify Ring, Bones, Pins, Motion Paths) */}
          <svg
            viewBox={`0 0 ${project.width} ${project.height}`}
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          >
            {/* 1. Editable Canvas Motion Paths */}
            {motionPathData && !isPlaying && (
              <g>
                <polyline
                  points={motionPathData.samples.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#C84B31"
                  strokeWidth={2.5 / viewport.zoom}
                  strokeDasharray={`${7 / viewport.zoom} ${5 / viewport.zoom}`}
                />
                {motionPathData.samples.map((p, idx) => (
                  <circle
                    key={`mp-dot-${idx}`}
                    cx={p.x}
                    cy={p.y}
                    r={3 / viewport.zoom}
                    fill={idx === currentFrame ? '#C84B31' : '#FFFFFF'}
                    stroke="#C84B31"
                    strokeWidth={1.5 / viewport.zoom}
                  />
                ))}
                {motionPathData.nodes.map((node) => (
                  <circle
                    key={`mp-node-${node.frame}`}
                    cx={node.x}
                    cy={node.y}
                    r={7 / viewport.zoom}
                    fill={node.frame === currentFrame ? '#C47F17' : '#FFFFFF'}
                    stroke="#1F1D1A"
                    strokeWidth={2 / viewport.zoom}
                    className="pointer-events-auto cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      motionNodeDragRef.current = {
                        frame: node.frame,
                        startPt: clientToCanvasPoint(e.clientX, e.clientY),
                        origX: node.tx,
                        origY: node.ty,
                      };
                    }}
                  />
                ))}
              </g>
            )}

            {/* 2. Mesh & Curve Warp Control Lattice */}
            {showMeshCage && (
              <g>
                {Array.from({ length: deformedGrid.rows + 1 }).map((_, r) => {
                  const pts = [];
                  for (let c = 0; c <= deformedGrid.cols; c++) {
                    const p = deformedGrid.dstPoints[r * (deformedGrid.cols + 1) + c];
                    pts.push(`${p.x},${p.y}`);
                  }
                  return (
                    <polyline
                      key={`mesh-row-${r}`}
                      points={pts.join(' ')}
                      fill="none"
                      stroke="#2D5B88"
                      strokeOpacity="0.65"
                      strokeWidth={1.5 / viewport.zoom}
                    />
                  );
                })}
                {Array.from({ length: deformedGrid.cols + 1 }).map((_, c) => {
                  const pts = [];
                  for (let r = 0; r <= deformedGrid.rows; r++) {
                    const p = deformedGrid.dstPoints[r * (deformedGrid.cols + 1) + c];
                    pts.push(`${p.x},${p.y}`);
                  }
                  return (
                    <polyline
                      key={`mesh-col-${c}`}
                      points={pts.join(' ')}
                      fill="none"
                      stroke="#2D5B88"
                      strokeOpacity="0.65"
                      strokeWidth={1.5 / viewport.zoom}
                    />
                  );
                })}
                {activeTool === 'warp' &&
                  deformedGrid.dstPoints.map((pt, idx) => (
                    <circle
                      key={`mesh-pt-${idx}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={6 / viewport.zoom}
                      fill="#FFFFFF"
                      stroke="#2D5B88"
                      strokeWidth={2 / viewport.zoom}
                      className="pointer-events-auto cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const basePt = currentMesh.points[idx];
                        if (!basePt) return;
                        meshDragRef.current = {
                          pointIndex: idx,
                          baseMesh: structuredClone(currentMesh),
                          startPt: clientToCanvasPoint(e.clientX, e.clientY),
                          origDx: basePt.dx,
                          origDy: basePt.dy,
                        };
                      }}
                    />
                  ))}
              </g>
            )}

            {/* 3. Liquify Brush Ring Cursor */}
            {activeTool === 'liquify' && cursorPos && !isPlaying && (
              <circle
                cx={cursorPos.x}
                cy={cursorPos.y}
                r={liquify.radius}
                fill="rgba(200, 75, 49, 0.06)"
                stroke="#C84B31"
                strokeWidth={2 / viewport.zoom}
                strokeDasharray={`${6 / viewport.zoom} ${4 / viewport.zoom}`}
              />
            )}

            {/* 4. 2D Bone Rig & Puppet Pins Overlay */}
            {showRig && (
              <g>
                {solvedBones.map((sb) => {
                  const angle = Math.atan2(sb.endY - sb.startY, sb.endX - sb.startX);
                  const perpX = -Math.sin(angle);
                  const perpY = Math.cos(angle);
                  const bulge = Math.min(18, sb.length * 0.14);
                  const midX = sb.startX + (sb.endX - sb.startX) * 0.22;
                  const midY = sb.startY + (sb.endY - sb.startY) * 0.22;
                  const poly = [
                    `${sb.startX},${sb.startY}`,
                    `${midX + perpX * bulge},${midY + perpY * bulge}`,
                    `${sb.endX},${sb.endY}`,
                    `${midX - perpX * bulge},${midY - perpY * bulge}`,
                  ].join(' ');
                  return (
                    <g key={sb.id}>
                      <polygon
                        points={poly}
                        fill="rgba(45, 91, 136, 0.22)"
                        stroke="#2D5B88"
                        strokeWidth={2 / viewport.zoom}
                      />
                      {/* Joint Pivot */}
                      <circle
                        cx={sb.startX}
                        cy={sb.startY}
                        r={6.5 / viewport.zoom}
                        fill="#FFFFFF"
                        stroke="#1F1D1A"
                        strokeWidth={2 / viewport.zoom}
                      />
                      {/* Interactive Bone Tip Handle (Pose FK) */}
                      <circle
                        cx={sb.endX}
                        cy={sb.endY}
                        r={8 / viewport.zoom}
                        fill="#C84B31"
                        stroke="#FFFFFF"
                        strokeWidth={2 / viewport.zoom}
                        className={activeTool === 'rig' && rigSubMode === 'bone-pose' ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : ''}
                        onPointerDown={(e) => {
                          if (activeTool !== 'rig' || rigSubMode !== 'bone-pose') return;
                          e.stopPropagation();
                          const p = clientToCanvasPoint(e.clientX, e.clientY);
                          bonePoseDragRef.current = {
                            boneId: sb.id,
                            jointX: sb.startX,
                            jointY: sb.startY,
                            startAngle: Math.atan2(p.y - sb.startY, p.x - sb.startX),
                            origDelta: currentBonePose.rotations[sb.id] ?? 0,
                            basePose: structuredClone(currentBonePose),
                          };
                        }}
                      />
                    </g>
                  );
                })}

                {bonePreview && (
                  <line
                    x1={bonePreview.start.x}
                    y1={bonePreview.start.y}
                    x2={bonePreview.end.x}
                    y2={bonePreview.end.y}
                    stroke="#C84B31"
                    strokeWidth={3 / viewport.zoom}
                    strokeDasharray={`${6 / viewport.zoom} ${4 / viewport.zoom}`}
                  />
                )}

                {/* Puppet Pins */}
                {activeLayer.pins.map((pin) => {
                  const off = currentPinPose.offsets[pin.id] ?? { x: 0, y: 0 };
                  const px = pin.x + off.x;
                  const py = pin.y + off.y;
                  return (
                    <g key={pin.id}>
                      {(Math.abs(off.x) > 1 || Math.abs(off.y) > 1) && (
                        <line
                          x1={pin.x}
                          y1={pin.y}
                          x2={px}
                          y2={py}
                          stroke="#C84B31"
                          strokeWidth={1.5 / viewport.zoom}
                          strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                        />
                      )}
                      <circle
                        cx={px}
                        cy={py}
                        r={9 / viewport.zoom}
                        fill="#C47F17"
                        stroke="#FFFFFF"
                        strokeWidth={2.2 / viewport.zoom}
                        className={activeTool === 'rig' && rigSubMode === 'pin' ? 'pointer-events-auto cursor-move' : ''}
                        onPointerDown={(e) => {
                          if (activeTool !== 'rig' || rigSubMode !== 'pin') return;
                          e.stopPropagation();
                          pinDragRef.current = {
                            pinId: pin.id,
                            startPt: clientToCanvasPoint(e.clientX, e.clientY),
                            origOff: { ...off },
                            basePose: structuredClone(currentPinPose),
                          };
                        }}
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* 5. Strict Select-Tool Bounding Box + 8 Resize Handles + Top Rotation Knob */}
            {showSelectionBox && selection && (
              <g
                data-testid="selection-transform-cage"
                transform={`translate(${selection.x + selection.width / 2}, ${selection.y + selection.height / 2}) rotate(${selection.rotation})`}
              >
                {/* Draggable Bounding Area */}
                <rect
                  x={-selection.width / 2}
                  y={-selection.height / 2}
                  width={selection.width}
                  height={selection.height}
                  fill="rgba(45, 91, 136, 0.04)"
                  stroke="#2D5B88"
                  strokeWidth={2 / viewport.zoom}
                  strokeDasharray={`${6 / viewport.zoom} ${4 / viewport.zoom}`}
                  className="pointer-events-auto cursor-move"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    selDragRef.current = {
                      handle: 'move',
                      startPt: clientToCanvasPoint(e.clientX, e.clientY),
                      origSel: { ...selection },
                      startAngle: 0,
                    };
                  }}
                />

                {/* Top Rotation Stem & Knob */}
                <line
                  x1={0}
                  y1={-selection.height / 2}
                  x2={0}
                  y2={-selection.height / 2 - 34 / viewport.zoom}
                  stroke="#C84B31"
                  strokeWidth={2 / viewport.zoom}
                />
                <circle
                  data-testid="selection-rotate-knob"
                  cx={0}
                  cy={-selection.height / 2 - 34 / viewport.zoom}
                  r={8 / viewport.zoom}
                  fill="#C84B31"
                  stroke="#FFFFFF"
                  strokeWidth={2.2 / viewport.zoom}
                  className="pointer-events-auto cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const p = clientToCanvasPoint(e.clientX, e.clientY);
                    const cx = selection.x + selection.width / 2;
                    const cy = selection.y + selection.height / 2;
                    selDragRef.current = {
                      handle: 'rotate',
                      startPt: p,
                      origSel: { ...selection },
                      startAngle: Math.atan2(p.y - cy, p.x - cx),
                    };
                  }}
                />

                {/* 8 Bounding Resize Handles */}
                {HANDLE_LIST.map((h) => {
                  const hx = (h.nx - 0.5) * selection.width;
                  const hy = (h.ny - 0.5) * selection.height;
                  const size = 10 / viewport.zoom;
                  return (
                    <rect
                      key={h.id}
                      data-testid={`selection-handle-${h.id}`}
                      x={hx - size / 2}
                      y={hy - size / 2}
                      width={size}
                      height={size}
                      rx={1.5 / viewport.zoom}
                      fill="#FFFFFF"
                      stroke="#2D5B88"
                      strokeWidth={2 / viewport.zoom}
                      style={{ cursor: h.cursor }}
                      className="pointer-events-auto"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        selDragRef.current = {
                          handle: h.id,
                          startPt: clientToCanvasPoint(e.clientX, e.clientY),
                          origSel: { ...selection },
                          startAngle: 0,
                        };
                      }}
                    />
                  );
                })}
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Subtle Bottom-Left Canvas Sheet Readout (unboxed quiet metadata) */}
      <div className="absolute bottom-2.5 left-3.5 text-[11px] font-mono tabular-nums text-[#5C564C] pointer-events-none flex items-center gap-2">
        <span>{activeLayer.name}</span>
        <span aria-hidden="true">·</span>
        <span>
          Frame {currentFrame + 1}/{project.totalFrames}
        </span>
        {cursorPos && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {Math.round(cursorPos.x)}, {Math.round(cursorPos.y)}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
