import React from 'react';
import {
  Download,
  FolderOpen,
  Grid,
  Layers,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Spline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ViewportState } from '../types/animation';

interface TopBarProps {
  projectName: string;
  canvasWidth: number;
  canvasHeight: number;
  fps: number;
  canUndo: boolean;
  canRedo: boolean;
  onionEnabled: boolean;
  viewport: ViewportState;
  saveFeedback: string | null;
  onRenameProject: (name: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleOnion: () => void;
  onUpdateViewport: (patch: Partial<ViewportState>) => void;
  onResetView: () => void;
  onSaveLocal: () => void;
  onOpenProjects: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  canvasWidth,
  canvasHeight,
  fps,
  canUndo,
  canRedo,
  onionEnabled,
  viewport,
  saveFeedback,
  onRenameProject,
  onUndo,
  onRedo,
  onToggleOnion,
  onUpdateViewport,
  onResetView,
  onSaveLocal,
  onOpenProjects,
  onOpenExport,
}) => {
  return (
    <header className="h-12 shrink-0 bg-[#FAF7F0] border-b border-[#D8D0C0] px-4 flex items-center justify-between gap-4 select-none">
      {/* Zone 1: Brand wordmark + editable sheet title */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2.5" y="3.5" width="19" height="17" rx="2.5" fill="#FFFFFF" stroke="#1F1D1A" strokeWidth="1.75" />
            <circle cx="8" cy="7" r="1.2" fill="#C84B31" />
            <rect x="10.8" y="6.1" width="2.4" height="1.8" rx="0.7" fill="#1F1D1A" />
            <circle cx="16" cy="7" r="1.2" fill="#2D5B88" />
            <path d="M7 15.5C9.5 11.5 12.2 11.5 14.5 15.2C15.5 16.8 16.8 16.5 18 14" stroke="#C84B31" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-[15px] font-bold tracking-tight text-[#1F1D1A] whitespace-nowrap">
            CelDesk
          </span>
        </div>

        <span className="h-4 w-px bg-[#D8D0C0] shrink-0" aria-hidden="true" />

        <input
          type="text"
          aria-label="Project title"
          value={projectName}
          onChange={(e) => onRenameProject(e.target.value)}
          className="text-sm font-medium text-[#1F1D1A] bg-transparent hover:bg-[#EFEAE0] focus:bg-white border border-transparent focus:border-[#C5BBA7] rounded px-2 py-0.5 w-48 truncate outline-none transition-colors"
        />

        <span className="hidden xl:inline text-xs text-[#6E6659] font-mono tabular-nums whitespace-nowrap">
          {canvasWidth}×{canvasHeight} · {fps} FPS
        </span>
      </div>

      {/* Zone 2: Desk & Studio Controls */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <div className="flex items-center bg-[#F1ECE1] rounded-md p-0.5 border border-[#DFD7C8]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center bg-[#F1ECE1] rounded-md p-0.5 border border-[#DFD7C8]">
          <button
            type="button"
            onClick={() => onUpdateViewport({ zoom: Math.max(0.2, Number((viewport.zoom - 0.15).toFixed(2))) })}
            aria-label="Zoom out"
            title="Zoom Out"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Reset desk zoom and rotation"
            title="Reset Desk View (100%, 0°)"
            className="px-2 py-1 text-xs font-mono tabular-nums text-[#1F1D1A] hover:bg-white rounded whitespace-nowrap transition-colors"
          >
            {Math.round(viewport.zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onUpdateViewport({ zoom: Math.min(4, Number((viewport.zoom + 0.15).toFixed(2))) })}
            aria-label="Zoom in"
            title="Zoom In"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden lg:flex items-center bg-[#F1ECE1] rounded-md p-0.5 border border-[#DFD7C8]">
          <button
            type="button"
            onClick={() => onUpdateViewport({ rotation: Math.round(viewport.rotation - 15) })}
            aria-label="Rotate desk counter-clockwise"
            title="Rotate Lightbox Desk -15°"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateViewport({ rotation: 0 })}
            aria-label="Reset desk rotation"
            title="Reset Desk Angle to 0°"
            className="px-1.5 py-1 text-xs font-mono tabular-nums text-[#1F1D1A] hover:bg-white rounded whitespace-nowrap transition-colors"
          >
            {Math.round(viewport.rotation)}°
          </button>
          <button
            type="button"
            onClick={() => onUpdateViewport({ rotation: Math.round(viewport.rotation + 15) })}
            aria-label="Rotate desk clockwise"
            title="Rotate Lightbox Desk +15°"
            className="p-1.5 rounded text-[#1F1D1A] hover:bg-white transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleOnion}
          aria-pressed={onionEnabled}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            onionEnabled
              ? 'bg-[#2D5B88] text-white border-[#244A6E]'
              : 'bg-[#F1ECE1] text-[#3F3A32] border-[#DFD7C8] hover:bg-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Onion Skin</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateViewport({ showGrid: !viewport.showGrid })}
          aria-pressed={viewport.showGrid}
          aria-label="Toggle field guide grid"
          title="Toggle Animation Field Guide Grid"
          className={`p-1.5 rounded-md border transition-colors ${
            viewport.showGrid
              ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
              : 'bg-[#F1ECE1] text-[#3F3A32] border-[#DFD7C8] hover:bg-white'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onUpdateViewport({ showMotionPaths: !viewport.showMotionPaths })}
          aria-pressed={viewport.showMotionPaths}
          aria-label="Toggle canvas motion paths"
          title="Toggle Editable Canvas Motion Paths"
          className={`p-1.5 rounded-md border transition-colors ${
            viewport.showMotionPaths
              ? 'bg-[#C84B31] text-white border-[#A83B24]'
              : 'bg-[#F1ECE1] text-[#3F3A32] border-[#DFD7C8] hover:bg-white'
          }`}
        >
          <Spline className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Zone 3: Save, Projects, and Primary Export Action */}
      <div className="flex items-center gap-2 shrink-0">
        {saveFeedback && (
          <span className="text-xs font-medium text-[#2B7A57] whitespace-nowrap" role="status">
            {saveFeedback}
          </span>
        )}
        <button
          type="button"
          onClick={onSaveLocal}
          aria-label="Save project locally"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#F1ECE1] hover:bg-white text-[#1F1D1A] border border-[#DFD7C8] transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
        <button
          type="button"
          onClick={onOpenProjects}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#F1ECE1] hover:bg-white text-[#1F1D1A] border border-[#DFD7C8] transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Projects</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#C84B31] hover:bg-[#AE3D26] text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
