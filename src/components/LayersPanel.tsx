import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { AnimationLayer, BlendMode } from '../types/animation';

interface LayersPanelProps {
  layers: AnimationLayer[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onUpdateLayer: (id: string, patch: Partial<AnimationLayer>) => void;
}

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'soft-light', label: 'Soft Light' },
];

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayer,
  onUpdateLayer,
}) => {
  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
  // Display top-most layer first in the stack (reverse of paint order)
  const displayLayers = [...layers].reverse();

  return (
    <div className="flex flex-col gap-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#1F1D1A]">Layers ({layers.length})</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onAddLayer}
            aria-label="Add new layer"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#1F1D1A] hover:bg-[#36322C] text-white font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Layer</span>
          </button>
        </div>
      </div>

      {/* Active Layer Properties */}
      {activeLayer && (
        <div className="p-2.5 rounded-md bg-[#F2ECE0] border border-[#DDD4C2] space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="layer-blend-mode" className="block text-[10px] text-[#6E6659] mb-0.5">
                Blend Mode
              </label>
              <select
                id="layer-blend-mode"
                value={activeLayer.blendMode}
                onChange={(e) => onUpdateLayer(activeLayer.id, { blendMode: e.target.value as BlendMode })}
                className="w-full px-1.5 py-1 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A]"
              >
                {BLEND_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] text-[#6E6659] mb-0.5">
                <label htmlFor="layer-opacity-slider">Opacity</label>
                <span className="font-mono tabular-nums">{Math.round(activeLayer.opacity * 100)}%</span>
              </div>
              <input
                id="layer-opacity-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(activeLayer.opacity * 100)}
                onChange={(e) => onUpdateLayer(activeLayer.id, { opacity: Number(e.target.value) / 100 })}
                className="w-full accent-[#C84B31] mt-1"
              />
            </div>
          </div>

          <div>
            <label htmlFor="layer-parent-select" className="block text-[10px] text-[#6E6659] mb-0.5">
              Parent Layer (Rig Hierarchy)
            </label>
            <select
              id="layer-parent-select"
              value={activeLayer.parentLayerId ?? ''}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, {
                  parentLayerId: e.target.value || null,
                  parentBoneId: null,
                })
              }
              className="w-full px-1.5 py-1 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A]"
            >
              <option value="">None (Independent)</option>
              {layers
                .filter((l) => l.id !== activeLayer.id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {/* Layer Stack List */}
      <div className="space-y-1.5 max-h-64 overflow-y-auto">
        {displayLayers.map((layer) => {
          const isSelected = layer.id === activeLayerId;
          const parentName = layer.parentLayerId
            ? layers.find((l) => l.id === layer.parentLayerId)?.name
            : null;
          return (
            <div
              key={layer.id}
              className={`p-2 rounded-md border transition-colors ${
                isSelected
                  ? 'bg-white border-[#C84B31] shadow-xs'
                  : 'bg-[#FAF7F0] border-[#E2DACB] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: layer.colorTag }}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label={`Layer name for ${layer.name}`}
                  value={layer.name}
                  onFocus={() => onSelectLayer(layer.id)}
                  onChange={(e) => onUpdateLayer(layer.id, { name: e.target.value })}
                  className="flex-1 min-w-0 bg-transparent text-xs font-medium text-[#1F1D1A] outline-none truncate"
                />
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { solo: !layer.solo })}
                  aria-label={`Solo layer ${layer.name}`}
                  aria-pressed={layer.solo}
                  title="Solo Layer"
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                    layer.solo
                      ? 'bg-[#C47F17] text-white border-[#A66A10]'
                      : 'bg-white text-[#6E6659] border-[#D8D0C0]'
                  }`}
                >
                  S
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                  aria-label={`${layer.visible ? 'Hide' : 'Show'} layer ${layer.name}`}
                  className="p-1 rounded text-[#5C564C] hover:bg-[#EFEAE0]"
                >
                  {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-[#A59C8C]" />}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                  aria-label={`${layer.locked ? 'Unlock' : 'Lock'} layer ${layer.name}`}
                  className="p-1 rounded text-[#5C564C] hover:bg-[#EFEAE0]"
                >
                  {layer.locked ? <Lock className="w-3.5 h-3.5 text-[#C84B31]" /> : <Unlock className="w-3.5 h-3.5 text-[#8A8275]" />}
                </button>
              </div>

              <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-[#F0EAE0] text-[10px] text-[#6E6659]">
                <span className="truncate">
                  {Math.round(layer.opacity * 100)}% · {layer.blendMode === 'source-over' ? 'Normal' : layer.blendMode}
                  {parentName ? ` · Child of ${parentName}` : ''}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveLayer(layer.id, 'up')}
                    aria-label={`Move ${layer.name} up`}
                    className="p-1 hover:bg-[#EFEAE0] rounded text-[#5C564C]"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveLayer(layer.id, 'down')}
                    aria-label={`Move ${layer.name} down`}
                    className="p-1 hover:bg-[#EFEAE0] rounded text-[#5C564C]"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateLayer(layer.id)}
                    aria-label={`Duplicate ${layer.name}`}
                    className="p-1 hover:bg-[#EFEAE0] rounded text-[#5C564C]"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    disabled={layers.length <= 1}
                    aria-label={`Delete ${layer.name}`}
                    className="p-1 hover:bg-[#FDECE9] hover:text-[#A93A28] rounded text-[#5C564C] disabled:opacity-30"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
