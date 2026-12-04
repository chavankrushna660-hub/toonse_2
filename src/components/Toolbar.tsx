import React from 'react';
import {
  ArrowLeftRight,
  Bone,
  Brush,
  Eraser,
  Grid3X3,
  Hand,
  Highlighter,
  MousePointer2,
  PaintBucket,
  Pencil,
  Pipette,
  Shapes,
  SprayCan,
  Waves,
} from 'lucide-react';
import { ToolType } from '../types/animation';

interface ToolbarProps {
  activeTool: ToolType;
  primaryColor: string;
  secondaryColor: string;
  onSelectTool: (tool: ToolType) => void;
  onSwapColors: () => void;
  onOpenColorTab: () => void;
}

interface ToolDef {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'select' | 'draw' | 'deform' | 'nav';
}

const TOOLS: ToolDef[] = [
  { id: 'select', label: 'Select & Transform', shortcut: 'M', icon: MousePointer2, group: 'select' },
  { id: 'brush', label: 'Ink Brush', shortcut: 'B', icon: Brush, group: 'draw' },
  { id: 'pencil', label: 'Graphite Pencil', shortcut: 'P', icon: Pencil, group: 'draw' },
  { id: 'marker', label: 'Chisel Marker', shortcut: 'K', icon: Highlighter, group: 'draw' },
  { id: 'airbrush', label: 'Airbrush', shortcut: 'A', icon: SprayCan, group: 'draw' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser, group: 'draw' },
  { id: 'fill', label: 'Scanline Flood Fill', shortcut: 'G', icon: PaintBucket, group: 'draw' },
  { id: 'shape', label: 'Geometric Shapes', shortcut: 'U', icon: Shapes, group: 'draw' },
  { id: 'liquify', label: 'Liquify Push/Pull', shortcut: 'L', icon: Waves, group: 'deform' },
  { id: 'warp', label: 'Mesh & Curve Warp', shortcut: 'W', icon: Grid3X3, group: 'deform' },
  { id: 'rig', label: '2D Bones & Pins', shortcut: 'R', icon: Bone, group: 'deform' },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette, group: 'nav' },
  { id: 'hand', label: 'Pan Desk', shortcut: 'H', icon: Hand, group: 'nav' },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  primaryColor,
  secondaryColor,
  onSelectTool,
  onSwapColors,
  onOpenColorTab,
}) => {
  return (
    <aside
      aria-label="Animation tools"
      className="w-12 shrink-0 bg-[#FAF7F0] border-r border-[#D8D0C0] flex flex-col items-center py-1.5 justify-between select-none overflow-y-auto"
    >
      <div className="flex flex-col items-center gap-0.5 w-full px-1">
        {TOOLS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeTool === item.id;
          const prevGroup = idx > 0 ? TOOLS[idx - 1].group : item.group;
          const showDivider = idx > 0 && prevGroup !== item.group;

          return (
            <React.Fragment key={item.id}>
              {showDivider && <div className="w-6 h-px bg-[#DFD7C8] my-0.5" aria-hidden="true" />}
              <button
                type="button"
                onClick={() => onSelectTool(item.id)}
                aria-label={`${item.label} (${item.shortcut})`}
                aria-pressed={isActive}
                title={`${item.label} (${item.shortcut})`}
                className={`relative w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-[#C84B31] text-white shadow-xs'
                    : 'text-[#3B362E] hover:bg-[#EDE7DB] hover:text-[#1F1D1A]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span
                  className={`absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none ${
                    isActive ? 'text-white/85' : 'text-[#8A8275]'
                  }`}
                >
                  {item.shortcut}
                </span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Primary / Secondary Ink Swatches + Clean Swap Button */}
      <div className="flex flex-col items-center gap-1 pt-1.5 border-t border-[#DFD7C8] w-full px-1 mt-1 shrink-0">
        <div className="relative w-8 h-8">
          <button
            type="button"
            onClick={onOpenColorTab}
            aria-label={`Secondary color ${secondaryColor}`}
            title={`Secondary color (${secondaryColor})`}
            className="w-4.5 h-4.5 rounded border border-[#1F1D1A]/30 absolute bottom-0 right-0 shadow-xs"
            style={{ backgroundColor: secondaryColor }}
          />
          <button
            type="button"
            onClick={onOpenColorTab}
            aria-label={`Primary color ${primaryColor}`}
            title={`Primary ink color (${primaryColor})`}
            className="w-5.5 h-5.5 rounded border-2 border-white ring-1 ring-[#1F1D1A]/30 absolute top-0 left-0 shadow-xs"
            style={{ backgroundColor: primaryColor }}
          />
        </div>
        <button
          type="button"
          onClick={onSwapColors}
          aria-label="Swap primary and secondary colors"
          title="Swap Colors (X)"
          className="w-8 h-5 rounded flex items-center justify-center text-[#5C564C] hover:bg-[#EDE7DB] hover:text-[#1F1D1A] transition-colors"
        >
          <ArrowLeftRight className="w-3 h-3" />
        </button>
      </div>
    </aside>
  );
};
