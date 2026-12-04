import { AudioTrackState, CelDeskProject } from '../types/animation';
import { preloadProjectAssets, renderProjectFrame } from './compositor';

const STORAGE_INDEX_KEY = 'celdesk_saved_projects_index_v1';
const STORAGE_ITEM_PREFIX = 'celdesk_project_v1_';

export interface SavedProjectMeta {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  updatedAt: number;
}

export function listSavedProjects(): SavedProjectMeta[] {
  try {
    const raw = localStorage.getItem(STORAGE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveProjectToLocal(project: CelDeskProject): { ok: boolean; error?: string } {
  try {
    const updated = { ...project, updatedAt: Date.now() };
    localStorage.setItem(`${STORAGE_ITEM_PREFIX}${updated.id}`, JSON.stringify(updated));
    const existing = listSavedProjects().filter((m) => m.id !== updated.id);
    const meta: SavedProjectMeta = {
      id: updated.id,
      name: updated.name,
      width: updated.width,
      height: updated.height,
      fps: updated.fps,
      totalFrames: updated.totalFrames,
      updatedAt: updated.updatedAt,
    };
    localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify([meta, ...existing]));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Storage quota exceeded. Try exporting .celdesk.json.',
    };
  }
}

export function loadProjectFromLocal(id: string): CelDeskProject | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_ITEM_PREFIX}${id}`);
    if (!raw) return null;
    return JSON.parse(raw) as CelDeskProject;
  } catch {
    return null;
  }
}

export function deleteSavedProject(id: string): void {
  try {
    localStorage.removeItem(`${STORAGE_ITEM_PREFIX}${id}`);
    const remaining = listSavedProjects().filter((m) => m.id !== id);
    localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(remaining));
  } catch {
    // ignore storage errors
  }
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportProjectArchive(project: CelDeskProject) {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const safeName = (project.name || 'celdesk-project').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
  triggerDownload(blob, `${safeName}.celdesk.json`);
}

export function parseProjectArchive(jsonText: string): CelDeskProject {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.layers)) {
    throw new Error('Invalid .celdesk.json archive format.');
  }
  return parsed as CelDeskProject;
}

export async function exportCurrentFramePng(project: CelDeskProject, frame: number): Promise<string> {
  await preloadProjectAssets(project);
  const canvas = document.createElement('canvas');
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext('2d')!;
  renderProjectFrame(ctx, project, frame, { includeOnionSkin: false });
  return canvas.toDataURL('image/png');
}

export async function exportSpriteSheetPng(
  project: CelDeskProject,
  columns = 4,
  padding = 8
): Promise<{ dataUrl: string; width: number; height: number }> {
  await preloadProjectAssets(project);
  const cols = Math.max(1, Math.min(project.totalFrames, columns));
  const rows = Math.ceil(project.totalFrames / cols);
  // Scale frames to keep sprite sheets fast and crisp
  const scale = project.width > 640 ? 0.5 : 1;
  const cellW = Math.round(project.width * scale);
  const cellH = Math.round(project.height * scale);

  const sheetW = cols * cellW + (cols + 1) * padding;
  const sheetH = rows * cellH + (rows + 1) * padding;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const sctx = sheetCanvas.getContext('2d')!;
  sctx.clearRect(0, 0, sheetW, sheetH);

  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = project.width;
  frameCanvas.height = project.height;
  const fctx = frameCanvas.getContext('2d')!;

  for (let f = 0; f < project.totalFrames; f++) {
    renderProjectFrame(fctx, project, f, { includeOnionSkin: false });
    const col = f % cols;
    const row = Math.floor(f / cols);
    const x = padding + col * (cellW + padding);
    const y = padding + row * (cellH + padding);
    sctx.drawImage(frameCanvas, 0, 0, project.width, project.height, x, y, cellW, cellH);
  }

  return {
    dataUrl: sheetCanvas.toDataURL('image/png'),
    width: sheetW,
    height: sheetH,
  };
}

export interface VideoExportOptions {
  format: 'mp4' | 'webm';
  loops: number;
  includeAudio: boolean;
  bitrateMbps: number;
  onProgress?: (pct: number) => void;
}

export interface VideoExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: string;
  posterUrl: string;
}

export function pickSupportedVideoMime(preferred: 'mp4' | 'webm'): { mimeType: string; extension: string } {
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const list = preferred === 'mp4' ? [...mp4Candidates, ...webmCandidates] : [...webmCandidates, ...mp4Candidates];
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const candidate of list) {
      if (MediaRecorder.isTypeSupported(candidate)) {
        return {
          mimeType: candidate,
          extension: candidate.startsWith('video/mp4') ? 'mp4' : 'webm',
        };
      }
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

/**
 * Renders the complete animation frame-by-frame onto a high-DPI offscreen canvas,
 * optionally mixes the synced audio track via Web Audio MediaStreamDestination,
 * and records real video via MediaRecorder.
 */
export async function exportProjectVideo(
  project: CelDeskProject,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  await preloadProjectAssets(project);

  const canvas = document.createElement('canvas');
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext('2d')!;

  const { mimeType, extension } = pickSupportedVideoMime(options.format);
  const fps = Math.max(1, project.fps);
  const frameDelayMs = 1000 / fps;
  const totalSteps = project.totalFrames * Math.max(1, options.loops);

  const canvasStream = canvas.captureStream(Math.max(24, fps));
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let combinedStream: MediaStream = canvasStream;

  if (options.includeAudio && project.audio?.dataUrl && !project.audio.muted) {
    try {
      const resp = await fetch(project.audio.dataUrl);
      const arrBuf = await resp.arrayBuffer();
      audioCtx = new AudioContext();
      const decoded = await audioCtx.decodeAudioData(arrBuf);
      const dest = audioCtx.createMediaStreamDestination();
      const gain = audioCtx.createGain();
      gain.gain.value = project.audio.volume;
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.loop = options.loops > 1;
      audioSource.connect(gain);
      gain.connect(dest);

      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);
    } catch {
      // Fallback gracefully to video-only if audio decode fails
    }
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: Math.round(options.bitrateMbps * 1_000_000),
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  const videoTrack = canvasStream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;

  // Render first frame before starting recorder so frame 0 is never blank
  renderProjectFrame(ctx, project, 0, { includeOnionSkin: false });
  const posterUrl = canvas.toDataURL('image/png');
  recorder.start(100);
  if (audioSource) {
    audioSource.start(0, Math.max(0, project.audio?.offsetSec || 0));
  }

  for (let step = 0; step < totalSteps; step++) {
    const f = step % project.totalFrames;
    renderProjectFrame(ctx, project, f, { includeOnionSkin: false });
    if (videoTrack && typeof videoTrack.requestFrame === 'function') {
      videoTrack.requestFrame();
    }
    options.onProgress?.(Math.round(((step + 1) / totalSteps) * 100));
    await new Promise((r) => setTimeout(r, frameDelayMs));
  }

  recorder.stop();
  if (audioSource) {
    try {
      audioSource.stop();
    } catch {
      // already stopped
    }
  }
  await stopped;
  if (audioCtx) {
    await audioCtx.close().catch(() => {});
  }

  const blob = new Blob(chunks, { type: mimeType });
  const url = URL.createObjectURL(blob);
  return { blob, url, mimeType, extension, posterUrl };
}

/**
 * Decode an uploaded audio File into an AudioTrackState with real waveform peaks and dataUrl.
 */
export async function decodeUploadedAudio(file: File): Promise<AudioTrackState> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read audio file'));
    reader.readAsDataURL(file);
  });

  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new AudioContext();
  try {
    const audioBuf = await audioCtx.decodeAudioData(arrayBuffer);
    const channel = audioBuf.getChannelData(0);
    const bars = 96;
    const blockSize = Math.max(1, Math.floor(channel.length / bars));
    const waveform: number[] = [];
    for (let b = 0; b < bars; b++) {
      let peak = 0;
      const start = b * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let i = start; i < end; i++) {
        const a = Math.abs(channel[i]);
        if (a > peak) peak = a;
      }
      waveform.push(Number(peak.toFixed(3)));
    }
    return {
      name: file.name,
      duration: audioBuf.duration,
      offsetSec: 0,
      volume: 0.85,
      muted: false,
      waveform,
      dataUrl,
    };
  } finally {
    await audioCtx.close().catch(() => {});
  }
}
