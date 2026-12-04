export type ToolType =
  | 'select'
  | 'brush'
  | 'pencil'
  | 'marker'
  | 'airbrush'
  | 'eraser'
  | 'fill'
  | 'shape'
  | 'liquify'
  | 'warp'
  | 'rig'
  | 'eyedropper'
  | 'hand';

export type ShapeKind = 'line' | 'rect' | 'ellipse' | 'triangle' | 'arc';

export type SymmetryMode = 'none' | 'vertical' | 'horizontal' | 'quad' | 'radial6';

export type PressureCurve = 'linear' | 'soft' | 'firm' | 'flat';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light';

export type LiquifyBrushMode = 'push' | 'pull' | 'bloat' | 'pinch' | 'twirlCW' | 'twirlCCW' | 'smooth';

export type LiquifyTargetMode = 'mesh' | 'direct';

export type CurveWarpPreset =
  | 'none'
  | 'arc'
  | 'arch'
  | 'bulge'
  | 'flag'
  | 'wave'
  | 'twist'
  | 'squeeze';

export type RigSubMode = 'bone-add' | 'bone-pose' | 'pin';

export type EasingPreset =
  | 'step'
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'overshoot'
  | 'bounce'
  | 'custom';

export interface CubicBezierSpec {
  preset: EasingPreset;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface LayerTransform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  skewX: number; // degrees
  skewY: number; // degrees
  pivotX: number; // normalized 0..1 relative to canvas
  pivotY: number; // normalized 0..1 relative to canvas
}

export interface MeshPoint {
  u: number; // normalized 0..1 rest position
  v: number;
  dx: number; // canvas pixel offset
  dy: number;
}

export interface MeshDeformState {
  cols: number;
  rows: number;
  points: MeshPoint[];
  warpPreset: CurveWarpPreset;
  warpBend: number; // -100..100
  warpHorizontal: number; // -100..100
  warpVertical: number; // -100..100
}

export interface BoneDef {
  id: string;
  name: string;
  parentId: string | null;
  x: number; // rest joint start X (canvas px)
  y: number; // rest joint start Y (canvas px)
  length: number;
  restAngle: number; // radians
  influenceRadius: number;
}

export interface BonePoseState {
  /** Map from boneId to delta rotation in radians and optional root translation */
  rotations: Record<string, number>;
  translations: Record<string, Point2D>;
}

export interface PuppetPinDef {
  id: string;
  name: string;
  x: number; // rest X
  y: number; // rest Y
  radius: number;
}

export interface PuppetPinPoseState {
  /** Map from pinId to pixel offset {x, y} */
  offsets: Record<string, Point2D>;
}

export interface LayerKeyframe {
  frame: number;
  transform?: LayerTransform;
  mesh?: MeshDeformState;
  bonePose?: BonePoseState;
  pinPose?: PuppetPinPoseState;
  easing: CubicBezierSpec;
}

export interface CelData {
  id: string;
  /** Data URL (PNG) stored for serialization & fast snapshot restore */
  dataUrl: string;
}

export interface AnimationLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  solo: boolean;
  opacity: number; // 0..1
  blendMode: BlendMode;
  colorTag: string;
  parentLayerId: string | null;
  parentBoneId: string | null;
  /** Map of frameIndex (0-based) -> CelData. Missing frame inherits previous cel (extended hold) unless emptyCelFrames marks it explicitly empty. */
  cels: Record<number, CelData>;
  /** Frame indices explicitly cleared/blank so hold stops here */
  emptyFrames: number[];
  /** Keyframed transforms, non-destructive meshes, bone poses, and puppet pins */
  keyframes: Record<number, LayerKeyframe>;
  /** Rest skeleton bones defined for this layer */
  bones: BoneDef[];
  /** Rest puppet pins defined for this layer */
  pins: PuppetPinDef[];
  /** Default mesh grid density */
  meshCols: number;
  meshRows: number;
}

export interface OnionSkinConfig {
  enabled: boolean;
  prevFrames: number;
  nextFrames: number;
  opacity: number;
  prevTint: string;
  nextTint: string;
  showAllLayers: boolean;
}

export interface AudioTrackState {
  name: string;
  duration: number;
  offsetSec: number;
  volume: number;
  muted: boolean;
  waveform: number[]; // normalized 0..1 peaks
  dataUrl?: string; // base64 wav/mp3 for persistence or synthetic flag
  isDemoTrack?: boolean;
}

export interface BrushSettings {
  size: number;
  opacity: number;
  hardness: number;
  stabilizer: number; // 0..10
  pressureCurve: PressureCurve;
  pressureSize: boolean;
  pressureOpacity: boolean;
  fillTolerance: number;
  shapeKind: ShapeKind;
  shapeFilled: boolean;
  symmetry: SymmetryMode;
}

export interface LiquifySettings {
  mode: LiquifyBrushMode;
  target: LiquifyTargetMode;
  radius: number;
  strength: number; // 0.1..1.0
}

export interface SelectionBox {
  layerId: string;
  frame: number;
  /** Original bounding box in canvas px */
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  /** Current transform relative to center */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  skewX: number; // degrees
  skewY: number; // degrees
  flipH: boolean;
  flipV: boolean;
  /** Extracted bitmap of just the selected drawing */
  imageDataUrl: string;
  /** Remainder of the cel outside selection (empty when whole drawing is tapped) */
  backgroundDataUrl: string;
}

export interface MoveAutoRecordSettings {
  autoRecordControls: boolean;
  autoRecordDrag: boolean;
  stepPx: number;
  rotateStepDeg: number;
  scaleStepPct: number;
}

export interface ViewportState {
  zoom: number;
  panX: number;
  panY: number;
  rotation: number; // desk lightbox rotation in degrees
  showGrid: boolean;
  showMotionPaths: boolean;
  showRigOverlay: boolean;
  showMeshOverlay: boolean;
  lightboxBacklight: number; // 0..1 warm glow intensity
}

export interface CelDeskProject {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  backgroundColor: string;
  transparentBg: boolean;
  layers: AnimationLayer[];
  onionSkin: OnionSkinConfig;
  audio: AudioTrackState | null;
  updatedAt: number;
}

export type InspectorTab = 'tool' | 'move' | 'color' | 'deform' | 'rig' | 'curve' | 'layers';

export const DEFAULT_TRANSFORM: LayerTransform = {
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  skewX: 0,
  skewY: 0,
  pivotX: 0.5,
  pivotY: 0.5,
};

export const DEFAULT_EASING: CubicBezierSpec = {
  preset: 'easeInOut',
  x1: 0.42,
  y1: 0,
  x2: 0.58,
  y2: 1,
};
