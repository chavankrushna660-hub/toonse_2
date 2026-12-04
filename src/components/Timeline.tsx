import React, { useRef, useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimationLayer, AudioTrackState, OnionSkinConfig } from '../types/animation';
import { resolveActiveCel } from '../engine/interpolation';

interface TimelineProps {
  layers: AnimationLayer[];
  activeLayerId: string;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  isPlaying: boolean;
  loopPlayback: boolean;
  onionSkin: OnionSkinConfig;
  audio: AudioTrackState | null;
  onSelectFrame: (frame: number) => void;
  onSelectLayer: (id: string) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onChangeFps: (fps: number) => void;
  onUpdateOnionSkin: (patch: Partial<OnionSkinConfig>) => void;
  onUpdateLayer: (id: string, patch: Partial<AnimationLayer>) => void;
  onAddLayer: () => void;
  onInsertKeyframeCel: () => void;
  onDuplicateCelNext: () => void;
  onExtendHold: (delta: 1 | -1) => void;
  onClearCel: () => void;
  onTweenShift: () => void;
  onChangeTotalFrames: (nextTotal: number) => void;
  onUploadAudio: (file: File) => void;
  onLoadDemoAudio: () => void;
  onUpdateAudio: (patch: Partial<AudioTrackState>) => void;
  onRemoveAudio: () => void;
}

const FPS_OPTIONS = [6, 8, 12, 15, 24, 30];

