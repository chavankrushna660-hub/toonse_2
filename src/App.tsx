import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimationLayer,
  AudioTrackState,
  BoneDef,
  BonePoseState,
  BrushSettings,
  CelDeskProject,
  CubicBezierSpec,
  DEFAULT_EASING,
  DEFAULT_TRANSFORM,
  InspectorTab,
  LayerKeyframe,
  LayerTransform,
  LiquifySettings,
  MeshDeformState,
  MoveAutoRecordSettings,
  OnionSkinConfig,
  Point2D,
  PuppetPinDef,
  PuppetPinPoseState,
  RigSubMode,
  SelectionBox,
  ToolType,
  ViewportState,
} from './types/animation';
import { createIdentityMesh, renderDeformedImage } from './engine/deform';
import { findOpaqueBoundingBox } from './engine/drawing';
import { decodeUploadedAudio, saveProjectToLocal } from './engine/exporter';
import { getCachedImage, loadImageAsync } from './engine/imageCache';
import {
  evaluateLayerBonePose,
  evaluateLayerMesh,
  evaluateLayerPinPose,
  evaluateLayerTransform,
  resolveActiveCel,
} from './engine/interpolation';
import { createBouncingBallStarterProject, generateDemoBounceAudio } from './engine/starterProject';
import { CanvasStage } from './components/CanvasStage';
import { ExportModal } from './components/ExportModal';
import { ProjectsModal } from './components/ProjectsModal';
import { RightInspector } from './components/RightInspector';
import { Timeline } from './components/Timeline';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';

const LAYER_COLORS = ['#C84B31', '#2D5B88', '#2B7A57', '#C47F17', '#6B4E71', '#6B6254'];

function computeInitialZoom(projectW: number, projectH: number): number {
  if (typeof window === 'undefined') return 0.7;
  const availW = Math.max(400, window.innerWidth - 370);
  const availH = Math.max(280, window.innerHeight - 295);
  const zx = availW / projectW;
  const zy = availH / projectH;
  return Number(Math.max(0.35, Math.min(0.95, Math.min(zx, zy) * 0.94)).toFixed(2));
}

function renderSelectionOntoDataUrl(sel: SelectionBox, width: number, height: number): Promise<string> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    const drawAll = async () => {
      if (sel.backgroundDataUrl) {
        const bgImg = await loadImageAsync(sel.backgroundDataUrl).catch(() => null);
        if (bgImg) ctx.drawImage(bgImg, 0, 0);
      }
      const img = await loadImageAsync(sel.imageDataUrl).catch(() => null);
      if (img) {
        ctx.save();
        const cx = sel.x + sel.width / 2;
        const cy = sel.y + sel.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate((sel.rotation * Math.PI) / 180);
        if (Math.abs(sel.skewX) > 0.01 || Math.abs(sel.skewY) > 0.01) {
          ctx.transform(
            1,
            Math.tan((sel.skewY * Math.PI) / 180),
            Math.tan((sel.skewX * Math.PI) / 180),
            1,
            0,
            0
          );
        }
        ctx.scale(sel.flipH ? -1 : 1, sel.flipV ? -1 : 1);
        ctx.drawImage(img, -sel.width / 2, -sel.height / 2, sel.width, sel.height);
        ctx.restore();
      }
      resolve(canvas.toDataURL('image/png'));
    };

    void drawAll();
  });
}

