import React from 'react';
import {
  Bone,
  CheckCircle2,
  Grid3X3,
  KeyRound,
  Layers,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  Waves,
} from 'lucide-react';
import {
  AnimationLayer,
  CurveWarpPreset,
  LiquifyBrushMode,
  LiquifySettings,
  MeshDeformState,
  RigSubMode,
  ToolType,
} from '../types/animation';

interface DeformPanelProps {
  activeTool: ToolType;
  liquify: LiquifySettings;
  meshState: MeshDeformState;
  hasMeshKeyframe: boolean;
  showMeshOverlay: boolean;
  onSelectTool: (tool: ToolType) => void;
  onUpdateLiquify: (patch: Partial<LiquifySettings>) => void;
  onUpdateCurveWarp: (patch: Partial<Pick<MeshDeformState, 'warpPreset' | 'warpBend' | 'warpHorizontal' | 'warpVertical'>>) => void;
  onChangeMeshGrid: (cols: number, rows: number) => void;
  onToggleMeshOverlay: () => void;
  onKeyframeMesh: () => void;
  onResetMesh: () => void;
  onBakeMeshToCel: () => void;
}

const LIQUIFY_MODES: { id: LiquifyBrushMode; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull / Stretch' },
  { id: 'bloat', label: 'Bloat' },
  { id: 'pinch', label: 'Pinch' },
  { id: 'twirlCW', label: 'Twirl CW' },
  { id: 'twirlCCW', label: 'Twirl CCW' },
  { id: 'smooth', label: 'Reconstruct' },
];

const WARP_PRESETS: { id: CurveWarpPreset; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'arc', label: 'Arc' },
  { id: 'arch', label: 'Arch' },
  { id: 'bulge', label: 'Bulge' },
  { id: 'flag', label: 'Flag' },
  { id: 'wave', label: 'Wave' },
  { id: 'twist', label: 'Twist' },
  { id: 'squeeze', label: 'Squeeze' },
];