export const Timeline: React.FC<TimelineProps> = ({
  layers,
  activeLayerId,
  currentFrame,
  totalFrames,
  fps,
  isPlaying,
  loopPlayback,
  onionSkin,
  audio,
  onSelectFrame,
  onSelectLayer,
  onTogglePlay,
  onToggleLoop,
  onChangeFps,
  onUpdateOnionSkin,
  onUpdateLayer,
  onAddLayer,
  onInsertKeyframeCel,
  onDuplicateCelNext,
  onExtendHold,
  onClearCel,
  onTweenShift,
  onChangeTotalFrames,
  onUploadAudio,
  onLoadDemoAudio,
  onUpdateAudio,
  onRemoveAudio,
}) => {
  const [showOnionSettings, setShowOnionSettings] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const displayLayers = [...layers].reverse();
  const frameIndices = Array.from({ length: totalFrames }, (_, i) => i);
  const durationSec = (totalFrames / Math.max(1, fps)).toFixed(2);

  return (
    <section
      aria-label="Multi-layer cel timeline"
      className="h-56 shrink-0 bg-[#FAF7F0] border-t border-[#D8D0C0] flex flex-col select-none relative"
    >
      {/* Top Timeline Transport & Quick Cel Actions Bar */}
      <div className="h-10 shrink-0 px-3 bg-[#F3EEE3] border-b border-[#DFD7C8] flex items-center justify-between gap-3 overflow-x-auto">
        {/* Left: Playback Transport */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onSelectFrame(0)}
            aria-label="First frame"
            title="First Frame"
            className="p-1.5 rounded text-[#3B362E] hover:bg-white transition-colors"
          >
            <ChevronFirst className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectFrame((currentFrame - 1 + totalFrames) % totalFrames)}
            aria-label="Previous frame"
            title="Previous Frame (,)"
            className="p-1.5 rounded text-[#3B362E] hover:bg-white transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors ${
              isPlaying
                ? 'bg-[#1F1D1A] text-white'
                : 'bg-[#C84B31] hover:bg-[#AE3D26] text-white'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectFrame((currentFrame + 1) % totalFrames)}
            aria-label="Next frame"
            title="Next Frame (.)"
            className="p-1.5 rounded text-[#3B362E] hover:bg-white transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectFrame(totalFrames - 1)}
            aria-label="Last frame"
            title="Last Frame"
            className="p-1.5 rounded text-[#3B362E] hover:bg-white transition-colors"
          >
            <ChevronLast className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            aria-label="Toggle loop playback"
            aria-pressed={loopPlayback}
            title="Loop Playback"
            className={`p-1.5 rounded border transition-colors ml-0.5 ${
              loopPlayback
                ? 'bg-white border-[#C5BBA7] text-[#C84B31]'
                : 'border-transparent text-[#6E6659] hover:bg-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-[#D8D0C0] mx-1.5" aria-hidden="true" />

          <span className="font-mono tabular-nums text-xs font-semibold text-[#1F1D1A] whitespace-nowrap">
            F{String(currentFrame + 1).padStart(2, '0')} / {String(totalFrames).padStart(2, '0')}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#6E6659] whitespace-nowrap ml-1">
            {durationSec}s
          </span>

          <select
            aria-label="Frames per second"
            value={fps}
            onChange={(e) => onChangeFps(Number(e.target.value))}
            className="ml-1.5 px-1.5 py-0.5 text-xs font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-[#1F1D1A]"
          >
            {FPS_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v} FPS
              </option>
            ))}
          </select>
        </div>

        {/* Center: Quick Cel Actions (New Cel, Duplicate, Hold +/-, Clear, Tween Shift) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onInsertKeyframeCel}
            title="Insert New Blank Keyframe Cel"
            className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#1F1D1A] flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3 h-3 text-[#C84B31]" />
            <span>Key Cel</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateCelNext}
            title="Duplicate Current Cel to Next Frame"
            className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#1F1D1A] flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <CopyPlus className="w-3 h-3 text-[#2D5B88]" />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            onClick={() => onExtendHold(1)}
            title="Extend Cel Hold (+1 Frame)"
            className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#1F1D1A] whitespace-nowrap transition-colors"
          >
            Hold +1
          </button>
          <button
            type="button"
            onClick={onClearCel}
            title="Clear Current Cel"
            className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#5C564C] flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Eraser className="w-3 h-3" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={onTweenShift}
            title="Bake / Shift Interpolated Tween Pose onto Current Frame"
            className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#2B7A57] flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            <span>Tween Shift</span>
          </button>
        </div>

        {/* Right: Onion Skin Settings, Audio Sync & Frame Length */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowOnionSettings((v) => !v)}
            aria-expanded={showOnionSettings}
            className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
              showOnionSettings
                ? 'bg-[#2D5B88] text-white border-[#22476B]'
                : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#FAF7F0]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Onion Range</span>
          </button>

          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadAudio(file);
              e.target.value = '';
            }}
          />
          {!audio ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onLoadDemoAudio}
                title="Generate rhythmic Studio Bounce SFX audio track"
                className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#2D5B88] flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Music className="w-3 h-3" />
                <span>Demo SFX</span>
              </button>
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                title="Import local audio file for waveform sync"
                className="px-2 py-1 rounded bg-white hover:bg-[#FAF7F0] border border-[#D8D0C0] text-[11px] font-medium text-[#3B362E] whitespace-nowrap transition-colors"
              >
                + Audio
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 bg-white border border-[#D8D0C0] rounded px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => onUpdateAudio({ muted: !audio.muted })}
                aria-label={audio.muted ? 'Unmute audio track' : 'Mute audio track'}
                className="p-0.5 text-[#3B362E] hover:text-[#C84B31]"
              >
                {audio.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <span className="text-[11px] text-[#3B362E] max-w-24 truncate">{audio.name}</span>
              <button
                type="button"
                onClick={onRemoveAudio}
                aria-label="Remove audio track"
                className="p-0.5 text-[#8A8275] hover:text-[#A93A28]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex items-center bg-white border border-[#D8D0C0] rounded overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeTotalFrames(Math.max(2, totalFrames - 1))}
              aria-label="Remove last frame"
              title="Remove Frame"
              className="px-1.5 py-1 hover:bg-[#EFEAE0] text-[#3B362E]"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-[#5C564C]">
              {totalFrames}f
            </span>
            <button
              type="button"
              onClick={() => onChangeTotalFrames(Math.min(120, totalFrames + 1))}
              aria-label="Add frame"
              title="Add Frame"
              className="px-1.5 py-1 hover:bg-[#EFEAE0] text-[#3B362E]"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Customizable Onion Skin Popover */}
      {showOnionSettings && (
        <div
          role="dialog"
          aria-label="Onion skin settings"
          className="absolute right-4 bottom-48 z-30 w-72 p-3.5 rounded-lg bg-[#FAF7F0] border border-[#C5BBA7] shadow-lg text-xs space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-1.5">
            <span className="font-semibold text-[#1F1D1A] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#2D5B88]" />
              Onion Skinning
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onionSkin.enabled}
                onChange={(e) => onUpdateOnionSkin({ enabled: e.target.checked })}
                className="accent-[#2D5B88]"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px] text-[#5C564C]">
                <label htmlFor="onion-prev-range">Prev Frames</label>
                <span className="font-mono tabular-nums">{onionSkin.prevFrames}</span>
              </div>
              <input
                id="onion-prev-range"
                type="range"
                min={0}
                max={5}
                value={onionSkin.prevFrames}
                onChange={(e) => onUpdateOnionSkin({ prevFrames: Number(e.target.value) })}
                className="w-full accent-[#2D5B88]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-[#5C564C]">
                <label htmlFor="onion-next-range">Next Frames</label>
                <span className="font-mono tabular-nums">{onionSkin.nextFrames}</span>
              </div>
              <input
                id="onion-next-range"
                type="range"
                min={0}
                max={5}
                value={onionSkin.nextFrames}
                onChange={(e) => onUpdateOnionSkin({ nextFrames: Number(e.target.value) })}
                className="w-full accent-[#2B7A57]"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#5C564C]">
              <label htmlFor="onion-opacity">Ghost Opacity</label>
              <span className="font-mono tabular-nums">{Math.round(onionSkin.opacity * 100)}%</span>
            </div>
            <input
              id="onion-opacity"
              type="range"
              min={10}
              max={85}
              value={Math.round(onionSkin.opacity * 100)}
              onChange={(e) => onUpdateOnionSkin({ opacity: Number(e.target.value) / 100 })}
              className="w-full accent-[#2D5B88]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-2 bg-white px-2 py-1 rounded border border-[#D8D0C0]">
              <span className="text-[11px] text-[#3B362E]">Past Tint</span>
              <input
                type="color"
                value={onionSkin.prevTint}
                onChange={(e) => onUpdateOnionSkin({ prevTint: e.target.value })}
                className="w-5 h-5 border-0 bg-transparent p-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 bg-white px-2 py-1 rounded border border-[#D8D0C0]">
              <span className="text-[11px] text-[#3B362E]">Next Tint</span>
              <input
                type="color"
                value={onionSkin.nextTint}
                onChange={(e) => onUpdateOnionSkin({ nextTint: e.target.value })}
                className="w-5 h-5 border-0 bg-transparent p-0"
              />
            </label>
          </div>

          <label className="flex items-center justify-between pt-1 cursor-pointer">
            <span className="text-[11px] text-[#3B362E]">Show all visible layers</span>
            <input
              type="checkbox"
              checked={onionSkin.showAllLayers}
              onChange={(e) => onUpdateOnionSkin({ showAllLayers: e.target.checked })}
              className="accent-[#2D5B88]"
            />
          </label>
        </div>
      )}

      {/* Main Scrollable Cel & Keyframe Grid */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Track Header Column */}
        <div className="w-48 shrink-0 border-r border-[#D8D0C0] bg-[#FAF7F0] flex flex-col overflow-y-auto">
          <div className="h-7 shrink-0 px-2.5 border-b border-[#E2DACB] flex items-center justify-between bg-[#F6F2E9]">
            <span className="text-[11px] font-semibold text-[#5C564C]">Tracks & Cels</span>
            <button
              type="button"
              onClick={onAddLayer}
              aria-label="Add timeline layer"
              title="Add New Layer"
              className="p-0.5 rounded hover:bg-[#E5DEC9] text-[#1F1D1A]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {displayLayers.map((layer) => {
              const isSelected = layer.id === activeLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`h-8 px-2 border-b border-[#EAE3D5] flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#FFF9EB]' : 'hover:bg-[#F3EEE3]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-4 rounded-xs shrink-0"
                      style={{ backgroundColor: layer.colorTag }}
                    />
                    <span
                      className={`text-xs truncate ${
                        isSelected ? 'font-semibold text-[#1F1D1A]' : 'text-[#4B453C]'
                      }`}
                    >
                      {layer.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { visible: !layer.visible });
                      }}
                      aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
                      className="p-1 rounded hover:bg-[#E5DEC9] text-[#5C564C]"
                    >
                      {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-[#A59C8C]" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { locked: !layer.locked });
                      }}
                      aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
                      className="p-1 rounded hover:bg-[#E5DEC9] text-[#5C564C]"
                    >
                      {layer.locked ? <Lock className="w-3 h-3 text-[#C84B31]" /> : <Unlock className="w-3 h-3 text-[#9B9284]" />}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Optional Audio Track Header */}
            {audio && (
              <div className="h-8 px-2 border-b border-[#EAE3D5] flex items-center justify-between gap-1.5 bg-[#EFF4F8]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Music className="w-3 h-3 text-[#2D5B88] shrink-0" />
                  <span className="text-[11px] font-medium text-[#2D5B88] truncate">{audio.name}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Frame Cells Matrix */}
        <div className="flex-1 overflow-auto bg-[#FBF9F4]">
          <div className="min-w-max">
            {/* Frame Number Ruler */}
            <div className="h-7 flex border-b border-[#E2DACB] bg-[#F6F2E9] sticky top-0 z-10">
              {frameIndices.map((f) => {
                const isCur = f === currentFrame;
                return (
                  <button
                    key={`ruler-${f}`}
                    type="button"
                    onClick={() => onSelectFrame(f)}
                    aria-label={`Jump to frame ${f + 1}`}
                    className={`w-10 shrink-0 h-full border-r border-[#E6DFD1] flex items-center justify-center font-mono tabular-nums text-[11px] transition-colors ${
                      isCur
                        ? 'bg-[#C84B31] text-white font-semibold'
                        : 'text-[#6E6659] hover:bg-[#EBE5D8]'
                    }`}
                  >
                    {f + 1}
                  </button>
                );
              })}
            </div>

            {/* Layer Cel Rows */}
            {displayLayers.map((layer) => {
              const isLayerActive = layer.id === activeLayerId;
              return (
                <div
                  key={`row-${layer.id}`}
                  className={`h-8 flex border-b border-[#EAE3D5] ${
                    isLayerActive ? 'bg-[#FFFDF8]' : ''
                  }`}
                >
                  {frameIndices.map((f) => {
                    const isCur = f === currentFrame;
                    const isDirectCel = Boolean(layer.cels[f]);
                    const resolved = resolveActiveCel(layer, f);
                    const isHold = !isDirectCel && resolved !== null;
                    const kf = layer.keyframes[f];
                    const hasAnimKey = Boolean(kf && (kf.transform || kf.mesh || kf.bonePose || kf.pinPose));

                    return (
                      <button
                        key={`cell-${layer.id}-${f}`}
                        type="button"
                        onClick={() => {
                          onSelectLayer(layer.id);
                          onSelectFrame(f);
                        }}
                        aria-label={`${layer.name} frame ${f + 1}${isDirectCel ? ' key cel' : isHold ? ' held cel' : ' empty'}${hasAnimKey ? ' with keyframe' : ''}`}
                        className={`relative w-10 shrink-0 h-full border-r border-[#EDE7DB] flex items-center justify-center transition-colors ${
                          isCur ? 'bg-[#C84B31]/12' : 'hover:bg-[#F3EEE3]'
                        }`}
                      >
                        {/* Cel Exposure Bar / Key Dot */}
                        {isDirectCel && (
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: layer.colorTag }}
                          />
                        )}
                        {isHold && (
                          <span
                            className="w-full h-1.5 opacity-35"
                            style={{ backgroundColor: layer.colorTag }}
                          />
                        )}

                        {/* Keyframed Transform / Mesh / Rig Diamond */}
                        {hasAnimKey && (
                          <span
                            title="Animated Keyframe (Transform / Mesh / Rig)"
                            className="absolute top-1 right-1 w-2 h-2 rotate-45 bg-[#C47F17] border border-white"
                          />
                        )}

                        {/* Playhead hairline */}
                        {isCur && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-0.5 bg-[#C84B31] pointer-events-none"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}

            {/* Synchronized Audio Track Waveform Strip */}
            {audio && (
              <div
                className="h-8 relative flex items-center border-b border-[#EAE3D5] bg-[#EFF4F8]/70 px-1"
                style={{ width: totalFrames * 40 }}
              >
                <div className="w-full h-6 flex items-center gap-[2px]">
                  {audio.waveform.map((peak, i) => (
                    <div
                      key={`wv-${i}`}
                      className="flex-1 bg-[#2D5B88]/70 rounded-full"
                      style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                    />
                  ))}
                </div>
                {/* Audio Playhead indicator */}
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 w-0.5 bg-[#C84B31] pointer-events-none"
                  style={{ left: currentFrame * 40 + 2 }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
