import React from 'react';
import {
  AnimationLayer,
  BrushSettings,
  CubicBezierSpec,
  InspectorTab,
  LayerTransform,
  LiquifySettings,
  MeshDeformState,
  MoveAutoRecordSettings,
  PressureCurve,
  RigSubMode,
  SelectionBox,
  ShapeKind,
  SymmetryMode,
  ToolType,
} from '../types/animation';
import { ColorInspector } from './ColorInspector';
import { CurveEditorPanel } from './CurveEditorPanel';
import { DeformPanel, RigPanel } from './DeformRigPanel';
import { LayersPanel } from './LayersPanel';
import { MovePanel } from './MovePanel';

interface RightInspectorProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  brush: BrushSettings;
  onUpdateBrush: (patch: Partial<BrushSettings>) => void;
  primaryColor: string;
  secondaryColor: string;
  customSwatches: string[];
  onChangePrimary: (hex: string) => void;
  onChangeSecondary: (hex: string) => void;
  onSwapColors: () => void;
  onAddSwatch: (hex: string) => void;
  // Move props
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
  onSetDimensions: (w: number, h: number) => void;
  onSetRotation: (deg: number) => void;
  onSetSkew: (sx: number, sy: number) => void;
  onFlip: (axis: 'h' | 'v') => void;
  onResetTransform: () => void;
  onRecordFrameNext: () => void;
  onToggleLayerKeyframe: () => void;
  // Deform props
  liquify: LiquifySettings;
  meshState: MeshDeformState;
  hasMeshKeyframe: boolean;
  showMeshOverlay: boolean;
  onUpdateLiquify: (patch: Partial<LiquifySettings>) => void;
  onUpdateCurveWarp: (patch: Partial<Pick<MeshDeformState, 'warpPreset' | 'warpBend' | 'warpHorizontal' | 'warpVertical'>>) => void;
  onChangeMeshGrid: (cols: number, rows: number) => void;
  onToggleMeshOverlay: () => void;
  onKeyframeMesh: () => void;
  onResetMesh: () => void;
  onBakeMeshToCel: () => void;
  // Rig props
  activeLayer: AnimationLayer;
  allLayers: AnimationLayer[];
  rigSubMode: RigSubMode;
  showRigOverlay: boolean;
  hasPoseKeyframe: boolean;
  onSetRigSubMode: (mode: RigSubMode) => void;
  onToggleRigOverlay: () => void;
  onAddStarterBoneChain: () => void;
  onAddQuickPuppetPins: () => void;
  onKeyframeRigPose: () => void;
  onResetRigPose: () => void;
  onClearBones: () => void;
  onClearPins: () => void;
  onSetParentLayer: (parentLayerId: string | null, parentBoneId: string | null) => void;
  // Curve props
  activeEasing: CubicBezierSpec;
  showMotionPaths: boolean;
  onChangeEasing: (spec: CubicBezierSpec) => void;
  onToggleMotionPaths: () => void;
  onSelectFrame: (frame: number) => void;
  onDeleteKeyframe: (frame: number) => void;
  // Layers props
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onUpdateLayer: (id: string, patch: Partial<AnimationLayer>) => void;
}

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'tool', label: 'Tool' },
  { id: 'move', label: 'Move' },
  { id: 'color', label: 'Color' },
  { id: 'deform', label: 'Deform' },
  { id: 'rig', label: 'Rig' },
  { id: 'curve', label: 'Curve' },
  { id: 'layers', label: 'Layers' },
];

const PRESSURE_CURVES: { id: PressureCurve; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'soft', label: 'Soft' },
  { id: 'firm', label: 'Firm' },
  { id: 'flat', label: 'Flat' },
];

const SYMMETRY_MODES: { id: SymmetryMode; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horiz' },
  { id: 'quad', label: '4-Way' },
  { id: 'radial6', label: '6-Radial' },
];

const SHAPE_KINDS: { id: ShapeKind; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'rect', label: 'Rect' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'arc', label: 'Arc' },
];