export default function App() {
  const [project, setProject] = useState<CelDeskProject>(() => createBouncingBallStarterProject());
  const [historyPast, setHistoryPast] = useState<CelDeskProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<CelDeskProject[]>([]);

  // Start on frame index 2 (Frame 3) so past & future onion-skin ghosts are visible immediately
  const [currentFrame, setCurrentFrame] = useState<number>(2);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-ball');
  const [activeTool, setActiveTool] = useState<ToolType>('brush');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('tool');

  const [primaryColor, setPrimaryColor] = useState<string>('#C84B31');
  const [secondaryColor, setSecondaryColor] = useState<string>('#1F1D1A');
  const [customSwatches, setCustomSwatches] = useState<string[]>([
    '#1F1D1A',
    '#C84B31',
    '#2D5B88',
    '#2B7A57',
    '#E9C46A',
    '#FAF7F0',
  ]);

  const [brush, setBrush] = useState<BrushSettings>({
    size: 12,
    opacity: 1,
    hardness: 0.92,
    stabilizer: 3,
    pressureCurve: 'linear',
    pressureSize: true,
    pressureOpacity: false,
    fillTolerance: 32,
    shapeKind: 'ellipse',
    shapeFilled: false,
    symmetry: 'none',
  });

  const [liquify, setLiquify] = useState<LiquifySettings>({
    mode: 'push',
    target: 'mesh',
    radius: 130,
    strength: 0.65,
  });

  const [rigSubMode, setRigSubMode] = useState<RigSubMode>('bone-pose');

  const [viewport, setViewport] = useState<ViewportState>(() => ({
    zoom: computeInitialZoom(1280, 720),
    panX: 0,
    panY: 10,
    rotation: 0,
    showGrid: false,
    showMotionPaths: false,
    showRigOverlay: true,
    showMeshOverlay: false,
    lightboxBacklight: 0.8,
  }));

  const [selection, setSelection] = useState<SelectionBox | null>(null);
  const [moveSettings, setMoveSettings] = useState<MoveAutoRecordSettings>({
    autoRecordControls: false,
    autoRecordDrag: false,
    stepPx: 24,
    rotateStepDeg: 10,
    scaleStepPct: 10,
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const audioElemRef = useRef<HTMLAudioElement | null>(null);

  const activeLayer = useMemo(
    () => project.layers.find((l) => l.id === activeLayerId) ?? project.layers[0],
    [project.layers, activeLayerId]
  );

  // Push project update with undo history
  const mutateProject = useCallback((updater: (prev: CelDeskProject) => CelDeskProject, recordUndo = true) => {
    setProject((prev) => {
      const next = updater(prev);
      if (recordUndo) {
        setHistoryPast((past) => [...past.slice(-29), prev]);
        setHistoryFuture([]);
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setProject((cur) => {
        setHistoryFuture((fut) => [cur, ...fut.slice(0, 29)]);
        return previous;
      });
      setSelection(null);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setProject((cur) => {
        setHistoryPast((past) => [...past.slice(-29), cur]);
        return next;
      });
      setSelection(null);
      return fut.slice(1);
    });
  }, []);

  // Commit floating selection back onto its cel
  const commitSelectionToCel = useCallback(
    async (selToCommit: SelectionBox | null, targetFrameOverride?: number) => {
      if (!selToCommit) return;
      const bakedUrl = await renderSelectionOntoDataUrl(selToCommit, project.width, project.height);
      const targetFrame = targetFrameOverride ?? selToCommit.frame;

      mutateProject((prev) => {
        const nextTotal = Math.max(prev.totalFrames, targetFrame + 1);
        return {
          ...prev,
          totalFrames: nextTotal,
          layers: prev.layers.map((l) => {
            if (l.id !== selToCommit.layerId) return l;
            return {
              ...l,
              cels: {
                ...l.cels,
                [targetFrame]: { id: `cel-${Date.now()}-${targetFrame}`, dataUrl: bakedUrl },
              },
              emptyFrames: l.emptyFrames.filter((f) => f !== targetFrame),
            };
          }),
        };
      });
    },
    [project.width, project.height, mutateProject]
  );

  // Cleanly swap primary and secondary colors outside any functional setState updater
  const handleSwapColors = useCallback(() => {
    const nextPrimary = secondaryColor;
    const nextSecondary = primaryColor;
    setPrimaryColor(nextPrimary);
    setSecondaryColor(nextSecondary);
  }, [primaryColor, secondaryColor]);

  // Select tool switching with contextual right-panel tab routing
  const handleSelectTool = useCallback(
    (nextTool: ToolType) => {
      if (activeTool === 'select' && nextTool !== 'select' && selection) {
        void commitSelectionToCel(selection);
        setSelection(null);
      }
      setActiveTool(nextTool);
      if (nextTool === 'select') setInspectorTab('move');
      else if (nextTool === 'liquify' || nextTool === 'warp') setInspectorTab('deform');
      else if (nextTool === 'rig') setInspectorTab('rig');
      else if (nextTool !== 'hand' && nextTool !== 'eyedropper') setInspectorTab('tool');
    },
    [activeTool, selection, commitSelectionToCel]
  );

  // Playback timer + synced audio playback
  useEffect(() => {
    if (!isPlaying) {
      if (audioElemRef.current) {
        audioElemRef.current.pause();
      }
      return;
    }

    if (project.audio?.dataUrl && !project.audio.muted) {
      if (!audioElemRef.current || audioElemRef.current.src !== project.audio.dataUrl) {
        audioElemRef.current = new Audio(project.audio.dataUrl);
      }
      audioElemRef.current.volume = project.audio.volume;
      audioElemRef.current.loop = loopPlayback;
      audioElemRef.current.currentTime = Math.max(0, currentFrame / project.fps + project.audio.offsetSec);
      audioElemRef.current.play().catch(() => {});
    }

    const intervalMs = Math.max(16, Math.round(1000 / Math.max(1, project.fps)));
    const timer = window.setInterval(() => {
      setCurrentFrame((prev) => {
        if (prev + 1 >= project.totalFrames) {
          if (loopPlayback) {
            if (audioElemRef.current && project.audio?.dataUrl && !project.audio.muted) {
              audioElemRef.current.currentTime = Math.max(0, project.audio.offsetSec);
            }
            return 0;
          }
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, project.fps, project.totalFrames, loopPlayback, project.audio?.dataUrl, project.audio?.muted, project.audio?.volume]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'm') handleSelectTool('select');
      else if (key === 'b') handleSelectTool('brush');
      else if (key === 'p') handleSelectTool('pencil');
      else if (key === 'k') handleSelectTool('marker');
      else if (key === 'a') handleSelectTool('airbrush');
      else if (key === 'e') handleSelectTool('eraser');
      else if (key === 'g') handleSelectTool('fill');
      else if (key === 'u') handleSelectTool('shape');
      else if (key === 'l') handleSelectTool('liquify');
      else if (key === 'w') handleSelectTool('warp');
      else if (key === 'r') handleSelectTool('rig');
      else if (key === 'i') handleSelectTool('eyedropper');
      else if (key === 'h') handleSelectTool('hand');
      else if (key === 'x') handleSwapColors();
      else if (key === ',') {
        setIsPlaying(false);
        setCurrentFrame((f) => (f - 1 + project.totalFrames) % project.totalFrames);
      } else if (key === '.') {
        setIsPlaying(false);
        setCurrentFrame((f) => (f + 1) % project.totalFrames);
      } else if (e.code === 'Space' && !e.repeat) {
        // Play/Pause on Enter or Shift+Space (Space held pans desk)
      } else if (e.key === 'Enter' && selection) {
        void commitSelectionToCel(selection);
        setSelection(null);
      } else if (e.key === 'Escape' && selection) {
        void commitSelectionToCel(selection);
        setSelection(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleSelectTool, handleSwapColors, project.totalFrames, selection, commitSelectionToCel]);

  // Helper: Select active layer's drawing (tight opaque bbox) — used by strict Select one-tap AND Move button
  const selectActiveCelDrawing = useCallback(
    async (tapPt?: Point2D) => {
      // If user tapped on a different visible layer's opaque pixel while Select is active, check active layer first, then top-to-bottom visible layers!
      const pickLayerAndCel = async (): Promise<{ layer: AnimationLayer; dataUrl: string } | null> => {
        const orderedCandidates: AnimationLayer[] = [
          activeLayer,
          ...[...project.layers].reverse().filter((l) => l.id !== activeLayer.id && l.visible && !l.locked),
        ];

        for (const candidate of orderedCandidates) {
          if (!candidate.visible || candidate.locked) continue;
          const resolved = resolveActiveCel(candidate, currentFrame);
          if (!resolved) continue;

          const img = getCachedImage(resolved.dataUrl) ?? (await loadImageAsync(resolved.dataUrl).catch(() => null));
          if (!img) continue;

          if (!tapPt) {
            return { layer: candidate, dataUrl: resolved.dataUrl };
          }

          // Check if tapped near or inside this layer's opaque content
          const probe = document.createElement('canvas');
          probe.width = project.width;
          probe.height = project.height;
          const pctx = probe.getContext('2d')!;
          pctx.drawImage(img, 0, 0);
          const ix = Math.max(0, Math.min(project.width - 1, Math.floor(tapPt.x)));
          const iy = Math.max(0, Math.min(project.height - 1, Math.floor(tapPt.y)));
          const alpha = pctx.getImageData(ix, iy, 1, 1).data[3];
          if (alpha > 12) {
            return { layer: candidate, dataUrl: resolved.dataUrl };
          }
        }

        // Fallback: if tapped slightly outside the ink stroke, still select active layer's drawing immediately
        const activeResolved = resolveActiveCel(activeLayer, currentFrame);
        if (activeResolved) {
          return { layer: activeLayer, dataUrl: activeResolved.dataUrl };
        }
        return null;
      };

      const picked = await pickLayerAndCel();
      if (!picked) return;

      const img = getCachedImage(picked.dataUrl) ?? (await loadImageAsync(picked.dataUrl).catch(() => null));
      if (!img) return;

      const full = document.createElement('canvas');
      full.width = project.width;
      full.height = project.height;
      const fctx = full.getContext('2d')!;
      fctx.drawImage(img, 0, 0);
      const imgData = fctx.getImageData(0, 0, project.width, project.height);
      const bbox = findOpaqueBoundingBox(imgData.data, project.width, project.height);
      if (!bbox) return;

      const crop = document.createElement('canvas');
      crop.width = bbox.width;
      crop.height = bbox.height;
      const cctx = crop.getContext('2d')!;
      cctx.drawImage(full, bbox.x, bbox.y, bbox.width, bbox.height, 0, 0, bbox.width, bbox.height);

      if (picked.layer.id !== activeLayerId) {
        setActiveLayerId(picked.layer.id);
      }

      setSelection({
        layerId: picked.layer.id,
        frame: currentFrame,
        origX: bbox.x,
        origY: bbox.y,
        origW: bbox.width,
        origH: bbox.height,
        x: bbox.x,
        y: bbox.y,
        width: bbox.width,
        height: bbox.height,
        rotation: 0,
        skewX: 0,
        skewY: 0,
        flipH: false,
        flipV: false,
        imageDataUrl: crop.toDataURL('image/png'),
        backgroundDataUrl: '',
      });
    },
    [activeLayer, activeLayerId, project.layers, project.width, project.height, currentFrame]
  );

  const handleTapSelectCanvas = useCallback(
    (pt: Point2D) => {
      // Strictly when Select tool is active: if already selected, check if tap is outside; otherwise select drawing immediately
      if (selection) {
        const inside =
          pt.x >= selection.x - 16 &&
          pt.x <= selection.x + selection.width + 16 &&
          pt.y >= selection.y - 16 &&
          pt.y <= selection.y + selection.height + 16;
        if (inside) return;
        void commitSelectionToCel(selection).then(() => {
          setSelection(null);
          void selectActiveCelDrawing(pt);
        });
        return;
      }
      void selectActiveCelDrawing(pt);
    },
    [selection, commitSelectionToCel, selectActiveCelDrawing]
  );

  // Commit cel dataUrl from drawing/fill/eraser/direct-liquify
  const handleCommitCelDataUrl = useCallback(
    (layerId: string, frame: number, dataUrl: string) => {
      mutateProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== layerId) return l;
          return {
            ...l,
            cels: { ...l.cels, [frame]: { id: `cel-${Date.now()}-${frame}`, dataUrl } },
            emptyFrames: l.emptyFrames.filter((f) => f !== frame),
          };
        }),
      }));
    },
    [mutateProject]
  );

  // Upsert a keyframe property on the active layer
  const upsertLayerKeyframe = useCallback(
    (
      frame: number,
      patch: Partial<Pick<LayerKeyframe, 'transform' | 'mesh' | 'bonePose' | 'pinPose' | 'easing'>>,
      recordUndo = true
    ) => {
      mutateProject((prev) => ({
        ...prev,
        totalFrames: Math.max(prev.totalFrames, frame + 1),
        layers: prev.layers.map((l) => {
          if (l.id !== activeLayer.id) return l;
          const existing = l.keyframes[frame] ?? { frame, easing: { ...DEFAULT_EASING } };
          return {
            ...l,
            keyframes: {
              ...l.keyframes,
              [frame]: {
                ...existing,
                ...patch,
                frame,
              },
            },
          };
        }),
      }), recordUndo);
    },
    [activeLayer.id, mutateProject]
  );

  // Current evaluated states for right inspector
  const currentTransform = useMemo(() => evaluateLayerTransform(activeLayer, currentFrame), [activeLayer, currentFrame]);
  const currentMesh = useMemo(
    () => evaluateLayerMesh(activeLayer, currentFrame) ?? createIdentityMesh(activeLayer.meshCols, activeLayer.meshRows),
    [activeLayer, currentFrame]
  );
  const currentBonePose = useMemo(() => evaluateLayerBonePose(activeLayer, currentFrame), [activeLayer, currentFrame]);
  const currentPinPose = useMemo(() => evaluateLayerPinPose(activeLayer, currentFrame), [activeLayer, currentFrame]);
  const currentKeyframe = activeLayer.keyframes[currentFrame];
  const activeEasing: CubicBezierSpec = currentKeyframe?.easing ?? DEFAULT_EASING;

  // Record Frame (+1) for Move Tab & Auto-Record
  const recordNextFrameWithSelection = useCallback(
    async (selToRecord: SelectionBox) => {
      const nextFrame = currentFrame + 1;
      await commitSelectionToCel(selToRecord, nextFrame);
      setCurrentFrame(nextFrame);
      setSelection({ ...selToRecord, frame: nextFrame });
    },
    [currentFrame, commitSelectionToCel]
  );

  const handleRecordFrameNext = useCallback(() => {
    if (selection) {
      void recordNextFrameWithSelection(selection);
      return;
    }
    const nextFrame = currentFrame + 1;
    upsertLayerKeyframe(nextFrame, { transform: { ...currentTransform } }, true);
    setCurrentFrame(nextFrame);
  }, [selection, recordNextFrameWithSelection, currentFrame, upsertLayerKeyframe, currentTransform]);

  // Apply Move panel transform helper (handles both SelectionBox and LayerTransform + Auto-Record on Controls)
  const applyMoveTransform = useCallback(
    (
      selUpdater: (s: SelectionBox) => SelectionBox,
      layerUpdater: (t: LayerTransform) => LayerTransform
    ) => {
      if (selection) {
        const nextSel = selUpdater(selection);
        setSelection(nextSel);
        if (moveSettings.autoRecordControls) {
          void recordNextFrameWithSelection(nextSel);
        }
      } else {
        const nextT = layerUpdater(currentTransform);
        if (moveSettings.autoRecordControls) {
          const nextFrame = currentFrame + 1;
          upsertLayerKeyframe(nextFrame, { transform: nextT }, true);
          setCurrentFrame(nextFrame);
        } else {
          upsertLayerKeyframe(currentFrame, { transform: nextT }, true);
        }
      }
    },
    [selection, moveSettings.autoRecordControls, recordNextFrameWithSelection, currentTransform, currentFrame, upsertLayerKeyframe]
  );

  const handleSelectionDragEnd = useCallback(() => {
    if (selection && moveSettings.autoRecordDrag) {
      void recordNextFrameWithSelection(selection);
    }
  }, [selection, moveSettings.autoRecordDrag, recordNextFrameWithSelection]);

  // Bake current mesh/warp/bone/pin deformation directly into the current cel bitmap
  const handleBakeMeshToCel = useCallback(async () => {
    const resolved = resolveActiveCel(activeLayer, currentFrame);
    if (!resolved) return;
    const img = getCachedImage(resolved.dataUrl) ?? (await loadImageAsync(resolved.dataUrl).catch(() => null));
    if (!img) return;
    const c = document.createElement('canvas');
    c.width = project.width;
    c.height = project.height;
    const ctx = c.getContext('2d')!;
    renderDeformedImage(
      ctx,
      img,
      project.width,
      project.height,
      currentMesh,
      activeLayer.bones,
      currentBonePose,
      activeLayer.pins,
      currentPinPose
    );
    const baked = c.toDataURL('image/png');
    mutateProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        if (l.id !== activeLayer.id) return l;
        const nextKfs = { ...l.keyframes };
        if (nextKfs[currentFrame]) {
          nextKfs[currentFrame] = {
            ...nextKfs[currentFrame],
            mesh: createIdentityMesh(l.meshCols, l.meshRows),
          };
        }
        return {
          ...l,
          cels: { ...l.cels, [currentFrame]: { id: `cel-baked-${Date.now()}`, dataUrl: baked } },
          keyframes: nextKfs,
        };
      }),
    }));
  }, [activeLayer, currentFrame, project.width, project.height, currentMesh, currentBonePose, currentPinPose, mutateProject]);

  // Quick Cel Actions on Timeline
  const handleSelectFrameSafe = useCallback(
    (frame: number) => {
      if (selection) {
        void commitSelectionToCel(selection);
        setSelection(null);
      }
      setIsPlaying(false);
      setCurrentFrame(Math.max(0, Math.min(project.totalFrames - 1, frame)));
    },
    [selection, commitSelectionToCel, project.totalFrames]
  );

  const handleInsertKeyframeCel = useCallback(() => {
    const blank = document.createElement('canvas');
    blank.width = project.width;
    blank.height = project.height;
    handleCommitCelDataUrl(activeLayer.id, currentFrame, blank.toDataURL('image/png'));
  }, [project.width, project.height, activeLayer.id, currentFrame, handleCommitCelDataUrl]);

  const handleDuplicateCelNext = useCallback(() => {
    const resolved = resolveActiveCel(activeLayer, currentFrame);
    if (!resolved) return;
    const nextF = currentFrame + 1;
    mutateProject((prev) => ({
      ...prev,
      totalFrames: Math.max(prev.totalFrames, nextF + 1),
      layers: prev.layers.map((l) => {
        if (l.id !== activeLayer.id) return l;
        return {
          ...l,
          cels: { ...l.cels, [nextF]: { id: `cel-dup-${Date.now()}`, dataUrl: resolved.dataUrl } },
          emptyFrames: l.emptyFrames.filter((f) => f !== nextF),
        };
      }),
    }));
    setCurrentFrame(nextF);
  }, [activeLayer, currentFrame, mutateProject]);

  const handleExtendHold = useCallback(
    (delta: 1 | -1) => {
      mutateProject((prev) => {
        const nextTotal = Math.max(2, Math.min(120, prev.totalFrames + delta));
        return {
          ...prev,
          totalFrames: nextTotal,
          layers: prev.layers.map((l) => {
            if (l.id !== activeLayer.id) return l;
            const nextCels: Record<number, { id: string; dataUrl: string }> = {};
            for (const [kStr, cel] of Object.entries(l.cels)) {
              const f = Number(kStr);
              if (f > currentFrame) {
                const shifted = f + delta;
                if (shifted >= 0) nextCels[shifted] = cel;
              } else {
                nextCels[f] = cel;
              }
            }
            return { ...l, cels: nextCels };
          }),
        };
      });
    },
    [activeLayer.id, currentFrame, mutateProject]
  );

  const handleClearCel = useCallback(() => {
    setSelection(null);
    mutateProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        if (l.id !== activeLayer.id) return l;
        const nextCels = { ...l.cels };
        delete nextCels[currentFrame];
        const nextEmpty = l.emptyFrames.includes(currentFrame)
          ? l.emptyFrames
          : [...l.emptyFrames, currentFrame];
        return { ...l, cels: nextCels, emptyFrames: nextEmpty };
      }),
    }));
  }, [activeLayer.id, currentFrame, mutateProject]);

  const handleTweenShift = useCallback(() => {
    // Capture current interpolated transform, mesh, bone pose, and pin pose as a clean keyframe on currentFrame
    upsertLayerKeyframe(
      currentFrame,
      {
        transform: { ...currentTransform },
        mesh: structuredClone(currentMesh),
        bonePose: structuredClone(currentBonePose),
        pinPose: structuredClone(currentPinPose),
        easing: { ...activeEasing },
      },
      true
    );
  }, [currentFrame, currentTransform, currentMesh, currentBonePose, currentPinPose, activeEasing, upsertLayerKeyframe]);

  // Layer Management Actions
  const handleAddLayer = useCallback(() => {
    const idx = project.layers.length + 1;
    const newLayer: AnimationLayer = {
      id: `layer-${Date.now()}`,
      name: `Cel Layer ${idx}`,
      visible: true,
      locked: false,
      solo: false,
      opacity: 1,
      blendMode: 'source-over',
      colorTag: LAYER_COLORS[idx % LAYER_COLORS.length],
      parentLayerId: null,
      parentBoneId: null,
      cels: {},
      emptyFrames: [],
      keyframes: {},
      bones: [],
      pins: [],
      meshCols: 4,
      meshRows: 4,
    };
    mutateProject((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
    setActiveLayerId(newLayer.id);
  }, [project.layers.length, mutateProject]);

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      const target = project.layers.find((l) => l.id === id);
      if (!target) return;
      const clone: AnimationLayer = {
        ...structuredClone(target),
        id: `layer-${Date.now()}`,
        name: `${target.name} Copy`,
      };
      mutateProject((prev) => ({ ...prev, layers: [...prev.layers, clone] }));
      setActiveLayerId(clone.id);
    },
    [project.layers, mutateProject]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      if (project.layers.length <= 1) return;
      mutateProject((prev) => ({
        ...prev,
        layers: prev.layers
          .filter((l) => l.id !== id)
          .map((l) => (l.parentLayerId === id ? { ...l, parentLayerId: null, parentBoneId: null } : l)),
      }));
      if (activeLayerId === id) {
        const remaining = project.layers.find((l) => l.id !== id);
        if (remaining) setActiveLayerId(remaining.id);
      }
    },
    [project.layers, activeLayerId, mutateProject]
  );

  const handleMoveLayer = useCallback(
    (id: string, dir: 'up' | 'down') => {
      mutateProject((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        // Remember layers array is bottom-to-top, so "up" visually increases index
        const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
        if (targetIdx < 0 || targetIdx >= prev.layers.length) return prev;
        const copy = [...prev.layers];
        const [item] = copy.splice(idx, 1);
        copy.splice(targetIdx, 0, item);
        return { ...prev, layers: copy };
      });
    },
    [mutateProject]
  );

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<AnimationLayer>) => {
      mutateProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }));
    },
    [mutateProject]
  );

  // Local Save feedback
  const handleSaveLocal = useCallback(() => {
    const res = saveProjectToLocal(project);
    setSaveFeedback(res.ok ? 'Saved locally' : res.error || 'Save failed');
    window.setTimeout(() => setSaveFeedback(null), 2600);
  }, [project]);

  const handleLoadProject = useCallback((loaded: CelDeskProject) => {
    setSelection(null);
    setIsPlaying(false);
    setProject(loaded);
    setHistoryPast([]);
    setHistoryFuture([]);
    setCurrentFrame(0);
    setActiveLayerId(loaded.layers[loaded.layers.length - 1]?.id ?? loaded.layers[0]?.id ?? '');
    setViewport((v) => ({
      ...v,
      zoom: computeInitialZoom(loaded.width, loaded.height),
      panX: 0,
      panY: 10,
      rotation: 0,
    }));
  }, []);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-[#EDE7DB] text-[#1F1D1A]"
      data-frame={currentFrame + 1}
      data-playing={isPlaying ? 'true' : 'false'}
      data-tool={activeTool}
    >
      {/* Top Studio Header */}
      <TopBar
        projectName={project.name}
        canvasWidth={project.width}
        canvasHeight={project.height}
        fps={project.fps}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onionEnabled={project.onionSkin.enabled}
        viewport={viewport}
        saveFeedback={saveFeedback}
        onRenameProject={(name) => mutateProject((p) => ({ ...p, name }), false)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleOnion={() =>
          mutateProject(
            (p) => ({ ...p, onionSkin: { ...p.onionSkin, enabled: !p.onionSkin.enabled } }),
            false
          )
        }
        onUpdateViewport={(patch) => setViewport((v) => ({ ...v, ...patch }))}
        onResetView={() =>
          setViewport((v) => ({
            ...v,
            zoom: computeInitialZoom(project.width, project.height),
            panX: 0,
            panY: 10,
            rotation: 0,
          }))
        }
        onSaveLocal={handleSaveLocal}
        onOpenProjects={() => setShowProjectsModal(true)}
        onOpenExport={() => {
          if (selection) {
            void commitSelectionToCel(selection);
            setSelection(null);
          }
          setIsPlaying(false);
          setShowExportModal(true);
        }}
      />

      {/* Middle Studio Workbench: Left Toolbar | Warm Lightbox Canvas Stage | Right Tabbed Inspector */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        <Toolbar
          activeTool={activeTool}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          onSelectTool={handleSelectTool}
          onSwapColors={handleSwapColors}
          onOpenColorTab={() => setInspectorTab('color')}
        />

        <CanvasStage
          project={project}
          currentFrame={currentFrame}
          activeLayer={activeLayer}
          activeTool={activeTool}
          primaryColor={primaryColor}
          brush={brush}
          liquify={liquify}
          rigSubMode={rigSubMode}
          viewport={viewport}
          selection={selection}
          isPlaying={isPlaying}
          onUpdateViewport={(patch) => setViewport((v) => ({ ...v, ...patch }))}
          onCommitCelDataUrl={handleCommitCelDataUrl}
          onPickColor={(hex) => {
            setPrimaryColor(hex);
            setInspectorTab('color');
          }}
          onTapSelectCanvas={handleTapSelectCanvas}
          onUpdateSelection={(next) => setSelection(next)}
          onSelectionDragEnd={handleSelectionDragEnd}
          onUpdateMeshLive={(mesh, commitHistory) =>
            upsertLayerKeyframe(currentFrame, { mesh }, commitHistory)
          }
          onAddBone={(bone: BoneDef) => {
            handleUpdateLayer(activeLayer.id, { bones: [...activeLayer.bones, bone] });
          }}
          onUpdateBonePoseLive={(bonePose: BonePoseState, commitHistory: boolean) =>
            upsertLayerKeyframe(currentFrame, { bonePose }, commitHistory)
          }
          onAddPin={(pin: PuppetPinDef) => {
            handleUpdateLayer(activeLayer.id, { pins: [...activeLayer.pins, pin] });
          }}
          onUpdatePinPoseLive={(pinPose: PuppetPinPoseState, commitHistory: boolean) =>
            upsertLayerKeyframe(currentFrame, { pinPose }, commitHistory)
          }
          onUpdateTransformKeyframePoint={(frame, x, y, commitHistory) => {
            const base = activeLayer.keyframes[frame]?.transform ?? evaluateLayerTransform(activeLayer, frame);
            upsertLayerKeyframe(frame, { transform: { ...base, x, y } }, commitHistory);
          }}
        />

        <RightInspector
          activeTab={inspectorTab}
          onChangeTab={setInspectorTab}
          activeTool={activeTool}
          onSelectTool={handleSelectTool}
          brush={brush}
          onUpdateBrush={(patch) => setBrush((b) => ({ ...b, ...patch }))}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          customSwatches={customSwatches}
          onChangePrimary={(hex) => setPrimaryColor(hex)}
          onChangeSecondary={(hex) => setSecondaryColor(hex)}
          onSwapColors={handleSwapColors}
          onAddSwatch={(hex) =>
            setCustomSwatches((prev) => (prev.includes(hex) ? prev : [...prev.slice(-15), hex]))
          }
          // Move props
          selection={selection}
          layerTransform={currentTransform}
          moveSettings={moveSettings}
          currentFrame={currentFrame}
          totalFrames={project.totalFrames}
          hasTransformKeyframe={Boolean(currentKeyframe?.transform)}
          onSelectWholeDrawing={() => {
            if (activeTool !== 'select') setActiveTool('select');
            void selectActiveCelDrawing();
          }}
          onCommitSelection={() => {
            if (selection) {
              void commitSelectionToCel(selection);
              setSelection(null);
            }
          }}
          onUpdateMoveSettings={(patch) => setMoveSettings((m) => ({ ...m, ...patch }))}
          onStepMove={(dx, dy) =>
            applyMoveTransform(
              (s) => ({ ...s, x: s.x + dx, y: s.y + dy }),
              (t) => ({ ...t, x: t.x + dx, y: t.y + dy })
            )
          }
          onScaleDelta={(factor) =>
            applyMoveTransform(
              (s) => {
                const nw = Math.max(12, s.width * factor);
                const nh = Math.max(12, s.height * factor);
                return {
                  ...s,
                  x: s.x + (s.width - nw) / 2,
                  y: s.y + (s.height - nh) / 2,
                  width: nw,
                  height: nh,
                };
              },
              (t) => ({
                ...t,
                scaleX: Number(Math.max(0.1, t.scaleX * factor).toFixed(3)),
                scaleY: Number(Math.max(0.1, t.scaleY * factor).toFixed(3)),
              })
            )
          }
          onRotateDelta={(deg) =>
            applyMoveTransform(
              (s) => ({ ...s, rotation: s.rotation + deg }),
              (t) => ({ ...t, rotation: t.rotation + deg })
            )
          }
          onSetDimensions={(w, h) =>
            applyMoveTransform(
              (s) => ({
                ...s,
                x: s.x + (s.width - w) / 2,
                y: s.y + (s.height - h) / 2,
                width: w,
                height: h,
              }),
              (t) => ({
                ...t,
                scaleX: Number(Math.max(0.05, w / 100).toFixed(3)),
                scaleY: Number(Math.max(0.05, h / 100).toFixed(3)),
              })
            )
          }
          onSetRotation={(deg) =>
            applyMoveTransform(
              (s) => ({ ...s, rotation: deg }),
              (t) => ({ ...t, rotation: deg })
            )
          }
          onSetSkew={(skewX, skewY) =>
            applyMoveTransform(
              (s) => ({ ...s, skewX, skewY }),
              (t) => ({ ...t, skewX, skewY })
            )
          }
          onFlip={(axis) =>
            applyMoveTransform(
              (s) => (axis === 'h' ? { ...s, flipH: !s.flipH } : { ...s, flipV: !s.flipV }),
              (t) => (axis === 'h' ? { ...t, scaleX: -t.scaleX } : { ...t, scaleY: -t.scaleY })
            )
          }
          onResetTransform={() => {
            if (selection) {
              setSelection({
                ...selection,
                x: selection.origX,
                y: selection.origY,
                width: selection.origW,
                height: selection.origH,
                rotation: 0,
                skewX: 0,
                skewY: 0,
                flipH: false,
                flipV: false,
              });
            } else {
              upsertLayerKeyframe(currentFrame, { transform: { ...DEFAULT_TRANSFORM } }, true);
            }
          }}
          onRecordFrameNext={handleRecordFrameNext}
          onToggleLayerKeyframe={() =>
            upsertLayerKeyframe(currentFrame, { transform: { ...currentTransform } }, true)
          }
          // Deform props
          liquify={liquify}
          meshState={currentMesh}
          hasMeshKeyframe={Boolean(currentKeyframe?.mesh)}
          showMeshOverlay={viewport.showMeshOverlay}
          onUpdateLiquify={(patch) => setLiquify((l) => ({ ...l, ...patch }))}
          onUpdateCurveWarp={(patch) => {
            const nextMesh: MeshDeformState = { ...currentMesh, ...patch };
            upsertLayerKeyframe(currentFrame, { mesh: nextMesh }, true);
          }}
          onChangeMeshGrid={(cols, rows) => {
            handleUpdateLayer(activeLayer.id, { meshCols: cols, meshRows: rows });
            upsertLayerKeyframe(currentFrame, { mesh: createIdentityMesh(cols, rows) }, true);
          }}
          onToggleMeshOverlay={() => setViewport((v) => ({ ...v, showMeshOverlay: !v.showMeshOverlay }))}
          onKeyframeMesh={() => upsertLayerKeyframe(currentFrame, { mesh: structuredClone(currentMesh) }, true)}
          onResetMesh={() =>
            upsertLayerKeyframe(
              currentFrame,
              { mesh: createIdentityMesh(activeLayer.meshCols, activeLayer.meshRows) },
              true
            )
          }
          onBakeMeshToCel={() => void handleBakeMeshToCel()}
          // Rig props
          activeLayer={activeLayer}
          allLayers={project.layers}
          rigSubMode={rigSubMode}
          showRigOverlay={viewport.showRigOverlay}
          hasPoseKeyframe={Boolean(currentKeyframe?.bonePose || currentKeyframe?.pinPose)}
          onSetRigSubMode={setRigSubMode}
          onToggleRigOverlay={() => setViewport((v) => ({ ...v, showRigOverlay: !v.showRigOverlay }))}
          onAddStarterBoneChain={() => {
            const cx = Math.round(project.width * 0.42);
            const cy = Math.round(project.height * 0.48);
            const b1: BoneDef = {
              id: `bone-${Date.now()}-1`,
              name: 'Root Bone',
              parentId: null,
              x: cx,
              y: cy,
              length: 140,
              restAngle: 0,
              influenceRadius: 150,
            };
            const b2: BoneDef = {
              id: `bone-${Date.now()}-2`,
              name: 'Child Bone',
              parentId: b1.id,
              x: cx + 140,
              y: cy,
              length: 120,
              restAngle: 0,
              influenceRadius: 130,
            };
            handleUpdateLayer(activeLayer.id, { bones: [...activeLayer.bones, b1, b2] });
            setActiveTool('rig');
            setRigSubMode('bone-pose');
          }}
          onAddQuickPuppetPins={() => {
            const cx = Math.round(project.width * 0.5);
            const cy = Math.round(project.height * 0.5);
            const pins: PuppetPinDef[] = [
              { id: `pin-${Date.now()}-1`, name: 'Top Pin', x: cx, y: cy - 110, radius: 170 },
              { id: `pin-${Date.now()}-2`, name: 'Center Pin', x: cx, y: cy, radius: 170 },
              { id: `pin-${Date.now()}-3`, name: 'Base Pin', x: cx, y: cy + 110, radius: 170 },
            ];
            handleUpdateLayer(activeLayer.id, { pins: [...activeLayer.pins, ...pins] });
            setActiveTool('rig');
            setRigSubMode('pin');
          }}
          onKeyframeRigPose={() =>
            upsertLayerKeyframe(
              currentFrame,
              {
                bonePose: structuredClone(currentBonePose),
                pinPose: structuredClone(currentPinPose),
              },
              true
            )
          }
          onResetRigPose={() =>
            upsertLayerKeyframe(
              currentFrame,
              {
                bonePose: { rotations: {}, translations: {} },
                pinPose: { offsets: {} },
              },
              true
            )
          }
          onClearBones={() => handleUpdateLayer(activeLayer.id, { bones: [] })}
          onClearPins={() => handleUpdateLayer(activeLayer.id, { pins: [] })}
          onSetParentLayer={(parentLayerId, parentBoneId) =>
            handleUpdateLayer(activeLayer.id, { parentLayerId, parentBoneId })
          }
          // Curve props
          activeEasing={activeEasing}
          showMotionPaths={viewport.showMotionPaths}
          onChangeEasing={(spec) => upsertLayerKeyframe(currentFrame, { easing: spec }, true)}
          onToggleMotionPaths={() => setViewport((v) => ({ ...v, showMotionPaths: !v.showMotionPaths }))}
          onSelectFrame={handleSelectFrameSafe}
          onDeleteKeyframe={(frame) => {
            mutateProject((prev) => ({
              ...prev,
              layers: prev.layers.map((l) => {
                if (l.id !== activeLayer.id) return l;
                const copy = { ...l.keyframes };
                delete copy[frame];
                return { ...l, keyframes: copy };
              }),
            }));
          }}
          // Layers props
          onSelectLayer={(id) => {
            if (selection && selection.layerId !== id) {
              void commitSelectionToCel(selection);
              setSelection(null);
            }
            setActiveLayerId(id);
          }}
          onAddLayer={handleAddLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onMoveLayer={handleMoveLayer}
          onUpdateLayer={handleUpdateLayer}
        />
      </main>

      {/* Bottom Multi-Layer Cel Timeline */}
      <Timeline
        layers={project.layers}
        activeLayerId={activeLayer.id}
        currentFrame={currentFrame}
        totalFrames={project.totalFrames}
        fps={project.fps}
        isPlaying={isPlaying}
        loopPlayback={loopPlayback}
        onionSkin={project.onionSkin}
        audio={project.audio}
        onSelectFrame={handleSelectFrameSafe}
        onSelectLayer={(id) => {
          if (selection && selection.layerId !== id) {
            void commitSelectionToCel(selection);
            setSelection(null);
          }
          setActiveLayerId(id);
        }}
        onTogglePlay={() => {
          if (selection) {
            void commitSelectionToCel(selection);
            setSelection(null);
          }
          setIsPlaying((p) => !p);
        }}
        onToggleLoop={() => setLoopPlayback((l) => !l)}
        onChangeFps={(fps) => mutateProject((p) => ({ ...p, fps }), false)}
        onUpdateOnionSkin={(patch: Partial<OnionSkinConfig>) =>
          mutateProject((p) => ({ ...p, onionSkin: { ...p.onionSkin, ...patch } }), false)
        }
        onUpdateLayer={handleUpdateLayer}
        onAddLayer={handleAddLayer}
        onInsertKeyframeCel={handleInsertKeyframeCel}
        onDuplicateCelNext={handleDuplicateCelNext}
        onExtendHold={handleExtendHold}
        onClearCel={handleClearCel}
        onTweenShift={handleTweenShift}
        onChangeTotalFrames={(nextTotal) => {
          mutateProject((p) => ({ ...p, totalFrames: nextTotal }));
          setCurrentFrame((f) => Math.min(f, nextTotal - 1));
        }}
        onUploadAudio={(file) => {
          void decodeUploadedAudio(file).then((track) => {
            mutateProject((p) => ({ ...p, audio: track }), false);
          });
        }}
        onLoadDemoAudio={() => {
          const demo = generateDemoBounceAudio(project.totalFrames, project.fps);
          mutateProject((p) => ({ ...p, audio: demo }), false);
        }}
        onUpdateAudio={(patch: Partial<AudioTrackState>) =>
          mutateProject((p) => ({ ...p, audio: p.audio ? { ...p.audio, ...patch } : null }), false)
        }
        onRemoveAudio={() => {
          if (audioElemRef.current) {
            audioElemRef.current.pause();
            audioElemRef.current = null;
          }
          mutateProject((p) => ({ ...p, audio: null }), false);
        }}
      />

      {showExportModal && (
        <ExportModal
          project={project}
          currentFrame={currentFrame}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showProjectsModal && (
        <ProjectsModal
          onLoadProject={handleLoadProject}
          onClose={() => setShowProjectsModal(false)}
        />
      )}
    </div>
  );
}
