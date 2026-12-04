import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  FlipHorizontal2,
  FlipVertical2,
  KeyRound,
  Maximize2,
  Minimize2,
  PlusSquare,
  RotateCcw,
  RotateCw,
  Scan,
} from 'lucide-react';
import { LayerTransform, MoveAutoRecordSettings, SelectionBox } from '../types/animation';

interface MovePanelProps {
  selection: SelectionBox | null;
  layerTransform: LayerTransform;
  moveSettings: MoveAutoRecordSettings;
  currentFrame: number;
  totalFrames: number;
  hasTransformKeyframe: boolean;
  onSelectWholeDrawing: () => void;
  onCommitSelection: () => void;
  onUpdateMoveSettings: (patch: Partial<MoveAutoRecordSettings>) => void;
  onStepMove: (dx: number, dy: number) => void;
  onScaleDelta: (factor: number) => void;
  onRotateDelta: (deg: number) => void;
  onSetDimensions: (width: number, height: number) => void;
  onSetRotation: (deg: number) => void;
  onSetSkew: (skewX: number, skewY: number) => void;
  onFlip: (axis: 'h' | 'v') => void;
  onResetTransform: () => void;
  onRecordFrameNext: () => void;
  onToggleLayerKeyframe: () => void;
}

export const MovePanel: React.FC<MovePanelProps> = ({
  selection,
  layerTransform,
  moveSettings,
  currentFrame,
  totalFrames,
  hasTransformKeyframe,
  onSelectWholeDrawing,
  onCommitSelection,
  onUpdateMoveSettings,
  onStepMove,
  onScaleDelta,
  onRotateDelta,
  onSetDimensions,
  onSetRotation,
  onSetSkew,
  onFlip,
  onResetTransform,
  onRecordFrameNext,
  onToggleLayerKeyframe,
}) => {
  const activeW = selection ? Math.round(selection.width) : Math.round(layerTransform.scaleX * 100);
  const activeH = selection ? Math.round(selection.height) : Math.round(layerTransform.scaleY * 100);
  const activeRot = selection ? Math.round(selection.rotation) : Math.round(layerTransform.rotation);
  const activeSkewX = selection ? Math.round(selection.skewX) : Math.round(layerTransform.skewX);
  const activeSkewY = selection ? Math.round(selection.skewY) : Math.round(layerTransform.skewY);

  return (
    <div className="flex flex-col gap-2.5 text-xs">
      {/* Selection Banner / One-Tap Trigger */}
      <div className="p-2 rounded-md bg-[#F2ECE0] border border-[#DDD4C2] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#1F1D1A]">
            {selection ? 'Drawing Selected' : 'Layer Transform Mode'}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[#6E6659]">
            F{currentFrame + 1}/{totalFrames}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {!selection ? (
            <button
              type="button"
              onClick={onSelectWholeDrawing}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1F1D1A] hover:bg-[#36322C] text-white font-medium transition-colors"
            >
              <Scan className="w-3.5 h-3.5" />
              <span>Select Active Drawing</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCommitSelection}
              className="flex-1 px-2.5 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#C5BBA7] text-[#1F1D1A] font-medium transition-colors"
            >
              Apply Selection to Cel
            </button>
          )}
        </div>
      </div>

      {/* Directional Motion Pad: Go Up, Go Down, Go Back, Go Straight */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">Directional Motion</span>
          <div className="flex items-center gap-1">
            <label htmlFor="move-step-px" className="text-[11px] text-[#6E6659]">
              Step
            </label>
            <input
              id="move-step-px"
              type="number"
              min={1}
              max={200}
              value={moveSettings.stepPx}
              onChange={(e) => onUpdateMoveSettings({ stepPx: Math.max(1, Number(e.target.value) || 1) })}
              className="w-12 px-1.5 py-0.5 font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-right"
            />
            <span className="text-[10px] text-[#6E6659]">px</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onStepMove(0, -moveSettings.stepPx)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#C84B31]" />
            <span>Go Up</span>
          </button>
          <button
            type="button"
            onClick={() => onStepMove(0, moveSettings.stepPx)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#C84B31]" />
            <span>Go Down</span>
          </button>
          <button
            type="button"
            onClick={() => onStepMove(-moveSettings.stepPx, 0)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#2D5B88]" />
            <span>Go Back</span>
          </button>
          <button
            type="button"
            onClick={() => onStepMove(moveSettings.stepPx, 0)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#2D5B88]" />
            <span>Go Straight</span>
          </button>
        </div>
      </div>

      {/* Width, Height & Scale Up / Scale Down */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="font-semibold text-[#1F1D1A]">Size & Scale</div>
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label htmlFor="move-width-input" className="block text-[10px] text-[#6E6659] mb-0.5">
              {selection ? 'Width (px)' : 'Scale X (%)'}
            </label>
            <input
              id="move-width-input"
              type="number"
              min={8}
              max={2400}
              value={activeW}
              onChange={(e) => onSetDimensions(Math.max(8, Number(e.target.value) || 8), activeH)}
              className="w-full px-2 py-1 font-mono tabular-nums bg-white border border-[#D8D0C0] rounded"
            />
          </div>
          <div>
            <label htmlFor="move-height-input" className="block text-[10px] text-[#6E6659] mb-0.5">
              {selection ? 'Height (px)' : 'Scale Y (%)'}
            </label>
            <input
              id="move-height-input"
              type="number"
              min={8}
              max={2400}
              value={activeH}
              onChange={(e) => onSetDimensions(activeW, Math.max(8, Number(e.target.value) || 8))}
              className="w-full px-2 py-1 font-mono tabular-nums bg-white border border-[#D8D0C0] rounded"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onScaleDelta(1 + moveSettings.scaleStepPct / 100)}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Scale Up</span>
          </button>
          <button
            type="button"
            onClick={() => onScaleDelta(1 / (1 + moveSettings.scaleStepPct / 100))}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Scale Down</span>
          </button>
        </div>
      </div>

      {/* Rotate, Skew & Flip */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <label htmlFor="move-rotate-slider" className="font-semibold text-[#1F1D1A]">
            Rotate
          </label>
          <span className="font-mono tabular-nums text-[#5C564C]">{activeRot}°</span>
        </div>
        <input
          id="move-rotate-slider"
          type="range"
          min={-180}
          max={180}
          value={Math.max(-180, Math.min(180, activeRot))}
          onChange={(e) => onSetRotation(Number(e.target.value))}
          className="w-full accent-[#C84B31]"
        />
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => onRotateDelta(-moveSettings.rotateStepDeg)}
            aria-label="Rotate left"
            className="flex items-center justify-center gap-0.5 py-1 rounded bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] font-mono tabular-nums text-[11px]"
          >
            <RotateCcw className="w-3 h-3" />
            <span>-{moveSettings.rotateStepDeg}°</span>
          </button>
          <button
            type="button"
            onClick={() => onRotateDelta(moveSettings.rotateStepDeg)}
            aria-label="Rotate right"
            className="flex items-center justify-center gap-0.5 py-1 rounded bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] font-mono tabular-nums text-[11px]"
          >
            <RotateCw className="w-3 h-3" />
            <span>+{moveSettings.rotateStepDeg}°</span>
          </button>
          <button
            type="button"
            onClick={() => onFlip('h')}
            aria-label="Flip horizontal"
            title="Flip Horizontal"
            className="flex items-center justify-center py-1 rounded bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0]"
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onFlip('v')}
            aria-label="Flip vertical"
            title="Flip Vertical"
            className="flex items-center justify-center py-1 rounded bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0]"
          >
            <FlipVertical2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Skew X / Y for pro perspective squash/stretch */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <div>
            <label htmlFor="move-skew-x" className="block text-[10px] text-[#6E6659] mb-0.5">
              Skew X ({activeSkewX}°)
            </label>
            <input
              id="move-skew-x"
              type="range"
              min={-45}
              max={45}
              value={activeSkewX}
              onChange={(e) => onSetSkew(Number(e.target.value), activeSkewY)}
              className="w-full accent-[#2D5B88]"
            />
          </div>
          <div>
            <label htmlFor="move-skew-y" className="block text-[10px] text-[#6E6659] mb-0.5">
              Skew Y ({activeSkewY}°)
            </label>
            <input
              id="move-skew-y"
              type="range"
              min={-45}
              max={45}
              value={activeSkewY}
              onChange={(e) => onSetSkew(activeSkewX, Number(e.target.value))}
              className="w-full accent-[#2D5B88]"
            />
          </div>
        </div>
      </div>

      {/* Frame-by-Frame Auto-Record & Keyframing Controls */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="font-semibold text-[#1F1D1A]">Frame-by-Frame Recording</div>

        <label className="flex items-center justify-between gap-2 py-1 cursor-pointer">
          <span className="text-[#3B362E]">Auto-Record on Controls</span>
          <input
            type="checkbox"
            checked={moveSettings.autoRecordControls}
            onChange={(e) => onUpdateMoveSettings({ autoRecordControls: e.target.checked })}
            className="w-4 h-4 accent-[#C84B31]"
          />
        </label>

        <label className="flex items-center justify-between gap-2 py-1 cursor-pointer">
          <span className="text-[#3B362E]">Auto-Record Canvas Drag</span>
          <input
            type="checkbox"
            checked={moveSettings.autoRecordDrag}
            onChange={(e) => onUpdateMoveSettings({ autoRecordDrag: e.target.checked })}
            className="w-4 h-4 accent-[#C84B31]"
          />
        </label>

        <button
          type="button"
          onClick={onRecordFrameNext}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#C84B31] hover:bg-[#AE3D26] text-white font-semibold transition-colors"
        >
          <PlusSquare className="w-3.5 h-3.5" />
          <span>Record Frame (+1)</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleLayerKeyframe}
            className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border font-medium transition-colors ${
              hasTransformKeyframe
                ? 'bg-[#C47F17] text-white border-[#A66A10]'
                : 'bg-white hover:bg-[#EFEAE0] text-[#1F1D1A] border-[#D8D0C0]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{hasTransformKeyframe ? 'Update Key' : 'Add Keyframe'}</span>
          </button>
          <button
            type="button"
            onClick={onResetTransform}
            className="px-2 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#5C564C] font-medium transition-colors"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
};