export const RightInspector: React.FC<RightInspectorProps> = (props) => {
  const { activeTab, onChangeTab, brush, onUpdateBrush, activeTool } = props;

  return (
    <aside
      aria-label="Studio Inspector"
      className="w-76 shrink-0 bg-[#FAF7F0] border-l border-[#D8D0C0] flex flex-col min-h-0 select-none"
    >
      {/* Clean Single-Line Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Inspector sections"
        className="grid grid-cols-7 border-b border-[#D8D0C0] bg-[#F1ECE1] shrink-0"
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeTab(t.id)}
              className={`py-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap border-b-2 ${
                isActive
                  ? 'bg-[#FAF7F0] text-[#C84B31] border-[#C84B31]'
                  : 'text-[#5C564C] border-transparent hover:text-[#1F1D1A] hover:bg-[#FAF7F0]/60'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTab === 'tool' && (
          <div className="flex flex-col gap-3.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DEC9]">
              <span className="font-semibold text-[#1F1D1A] capitalize">{activeTool} Settings</span>
              <span className="font-mono tabular-nums text-[11px] text-[#6E6659]">
                {brush.size}px · {Math.round(brush.opacity * 100)}%
              </span>
            </div>

            {/* Size, Opacity, Hardness */}
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-[#5C564C] mb-0.5">
                  <label htmlFor="brush-size">Stroke Size</label>
                  <span className="font-mono tabular-nums">{brush.size} px</span>
                </div>
                <input
                  id="brush-size"
                  type="range"
                  min={1}
                  max={120}
                  value={brush.size}
                  onChange={(e) => onUpdateBrush({ size: Number(e.target.value) })}
                  className="w-full accent-[#C84B31]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#5C564C] mb-0.5">
                  <label htmlFor="brush-opacity">Opacity</label>
                  <span className="font-mono tabular-nums">{Math.round(brush.opacity * 100)}%</span>
                </div>
                <input
                  id="brush-opacity"
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round(brush.opacity * 100)}
                  onChange={(e) => onUpdateBrush({ opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[#C84B31]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#5C564C] mb-0.5">
                  <label htmlFor="brush-hardness">Edge Hardness</label>
                  <span className="font-mono tabular-nums">{Math.round(brush.hardness * 100)}%</span>
                </div>
                <input
                  id="brush-hardness"
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(brush.hardness * 100)}
                  onChange={(e) => onUpdateBrush({ hardness: Number(e.target.value) / 100 })}
                  className="w-full accent-[#C84B31]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#5C564C] mb-0.5">
                  <label htmlFor="brush-stabilizer">Stroke Stabilizer</label>
                  <span className="font-mono tabular-nums">{brush.stabilizer}</span>
                </div>
                <input
                  id="brush-stabilizer"
                  type="range"
                  min={0}
                  max={10}
                  value={brush.stabilizer}
                  onChange={(e) => onUpdateBrush({ stabilizer: Number(e.target.value) })}
                  className="w-full accent-[#2D5B88]"
                />
              </div>
            </div>

            {/* Pressure Curve Presets */}
            <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
              <div className="font-semibold text-[#1F1D1A]">Pressure Curve</div>
              <div className="grid grid-cols-4 gap-1">
                {PRESSURE_CURVES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onUpdateBrush({ pressureCurve: c.id })}
                    className={`py-1 rounded border text-[11px] font-medium transition-colors ${
                      brush.pressureCurve === c.id
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-white text-[#5C564C] border-[#D8D0C0] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-[#3B362E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={brush.pressureSize}
                    onChange={(e) => onUpdateBrush({ pressureSize: e.target.checked })}
                    className="accent-[#C84B31]"
                  />
                  <span>Pressure → Size</span>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#3B362E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={brush.pressureOpacity}
                    onChange={(e) => onUpdateBrush({ pressureOpacity: e.target.checked })}
                    className="accent-[#C84B31]"
                  />
                  <span>Pressure → Alpha</span>
                </label>
              </div>
            </div>

            {/* Symmetry Axes */}
            <div className="space-y-1.5 pt-2 border-t border-[#E5DEC9]">
              <div className="font-semibold text-[#1F1D1A]">Symmetry Axes</div>
              <div className="grid grid-cols-3 gap-1">
                {SYMMETRY_MODES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onUpdateBrush({ symmetry: s.id })}
                    className={`py-1 rounded border text-[11px] font-medium transition-colors ${
                      brush.symmetry === s.id
                        ? 'bg-[#2D5B88] text-white border-[#22476B]'
                        : 'bg-white text-[#5C564C] border-[#D8D0C0] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Geometric Shape & Flood Fill options */}
            <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
              <div className="font-semibold text-[#1F1D1A]">Shapes & Fill</div>
              <div className="grid grid-cols-3 gap-1">
                {SHAPE_KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => {
                      onUpdateBrush({ shapeKind: k.id });
                      props.onSelectTool('shape');
                    }}
                    className={`py-1 rounded border text-[11px] font-medium transition-colors ${
                      brush.shapeKind === k.id && activeTool === 'shape'
                        ? 'bg-[#C84B31] text-white border-[#A83B24]'
                        : 'bg-white text-[#5C564C] border-[#D8D0C0] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span className="text-[11px] text-[#3B362E]">Filled Shapes</span>
                <input
                  type="checkbox"
                  checked={brush.shapeFilled}
                  onChange={(e) => onUpdateBrush({ shapeFilled: e.target.checked })}
                  className="accent-[#C84B31]"
                />
              </label>
              <div>
                <div className="flex justify-between text-[11px] text-[#5C564C] mb-0.5">
                  <label htmlFor="fill-tolerance">Flood Fill Tolerance</label>
                  <span className="font-mono tabular-nums">{brush.fillTolerance}</span>
                </div>
                <input
                  id="fill-tolerance"
                  type="range"
                  min={0}
                  max={120}
                  value={brush.fillTolerance}
                  onChange={(e) => onUpdateBrush({ fillTolerance: Number(e.target.value) })}
                  className="w-full accent-[#2D5B88]"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'move' && (
          <MovePanel
            selection={props.selection}
            layerTransform={props.layerTransform}
            moveSettings={props.moveSettings}
            currentFrame={props.currentFrame}
            totalFrames={props.totalFrames}
            hasTransformKeyframe={props.hasTransformKeyframe}
            onSelectWholeDrawing={props.onSelectWholeDrawing}
            onCommitSelection={props.onCommitSelection}
            onUpdateMoveSettings={props.onUpdateMoveSettings}
            onStepMove={props.onStepMove}
            onScaleDelta={props.onScaleDelta}
            onRotateDelta={props.onRotateDelta}
            onSetDimensions={props.onSetDimensions}
            onSetRotation={props.onSetRotation}
            onSetSkew={props.onSetSkew}
            onFlip={props.onFlip}
            onResetTransform={props.onResetTransform}
            onRecordFrameNext={props.onRecordFrameNext}
            onToggleLayerKeyframe={props.onToggleLayerKeyframe}
          />
        )}

        {activeTab === 'color' && (
          <ColorInspector
            primaryColor={props.primaryColor}
            secondaryColor={props.secondaryColor}
            brushOpacity={brush.opacity}
            customSwatches={props.customSwatches}
            onChangePrimary={props.onChangePrimary}
            onChangeSecondary={props.onChangeSecondary}
            onSwapColors={props.onSwapColors}
            onChangeOpacity={(opacity) => onUpdateBrush({ opacity })}
            onAddSwatch={props.onAddSwatch}
          />
        )}

        {activeTab === 'deform' && (
          <DeformPanel
            activeTool={activeTool}
            liquify={props.liquify}
            meshState={props.meshState}
            hasMeshKeyframe={props.hasMeshKeyframe}
            showMeshOverlay={props.showMeshOverlay}
            onSelectTool={props.onSelectTool}
            onUpdateLiquify={props.onUpdateLiquify}
            onUpdateCurveWarp={props.onUpdateCurveWarp}
            onChangeMeshGrid={props.onChangeMeshGrid}
            onToggleMeshOverlay={props.onToggleMeshOverlay}
            onKeyframeMesh={props.onKeyframeMesh}
            onResetMesh={props.onResetMesh}
            onBakeMeshToCel={props.onBakeMeshToCel}
          />
        )}

        {activeTab === 'rig' && (
          <RigPanel
            activeLayer={props.activeLayer}
            allLayers={props.allLayers}
            activeTool={activeTool}
            rigSubMode={props.rigSubMode}
            showRigOverlay={props.showRigOverlay}
            hasPoseKeyframe={props.hasPoseKeyframe}
            onSelectTool={props.onSelectTool}
            onSetRigSubMode={props.onSetRigSubMode}
            onToggleRigOverlay={props.onToggleRigOverlay}
            onAddStarterBoneChain={props.onAddStarterBoneChain}
            onAddQuickPuppetPins={props.onAddQuickPuppetPins}
            onKeyframeRigPose={props.onKeyframeRigPose}
            onResetRigPose={props.onResetRigPose}
            onClearBones={props.onClearBones}
            onClearPins={props.onClearPins}
            onSetParentLayer={props.onSetParentLayer}
          />
        )}

        {activeTab === 'curve' && (
          <CurveEditorPanel
            activeLayer={props.activeLayer}
            currentFrame={props.currentFrame}
            activeEasing={props.activeEasing}
            showMotionPaths={props.showMotionPaths}
            onChangeEasing={props.onChangeEasing}
            onToggleMotionPaths={props.onToggleMotionPaths}
            onSelectFrame={props.onSelectFrame}
            onDeleteKeyframe={props.onDeleteKeyframe}
          />
        )}

        {activeTab === 'layers' && (
          <LayersPanel
            layers={props.allLayers}
            activeLayerId={props.activeLayer.id}
            onSelectLayer={props.onSelectLayer}
            onAddLayer={props.onAddLayer}
            onDuplicateLayer={props.onDuplicateLayer}
            onDeleteLayer={props.onDeleteLayer}
            onMoveLayer={props.onMoveLayer}
            onUpdateLayer={props.onUpdateLayer}
          />
        )}
      </div>
    </aside>
  );
};
