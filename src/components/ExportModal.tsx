import React, { useEffect, useState } from 'react';
import { Download, FileJson, Film, Grid2X2, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { CelDeskProject } from '../types/animation';
import {
  VideoExportResult,
  exportCurrentFramePng,
  exportProjectArchive,
  exportProjectVideo,
  exportSpriteSheetPng,
  triggerDownload,
} from '../engine/exporter';

interface ExportModalProps {
  project: CelDeskProject;
  currentFrame: number;
  onClose: () => void;
}

type ExportTab = 'video' | 'spritesheet' | 'frame' | 'archive';

export const ExportModal: React.FC<ExportModalProps> = ({ project, currentFrame, onClose }) => {
  const [tab, setTab] = useState<ExportTab>('video');
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [loops, setLoops] = useState(2);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [bitrateMbps, setBitrateMbps] = useState(6);

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoResult, setVideoResult] = useState<VideoExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [sheetCols, setSheetCols] = useState(4);
  const [sheetPreview, setSheetPreview] = useState<{ dataUrl: string; width: number; height: number } | null>(null);
  const [framePreview, setFramePreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (videoResult?.url) URL.revokeObjectURL(videoResult.url);
    };
  }, [videoResult]);

  const safeSlug = (project.name || 'celdesk-animation').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();

  const handleRenderVideo = async () => {
    setExportError(null);
    setIsExporting(true);
    setProgress(0);
    if (videoResult?.url) URL.revokeObjectURL(videoResult.url);
    setVideoResult(null);

    try {
      const res = await exportProjectVideo(project, {
        format,
        loops,
        includeAudio,
        bitrateMbps,
        onProgress: (p) => setProgress(p),
      });
      setVideoResult(res);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Video export failed in this browser.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleBuildSpriteSheet = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const res = await exportSpriteSheetPng(project, sheetCols, 8);
      setSheetPreview(res);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Sprite sheet export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleBuildFramePng = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const url = await exportCurrentFramePng(project, currentFrame);
      setFramePreview(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'PNG render failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Animation Studio"
      className="fixed inset-0 z-50 bg-[#1F1D1A]/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-[#FAF7F0] border border-[#C5BBA7] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#F3EEE3] border-b border-[#DFD7C8] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1F1D1A]">Export Studio</h2>
            <p className="text-xs text-[#6E6659] font-mono tabular-nums">
              {project.width}×{project.height} · {project.totalFrames} frames · {project.fps} FPS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded hover:bg-[#E5DEC9] text-[#5C564C]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-4 border-b border-[#DFD7C8] bg-[#F1ECE1] text-xs font-semibold">
          {[
            { id: 'video' as ExportTab, label: 'Video (MP4/WebM)', icon: Film },
            { id: 'spritesheet' as ExportTab, label: 'PNG Sprite Sheet', icon: Grid2X2 },
            { id: 'frame' as ExportTab, label: 'Current PNG', icon: ImageIcon },
            { id: 'archive' as ExportTab, label: '.celdesk.json', icon: FileJson },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FAF7F0] text-[#C84B31] border-[#C84B31]'
                    : 'text-[#5C564C] border-transparent hover:text-[#1F1D1A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {exportError && (
            <div className="p-3 rounded bg-[#FDECE9] border border-[#E5B3A9] text-[#9A2D1A]">
              {exportError}
            </div>
          )}

          {tab === 'video' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="exp-format" className="block text-[11px] font-medium text-[#5C564C] mb-1">
                    Container Format
                  </label>
                  <select
                    id="exp-format"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as 'mp4' | 'webm')}
                    className="w-full px-2.5 py-1.5 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A]"
                  >
                    <option value="mp4">MP4 (Auto fallback WebM)</option>
                    <option value="webm">WebM (VP9 / VP8)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="exp-loops" className="block text-[11px] font-medium text-[#5C564C] mb-1">
                    Repeat Loops
                  </label>
                  <select
                    id="exp-loops"
                    value={loops}
                    onChange={(e) => setLoops(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A] font-mono"
                  >
                    <option value={1}>1× ({(project.totalFrames / project.fps).toFixed(1)}s)</option>
                    <option value={2}>2× ({((project.totalFrames * 2) / project.fps).toFixed(1)}s)</option>
                    <option value={4}>4× ({((project.totalFrames * 4) / project.fps).toFixed(1)}s)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="exp-bitrate" className="block text-[11px] font-medium text-[#5C564C] mb-1">
                    Bitrate Quality
                  </label>
                  <select
                    id="exp-bitrate"
                    value={bitrateMbps}
                    onChange={(e) => setBitrateMbps(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A] font-mono"
                  >
                    <option value={3}>3 Mbps (Standard)</option>
                    <option value={6}>6 Mbps (HD Crisp)</option>
                    <option value={12}>12 Mbps (Studio Master)</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center justify-between p-2.5 rounded bg-white border border-[#E2DACB] cursor-pointer">
                <div>
                  <div className="font-semibold text-[#1F1D1A]">Mix Audio Track into Video</div>
                  <div className="text-[11px] text-[#6E6659]">
                    {project.audio
                      ? `Synced track: ${project.audio.name}`
                      : 'No audio track loaded — video will export silently.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includeAudio}
                  disabled={!project.audio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  className="w-4 h-4 accent-[#C84B31]"
                />
              </label>

              {isExporting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[#1F1D1A] font-medium">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C84B31]" />
                      Rendering high-DPI frames via MediaRecorder...
                    </span>
                    <span className="font-mono tabular-nums">{progress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E5DEC9] overflow-hidden">
                    <div
                      className="h-full bg-[#C84B31] transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {videoResult && (
                <div className="space-y-2.5 p-3 rounded-md bg-white border border-[#D8D0C0]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#2B7A57]">
                      Video Ready ({videoResult.extension.toUpperCase()} · {(videoResult.blob.size / 1024).toFixed(0)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerDownload(videoResult.blob, `${safeSlug}.${videoResult.extension}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#2B7A57] hover:bg-[#226245] text-white font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .{videoResult.extension}</span>
                    </button>
                  </div>
                  <video
                    src={videoResult.url}
                    poster={videoResult.posterUrl}
                    controls
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full aspect-video object-contain rounded border border-[#E2DACB] bg-[#FAF7F0] max-h-60"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleRenderVideo}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#C84B31] hover:bg-[#AE3D26] disabled:opacity-50 text-white font-semibold transition-colors"
                >
                  <Film className="w-4 h-4" />
                  <span>{isExporting ? 'Rendering...' : 'Render Real Video'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'spritesheet' && (
            <div className="space-y-4">
              <div className="flex items-end gap-3">
                <div className="w-44">
                  <label htmlFor="sheet-cols" className="block text-[11px] font-medium text-[#5C564C] mb-1">
                    Columns per Row
                  </label>
                  <input
                    id="sheet-cols"
                    type="number"
                    min={1}
                    max={project.totalFrames}
                    value={sheetCols}
                    onChange={(e) => setSheetCols(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 rounded bg-white border border-[#D8D0C0] font-mono tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleBuildSpriteSheet}
                  className="px-4 py-1.5 rounded-md bg-[#C84B31] hover:bg-[#AE3D26] text-white font-semibold"
                >
                  Generate Sprite Sheet
                </button>
              </div>

              {sheetPreview && (
                <div className="space-y-2 p-3 rounded bg-white border border-[#D8D0C0]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono tabular-nums text-[#5C564C]">
                      {sheetPreview.width}×{sheetPreview.height}px PNG
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(sheetPreview.dataUrl, `${safeSlug}_spritesheet.png`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#2B7A57] text-white font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Sprite Sheet</span>
                    </button>
                  </div>
                  <img
                    src={sheetPreview.dataUrl}
                    alt="Generated PNG sprite sheet preview"
                    className="w-full max-h-60 object-contain rounded border border-[#E5DEC9] canvas-checker"
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'frame' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[#5C564C]">
                  Export Frame {currentFrame + 1} at full {project.width}×{project.height} resolution.
                </span>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleBuildFramePng}
                  className="px-4 py-1.5 rounded-md bg-[#C84B31] hover:bg-[#AE3D26] text-white font-semibold"
                >
                  Render Current Frame PNG
                </button>
              </div>
              {framePreview && (
                <div className="space-y-2 p-3 rounded bg-white border border-[#D8D0C0]">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrl(framePreview, `${safeSlug}_frame_${String(currentFrame + 1).padStart(2, '0')}.png`)
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#2B7A57] text-white font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Frame PNG</span>
                    </button>
                  </div>
                  <img
                    src={framePreview}
                    alt={`Rendered frame ${currentFrame + 1}`}
                    className="w-full max-h-60 object-contain rounded border border-[#E5DEC9] canvas-checker"
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'archive' && (
            <div className="space-y-3 p-4 rounded bg-white border border-[#D8D0C0]">
              <h3 className="text-sm font-semibold text-[#1F1D1A]">Full Project Archive (.celdesk.json)</h3>
              <p className="text-[#5C564C] leading-relaxed">
                Saves every layer, cel bitmap, transform keyframe, mesh/liquify deformation, 2D bone chain, puppet pin,
                Bezier easing curve, onion skin preference, and synced audio track in a portable archive you can re-open
                later from the Projects dialog.
              </p>
              <button
                type="button"
                onClick={() => exportProjectArchive(project)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1F1D1A] hover:bg-[#36322C] text-white font-semibold"
              >
                <FileJson className="w-4 h-4" />
                <span>Download .celdesk.json Archive</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