export const DeformPanel: React.FC<DeformPanelProps> = ({
  activeTool,
  liquify,
  meshState,
  hasMeshKeyframe,
  showMeshOverlay,
  onSelectTool,
  onUpdateLiquify,
  onUpdateCurveWarp,
  onChangeMeshGrid,
  onToggleMeshOverlay,
  onKeyframeMesh,
  onResetMesh,
  onBakeMeshToCel,
}) => {
  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Mode Switcher: Liquify Brush vs Cage / Curve Warp */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFEAE0] rounded-md border border-[#DFD7C8]">
        <button
          type="button"
          onClick={() => onSelectTool('liquify')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-semibold transition-colors ${
            activeTool === 'liquify' ? 'bg-white text-[#1F1D1A] shadow-xs' : 'text-[#5C564C] hover:text-[#1F1D1A]'
          }`}
        >
          <Waves className="w-3.5 h-3.5" />
          <span>Liquify Brush</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTool('warp')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-semibold transition-colors ${
            activeTool === 'warp' ? 'bg-white text-[#1F1D1A] shadow-xs' : 'text-[#5C564C] hover:text-[#1F1D1A]'
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span>Mesh & Curve</span>
        </button>
      </div>

      {/* Deformation Workflow Mode: Keyframed Mesh vs Direct Per-Frame Bake */}
      <div className="space-y-1.5">
        <div className="font-semibold text-[#1F1D1A]">Liquify Target Mode</div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onUpdateLiquify({ target: 'mesh' })}
            className={`px-2 py-1.5 rounded border text-[11px] font-medium transition-colors ${
              liquify.target === 'mesh'
                ? 'bg-[#C84B31] text-white border-[#A83B24]'
                : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#EFEAE0]'
            }`}
          >
            Keyframed Mesh
          </button>
          <button
            type="button"
            onClick={() => onUpdateLiquify({ target: 'direct' })}
            className={`px-2 py-1.5 rounded border text-[11px] font-medium transition-colors ${
              liquify.target === 'direct'
                ? 'bg-[#C84B31] text-white border-[#A83B24]'
                : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#EFEAE0]'
            }`}
          >
            Direct Bake Cel
          </button>
        </div>
        <p className="text-[11px] text-[#6E6659] leading-snug">
          {liquify.target === 'mesh'
            ? 'Non-destructive: stores mesh deformation keyframes and tweens smoothly across frames.'
            : 'Direct Photoshop liquify: pushes and stretches pixels directly on the current cel.'}
        </p>
      </div>

      {/* Liquify Brush Modes */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="font-semibold text-[#1F1D1A]">Liquify Sculpt Tool</div>
        <div className="grid grid-cols-2 gap-1">
          {LIQUIFY_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onUpdateLiquify({ mode: m.id });
                if (activeTool !== 'liquify') onSelectTool('liquify');
              }}
              className={`px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                liquify.mode === m.id
                  ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                  : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#EFEAE0]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[#5C564C]">
            <label htmlFor="liq-radius">Brush Radius</label>
            <span className="font-mono tabular-nums">{liquify.radius}px</span>
          </div>
          <input
            id="liq-radius"
            type="range"
            min={30}
            max={340}
            value={liquify.radius}
            onChange={(e) => onUpdateLiquify({ radius: Number(e.target.value) })}
            className="w-full accent-[#C84B31]"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[#5C564C]">
            <label htmlFor="liq-strength">Pressure / Strength</label>
            <span className="font-mono tabular-nums">{Math.round(liquify.strength * 100)}%</span>
          </div>
          <input
            id="liq-strength"
            type="range"
            min={10}
            max={100}
            value={Math.round(liquify.strength * 100)}
            onChange={(e) => onUpdateLiquify({ strength: Number(e.target.value) / 100 })}
            className="w-full accent-[#C84B31]"
          />
        </div>
      </div>

      {/* Curve Warp & Mesh Cage */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">Curve Warp & Cage</span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#5C564C] cursor-pointer">
            <input
              type="checkbox"
              checked={showMeshOverlay}
              onChange={onToggleMeshOverlay}
              className="accent-[#2D5B88]"
            />
            <span>Show Cage</span>
          </label>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {WARP_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onUpdateCurveWarp({
                  warpPreset: p.id,
                  warpBend: p.id === 'none' ? 0 : meshState.warpBend === 0 ? 35 : meshState.warpBend,
                });
                if (activeTool !== 'warp') onSelectTool('warp');
              }}
              className={`py-1 rounded border text-[11px] font-medium transition-colors ${
                meshState.warpPreset === p.id
                  ? 'bg-[#2D5B88] text-white border-[#23496E]'
                  : 'bg-white text-[#3B362E] border-[#D8D0C0] hover:bg-[#EFEAE0]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#5C564C]">
              <label htmlFor="warp-bend">Bend</label>
              <span className="font-mono tabular-nums">{Math.round(meshState.warpBend)}%</span>
            </div>
            <input
              id="warp-bend"
              type="range"
              min={-100}
              max={100}
              value={Math.round(meshState.warpBend)}
              onChange={(e) => onUpdateCurveWarp({ warpBend: Number(e.target.value) })}
              className="w-full accent-[#2D5B88]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[10px] text-[#6E6659]">
                <label htmlFor="warp-horiz">H-Taper</label>
                <span className="font-mono tabular-nums">{Math.round(meshState.warpHorizontal)}</span>
              </div>
              <input
                id="warp-horiz"
                type="range"
                min={-100}
                max={100}
                value={Math.round(meshState.warpHorizontal)}
                onChange={(e) => onUpdateCurveWarp({ warpHorizontal: Number(e.target.value) })}
                className="w-full accent-[#2D5B88]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-[#6E6659]">
                <label htmlFor="warp-vert">V-Taper</label>
                <span className="font-mono tabular-nums">{Math.round(meshState.warpVertical)}</span>
              </div>
              <input
                id="warp-vert"
                type="range"
                min={-100}
                max={100}
                value={Math.round(meshState.warpVertical)}
                onChange={(e) => onUpdateCurveWarp({ warpVertical: Number(e.target.value) })}
                className="w-full accent-[#2D5B88]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[#5C564C]">Lattice Grid</span>
          <div className="flex items-center gap-1">
            {[
              [3, 3],
              [4, 4],
              [6, 4],
            ].map(([c, r]) => (
              <button
                key={`${c}x${r}`}
                type="button"
                onClick={() => onChangeMeshGrid(c, r)}
                className={`px-2 py-0.5 rounded border font-mono text-[11px] ${
                  meshState.cols === c && meshState.rows === r
                    ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                    : 'bg-white text-[#5C564C] border-[#D8D0C0]'
                }`}
              >
                {c}×{r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Keyframe & Bake Actions */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#E5DEC9]">
        <button
          type="button"
          onClick={onKeyframeMesh}
          className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border font-medium transition-colors ${
            hasMeshKeyframe
              ? 'bg-[#C47F17] text-white border-[#A66A10]'
              : 'bg-[#C84B31] hover:bg-[#AE3D26] text-white border-[#A83B24]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{hasMeshKeyframe ? 'Update Mesh Key' : 'Keyframe Mesh'}</span>
        </button>
        <button
          type="button"
          onClick={onBakeMeshToCel}
          className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#2B7A57]" />
          <span>Bake to Cel</span>
        </button>
        <button
          type="button"
          onClick={onResetMesh}
          className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#5C564C] font-medium transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Mesh & Warp</span>
        </button>
      </div>
    </div>
  );
};

interface RigPanelProps {
  activeLayer: AnimationLayer;
  allLayers: AnimationLayer[];
  activeTool: ToolType;
  rigSubMode: RigSubMode;
  showRigOverlay: boolean;
  hasPoseKeyframe: boolean;
  onSelectTool: (tool: ToolType) => void;
  onSetRigSubMode: (mode: RigSubMode) => void;
  onToggleRigOverlay: () => void;
  onAddStarterBoneChain: () => void;
  onAddQuickPuppetPins: () => void;
  onKeyframeRigPose: () => void;
  onResetRigPose: () => void;
  onClearBones: () => void;
  onClearPins: () => void;
  onSetParentLayer: (parentLayerId: string | null, parentBoneId: string | null) => void;
}

export const RigPanel: React.FC<RigPanelProps> = ({
  activeLayer,
  allLayers,
  activeTool,
  rigSubMode,
  showRigOverlay,
  hasPoseKeyframe,
  onSelectTool,
  onSetRigSubMode,
  onToggleRigOverlay,
  onAddStarterBoneChain,
  onAddQuickPuppetPins,
  onKeyframeRigPose,
  onResetRigPose,
  onClearBones,
  onClearPins,
  onSetParentLayer,
}) => {
  const candidateParents = allLayers.filter((l) => l.id !== activeLayer.id);
  const currentParent = allLayers.find((l) => l.id === activeLayer.parentLayerId) ?? null;

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Sub-mode switcher: Add Bone / Pose Bones / Puppet Pins */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#1F1D1A]">2D Rigging Mode</span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#5C564C] cursor-pointer">
            <input
              type="checkbox"
              checked={showRigOverlay}
              onChange={onToggleRigOverlay}
              className="accent-[#2D5B88]"
            />
            <span>Overlay</span>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFEAE0] rounded-md border border-[#DFD7C8]">
          {[
            { id: 'bone-add' as RigSubMode, label: 'Add Bone' },
            { id: 'bone-pose' as RigSubMode, label: 'Pose FK' },
            { id: 'pin' as RigSubMode, label: 'Puppet Pin' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSetRigSubMode(item.id);
                if (activeTool !== 'rig') onSelectTool('rig');
              }}
              className={`py-1.5 rounded text-[11px] font-semibold transition-colors ${
                rigSubMode === item.id && activeTool === 'rig'
                  ? 'bg-white text-[#1F1D1A] shadow-xs'
                  : 'text-[#5C564C] hover:text-[#1F1D1A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-[#5C564C] leading-snug">
          {rigSubMode === 'bone-add' &&
            'Drag on canvas to draw a bone. Starting near an existing tip automatically chains a child bone.'}
          {rigSubMode === 'bone-pose' &&
            'Drag any bone tip on canvas to rotate its joint with live skinning and auto-keyframed pose tweening.'}
          {rigSubMode === 'pin' &&
            'Click canvas to drop Puppet Pins, or drag existing pins to bend and squash drawings organically.'}
        </p>
      </div>

      {/* Bone Chain Section */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-[#1F1D1A]">
            <Bone className="w-3.5 h-3.5 text-[#2D5B88]" />
            <span>Bone Chain ({activeLayer.bones.length})</span>
          </div>
          {activeLayer.bones.length > 0 && (
            <button
              type="button"
              onClick={onClearBones}
              aria-label="Clear all bones on layer"
              className="text-[11px] text-[#A93A28] hover:underline flex items-center gap-0.5"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {activeLayer.bones.length === 0 ? (
          <button
            type="button"
            onClick={onAddStarterBoneChain}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#2D5B88]" />
            <span>Insert 2-Bone Chain on Layer</span>
          </button>
        ) : (
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {activeLayer.bones.map((b, idx) => (
              <div
                key={b.id}
                className="flex items-center justify-between px-2 py-1 rounded bg-white border border-[#E2DACB]"
              >
                <span className="font-medium text-[#1F1D1A] truncate">
                  {idx + 1}. {b.name}
                </span>
                <span className="font-mono tabular-nums text-[10px] text-[#6E6659]">
                  {Math.round(b.length)}px
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Puppet Pins Section */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-[#1F1D1A]">
            <MapPin className="w-3.5 h-3.5 text-[#C84B31]" />
            <span>Puppet Pins ({activeLayer.pins.length})</span>
          </div>
          {activeLayer.pins.length > 0 && (
            <button
              type="button"
              onClick={onClearPins}
              aria-label="Clear all puppet pins on layer"
              className="text-[11px] text-[#A93A28] hover:underline flex items-center gap-0.5"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {activeLayer.pins.length === 0 && (
          <button
            type="button"
            onClick={onAddQuickPuppetPins}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#1F1D1A] font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#C84B31]" />
            <span>Drop 3 Bend & Squash Pins</span>
          </button>
        )}
      </div>

      {/* Hierarchical Multi-Layer Rig Parenting */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center gap-1.5 font-semibold text-[#1F1D1A]">
          <Layers className="w-3.5 h-3.5 text-[#2B7A57]" />
          <span>Multi-Layer Hierarchy</span>
        </div>

        <div className="space-y-1.5">
          <div>
            <label htmlFor="rig-parent-layer" className="block text-[10px] text-[#6E6659] mb-0.5">
              Parent Layer
            </label>
            <select
              id="rig-parent-layer"
              value={activeLayer.parentLayerId ?? ''}
              onChange={(e) => onSetParentLayer(e.target.value || null, null)}
              className="w-full px-2 py-1.5 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A]"
            >
              <option value="">None (Root Layer)</option>
              {candidateParents.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          {currentParent && currentParent.bones.length > 0 && (
            <div>
              <label htmlFor="rig-parent-bone" className="block text-[10px] text-[#6E6659] mb-0.5">
                Attach to Parent Bone
              </label>
              <select
                id="rig-parent-bone"
                value={activeLayer.parentBoneId ?? ''}
                onChange={(e) => onSetParentLayer(currentParent.id, e.target.value || null)}
                className="w-full px-2 py-1.5 rounded bg-white border border-[#D8D0C0] text-[#1F1D1A]"
              >
                <option value="">Layer Transform Only</option>
                {currentParent.bones.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Keyframe Pose Controls */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#E5DEC9]">
        <button
          type="button"
          onClick={onKeyframeRigPose}
          className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border font-medium transition-colors ${
            hasPoseKeyframe
              ? 'bg-[#C47F17] text-white border-[#A66A10]'
              : 'bg-[#C84B31] hover:bg-[#AE3D26] text-white border-[#A83B24]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{hasPoseKeyframe ? 'Update Pose' : 'Keyframe Pose'}</span>
        </button>
        <button
          type="button"
          onClick={onResetRigPose}
          className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] text-[#5C564C] font-medium transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Pose</span>
        </button>
      </div>
    </div>
  );
};
