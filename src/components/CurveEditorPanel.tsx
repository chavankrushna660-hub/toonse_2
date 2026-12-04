import React, { useRef, useState } from 'react';
import { Spline, Trash2 } from 'lucide-react';
import { AnimationLayer, CubicBezierSpec, EasingPreset } from '../types/animation';
import { EASING_PRESETS } from '../engine/interpolation';

interface CurveEditorPanelProps {
  activeLayer: AnimationLayer;
  currentFrame: number;
  activeEasing: CubicBezierSpec;
  showMotionPaths: boolean;
  onChangeEasing: (spec: CubicBezierSpec) => void;
  onToggleMotionPaths: () => void;
  onSelectFrame: (frame: number) => void;
  onDeleteKeyframe: (frame: number) => void;
}

const PRESET_LIST: { id: Exclude<EasingPreset, 'custom'>; label: string }[] = [
  { id: 'step', label: 'Step' },
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Ease In-Out' },
  { id: 'overshoot', label: 'Overshoot' },
  { id: 'bounce', label: 'Bounce' },
];

export const CurveEditorPanel: React.FC<CurveEditorPanelProps> = ({
  activeLayer,
  currentFrame,
  activeEasing,
  showMotionPaths,
  onChangeEasing,
  onToggleMotionPaths,
  onSelectFrame,
  onDeleteKeyframe,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingHandle, setDraggingHandle] = useState<'p1' | 'p2' | null>(null);

  const W = 210;
  const H = 160;
  const PAD_X = 24;
  const PAD_Y = 26;
  const INNER_W = W - PAD_X * 2;
  const INNER_H = H - PAD_Y * 2;

  const toSvgX = (nx: number) => PAD_X + nx * INNER_W;
  const toSvgY = (ny: number) => PAD_Y + (1 - ny) * INNER_H;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const xPx = ((e.clientX - rect.left) / rect.width) * W;
    const yPx = ((e.clientY - rect.top) / rect.height) * H;
    const nx = Math.max(0, Math.min(1, (xPx - PAD_X) / INNER_W));
    const ny = Math.max(-0.5, Math.min(1.6, 1 - (yPx - PAD_Y) / INNER_H));

    if (draggingHandle === 'p1') {
      onChangeEasing({
        ...activeEasing,
        preset: 'custom',
        x1: Number(nx.toFixed(2)),
        y1: Number(ny.toFixed(2)),
      });
    } else {
      onChangeEasing({
        ...activeEasing,
        preset: 'custom',
        x2: Number(nx.toFixed(2)),
        y2: Number(ny.toFixed(2)),
      });
    }
  };

  const keyframes = Object.values(activeLayer.keyframes).sort((a, b) => a.frame - b.frame);

  const p0x = toSvgX(0);
  const p0y = toSvgY(0);
  const p3x = toSvgX(1);
  const p3y = toSvgY(1);
  const c1x = toSvgX(activeEasing.x1);
  const c1y = toSvgY(activeEasing.y1);
  const c2x = toSvgX(activeEasing.x2);
  const c2y = toSvgY(activeEasing.y2);

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Easing Preset Buttons */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">Easing Presets</span>
          <span className="font-mono text-[10px] text-[#6E6659]">{activeEasing.preset}</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {PRESET_LIST.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeEasing({ ...EASING_PRESETS[p.id] })}
              className={`px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                activeEasing.preset === p.id
                  ? 'bg-[#C84B31] text-white border-[#A83B24]'
                  : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#EFEAE0]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Cubic-Bezier Graph */}
      <div className="space-y-1.5 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">Bezier Curve Editor</span>
          <span className="font-mono tabular-nums text-[10px] text-[#6E6659]">
            ({activeEasing.x1.toFixed(2)}, {activeEasing.y1.toFixed(2)}, {activeEasing.x2.toFixed(2)}, {activeEasing.y2.toFixed(2)})
          </span>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingHandle(null)}
          onPointerLeave={() => setDraggingHandle(null)}
          className="w-full bg-white rounded-md border border-[#D8D0C0] touch-none select-none"
          role="img"
          aria-label="Interactive cubic bezier easing curve"
        >
          {/* Reference box (0..1) */}
          <rect
            x={PAD_X}
            y={PAD_Y}
            width={INNER_W}
            height={INNER_H}
            fill="#FAF7F0"
            stroke="#E5DEC9"
            strokeWidth="1"
          />
          {/* Midpoint gridlines */}
          <line x1={PAD_X + INNER_W / 2} y1={PAD_Y} x2={PAD_X + INNER_W / 2} y2={PAD_Y + INNER_H} stroke="#EDE7DB" strokeDasharray="3 3" />
          <line x1={PAD_X} y1={PAD_Y + INNER_H / 2} x2={PAD_X + INNER_W} y2={PAD_Y + INNER_H / 2} stroke="#EDE7DB" strokeDasharray="3 3" />
          {/* Linear diagonal */}
          <line x1={p0x} y1={p0y} x2={p3x} y2={p3y} stroke="#D8D0C0" strokeWidth="1" strokeDasharray="4 4" />

          {activeEasing.preset === 'step' ? (
            <path
              d={`M ${p0x} ${p0y} L ${p3x} ${p0y} L ${p3x} ${p3y}`}
              fill="none"
              stroke="#C84B31"
              strokeWidth="2.5"
            />
          ) : (
            <>
              {/* Control arms */}
              <line x1={p0x} y1={p0y} x2={c1x} y2={c1y} stroke="#2D5B88" strokeWidth="1.2" strokeDasharray="2 2" />
              <line x1={p3x} y1={p3y} x2={c2x} y2={c2y} stroke="#2D5B88" strokeWidth="1.2" strokeDasharray="2 2" />
              {/* Curve */}
              <path
                d={`M ${p0x} ${p0y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p3x} ${p3y}`}
                fill="none"
                stroke="#C84B31"
                strokeWidth="2.5"
              />
              {/* Draggable P1 */}
              <circle
                cx={c1x}
                cy={c1y}
                r="6"
                fill="#FFFFFF"
                stroke="#2D5B88"
                strokeWidth="2.2"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingHandle('p1');
                }}
              />
              {/* Draggable P2 */}
              <circle
                cx={c2x}
                cy={c2y}
                r="6"
                fill="#FFFFFF"
                stroke="#C84B31"
                strokeWidth="2.2"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingHandle('p2');
                }}
              />
            </>
          )}

          {/* Endpoints */}
          <circle cx={p0x} cy={p0y} r="3.5" fill="#1F1D1A" />
          <circle cx={p3x} cy={p3y} r="3.5" fill="#1F1D1A" />
        </svg>
      </div>

      {/* Editable Canvas Motion Paths Toggle */}
      <div className="pt-2 border-t border-[#E5DEC9]">
        <button
          type="button"
          onClick={onToggleMotionPaths}
          aria-pressed={showMotionPaths}
          className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border font-medium transition-colors ${
            showMotionPaths
              ? 'bg-[#2D5B88] text-white border-[#22476B]'
              : 'bg-white hover:bg-[#EFEAE0] text-[#1F1D1A] border-[#D8D0C0]'
          }`}
        >
          <Spline className="w-3.5 h-3.5" />
          <span>{showMotionPaths ? 'Hide Canvas Motion Path' : 'Show Editable Motion Path'}</span>
        </button>
      </div>

      {/* Layer Keyframes List */}
      <div className="space-y-1.5 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">Layer Keyframes ({keyframes.length})</span>
          <span className="text-[10px] text-[#6E6659]">{activeLayer.name}</span>
        </div>

        {keyframes.length === 0 ? (
          <p className="text-[11px] text-[#6E6659] bg-[#F2ECE0] p-2 rounded border border-[#E5DEC9]">
            No animated keyframes on this layer yet. Add a Transform, Mesh, or Rig Pose keyframe to tween between frames.
          </p>
        ) : (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {keyframes.map((kf) => {
              const tags: string[] = [];
              if (kf.transform) tags.push('Pos');
              if (kf.mesh) tags.push('Mesh');
              if (kf.bonePose) tags.push('Bones');
              if (kf.pinPose) tags.push('Pins');
              const isCurrent = kf.frame === currentFrame;
              return (
                <div
                  key={kf.frame}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded border ${
                    isCurrent
                      ? 'bg-[#FFF9EB] border-[#C47F17]'
                      : 'bg-white border-[#E2DACB]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFrame(kf.frame)}
                    className="flex items-center gap-2 text-left flex-1 min-w-0"
                  >
                    <span className="font-mono tabular-nums font-semibold text-[#1F1D1A]">
                      F{kf.frame + 1}
                    </span>
                    <span className="text-[11px] text-[#5C564C] truncate">
                      {tags.join(' · ')} · {kf.easing.preset}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteKeyframe(kf.frame)}
                    aria-label={`Delete keyframe on frame ${kf.frame + 1}`}
                    className="p-1 text-[#8A8275] hover:text-[#A93A28] rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
