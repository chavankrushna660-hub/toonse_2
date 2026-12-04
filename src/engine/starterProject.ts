import {
  AnimationLayer,
  AudioTrackState,
  CelDeskProject,
  DEFAULT_EASING,
  DEFAULT_TRANSFORM,
} from '../types/animation';
import { EASING_PRESETS } from './interpolation';

function createOffscreen(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeLayer(partial: Partial<AnimationLayer> & { id: string; name: string }): AnimationLayer {
  return {
    visible: true,
    locked: false,
    solo: false,
    opacity: 1,
    blendMode: 'source-over',
    colorTag: '#C84B31',
    parentLayerId: null,
    parentBoneId: null,
    cels: {},
    emptyFrames: [],
    keyframes: {},
    bones: [],
    pins: [],
    meshCols: 4,
    meshRows: 4,
    ...partial,
  };
}

/**
 * Generates the signature 12-frame 1280x720 @ 12 FPS multi-layer Bouncing Ball starter project.
 * Rendered onto crisp high-DPI offscreen canvases so users can immediately preview playback,
 * onion skinning, one-tap selection, deformation/rigging, and real video export.
 */
export function createBouncingBallStarterProject(): CelDeskProject {
  const width = 1280;
  const height = 720;
  const totalFrames = 12;
  const groundY = 588;

  // 1. Background / Studio Floor layer (held across all 12 frames)
  const bgLayer = makeLayer({
    id: 'layer-bg',
    name: 'Studio Floor',
    colorTag: '#6B6254',
    opacity: 1,
  });

  {
    const [canvas, ctx] = createOffscreen(width, height);
    // Warm architectural drafting studio horizon & registration ticks
    const grad = ctx.createLinearGradient(0, groundY, 0, height);
    grad.addColorStop(0, '#F5F0E4');
    grad.addColorStop(1, '#EAE2D2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, groundY, width, height - groundY);

    // Drafting ground rule
    ctx.strokeStyle = '#3D372F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, groundY);
    ctx.lineTo(width - 96, groundY);
    ctx.stroke();

    // Subtle measurement ticks along the studio baseline
    ctx.strokeStyle = 'rgba(61, 55, 47, 0.35)';
    ctx.lineWidth = 1.5;
    for (let x = 140; x <= width - 140; x += 50) {
      const major = (x - 140) % 200 === 0;
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, groundY + (major ? 14 : 7));
      ctx.stroke();
    }

    // Subtle blue non-photo pencil bounce arc guide
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 91, 136, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(220, 195);
    ctx.quadraticCurveTo(460, 175, 640, groundY - 46);
    ctx.quadraticCurveTo(820, 175, 1060, 195);
    ctx.stroke();
    ctx.restore();

    bgLayer.cels[0] = { id: 'cel-bg-0', dataUrl: canvas.toDataURL('image/png') };
  }

  // Ball physics trajectory across 12 frames (classic anticipation -> fall -> squash impact -> rebound -> hang)
  const framesSpec = [
    { x: 240, y: 205, sx: 1.0, sy: 1.0, rot: -8 },   // 0: peak left
    { x: 325, y: 218, sx: 1.02, sy: 0.98, rot: -4 }, // 1: ease out top
    { x: 412, y: 268, sx: 0.96, sy: 1.06, rot: 14 }, // 2: accelerating
    { x: 495, y: 356, sx: 0.88, sy: 1.18, rot: 22 }, // 3: fast stretch
    { x: 568, y: 465, sx: 0.82, sy: 1.26, rot: 20 }, // 4: pre-impact stretch
    { x: 640, y: 544, sx: 1.38, sy: 0.66, rot: 0 },  // 5: impact squash!
    { x: 705, y: 452, sx: 0.84, sy: 1.24, rot: -20 },// 6: rebound launch
    { x: 778, y: 344, sx: 0.9, sy: 1.14, rot: -18 }, // 7: ascending
    { x: 858, y: 262, sx: 0.97, sy: 1.04, rot: -10 },// 8: decelerating
    { x: 942, y: 215, sx: 1.03, sy: 0.97, rot: -2 }, // 9: near apex
    { x: 1020, y: 202, sx: 1.02, sy: 0.98, rot: 5 }, // 10: apex right
    { x: 1065, y: 216, sx: 0.98, sy: 1.02, rot: 10 },// 11: subtle hang loop
  ];

  // 2. Ground Shadow layer
  const shadowLayer = makeLayer({
    id: 'layer-shadow',
    name: 'Ball Shadow',
    colorTag: '#2D5B88',
    opacity: 0.9,
  });

  // 3. Bouncing Ball main cel layer
  const ballLayer = makeLayer({
    id: 'layer-ball',
    name: 'Bouncing Ball',
    colorTag: '#C84B31',
    opacity: 1,
  });

  // 4. Impact & Motion FX layer
  const fxLayer = makeLayer({
    id: 'layer-fx',
    name: 'Motion FX',
    colorTag: '#C47F17',
    opacity: 0.92,
  });

  const baseRadius = 58;

  for (let f = 0; f < totalFrames; f++) {
    const spec = framesSpec[f];

    // Draw Shadow
    {
      const [canvas, ctx] = createOffscreen(width, height);
      const heightAboveGround = Math.max(0, groundY - (spec.y + baseRadius * spec.sy));
      const proximity = Math.max(0.22, 1 - heightAboveGround / 420);
      const rx = baseRadius * (0.65 + 0.8 * proximity) * spec.sx;
      const ry = 9 + 7 * proximity;
      ctx.save();
      ctx.fillStyle = `rgba(38, 33, 27, ${0.14 + 0.34 * proximity})`;
      ctx.beginPath();
      ctx.ellipse(spec.x, groundY + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      shadowLayer.cels[f] = { id: `cel-shadow-${f}`, dataUrl: canvas.toDataURL('image/png') };
    }

    // Draw Hand-Inked Cel-Shaded Bouncing Ball
    {
      const [canvas, ctx] = createOffscreen(width, height);
      ctx.save();
      ctx.translate(spec.x, spec.y);
      ctx.rotate((spec.rot * Math.PI) / 180);
      ctx.scale(spec.sx, spec.sy);

      // Base vermilion cel fill
      const ballGrad = ctx.createRadialGradient(-18, -20, 8, 0, 0, baseRadius);
      ballGrad.addColorStop(0, '#E87354');
      ballGrad.addColorStop(0.55, '#C84B31');
      ballGrad.addColorStop(1, '#932E1C');

      ctx.beginPath();
      ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();

      // Cel shadow crescent along bottom-right
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(72, 19, 12, 0.28)';
      ctx.beginPath();
      ctx.arc(16, 18, baseRadius * 0.98, 0, Math.PI * 2);
      ctx.fill();

      // Animated stripe band so rotation is visually crisp
      ctx.strokeStyle = '#FAF3E6';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-baseRadius, -4);
      ctx.quadraticCurveTo(0, 14, baseRadius, -4);
      ctx.stroke();
      ctx.restore();

      // Warm cream specular highlight
      ctx.fillStyle = 'rgba(255, 249, 238, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-20, -22, 16, 9, -0.55, 0, Math.PI * 2);
      ctx.fill();

      // Crisp warm graphite ink outline
      ctx.strokeStyle = '#1F1D1A';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      ballLayer.cels[f] = { id: `cel-ball-${f}`, dataUrl: canvas.toDataURL('image/png') };
    }

    // Draw Dynamic Motion Lines / Impact Burst on key frames
    if (f === 4 || f === 5 || f === 6) {
      const [canvas, ctx] = createOffscreen(width, height);
      ctx.save();
      ctx.strokeStyle = '#1F1D1A';
      ctx.lineCap = 'round';
      if (f === 5) {
        // Impact dust & comic shock sparks at ground contact
        ctx.lineWidth = 3.5;
        const sparks = [
          [-92, -8, -128, -28],
          [-82, -26, -112, -56],
          [92, -8, 128, -28],
          [82, -26, 112, -56],
          [-45, 8, -75, 16],
          [45, 8, 75, 16],
        ];
        for (const [x1, y1, x2, y2] of sparks) {
          ctx.beginPath();
          ctx.moveTo(spec.x + x1, groundY + y1);
          ctx.lineTo(spec.x + x2, groundY + y2);
          ctx.stroke();
        }
      } else if (f === 4) {
        // Downward speed streaks
        ctx.strokeStyle = 'rgba(200, 75, 49, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(spec.x - 42, spec.y - 88);
        ctx.lineTo(spec.x - 62, spec.y - 145);
        ctx.moveTo(spec.x - 14, spec.y - 96);
        ctx.lineTo(spec.x - 30, spec.y - 160);
        ctx.stroke();
      } else if (f === 6) {
        // Rebound streaks
        ctx.strokeStyle = 'rgba(45, 91, 136, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(spec.x - 36, spec.y + 84);
        ctx.lineTo(spec.x - 56, spec.y + 132);
        ctx.moveTo(spec.x + 12, spec.y + 92);
        ctx.lineTo(spec.x - 6, spec.y + 140);
        ctx.stroke();
      }
      ctx.restore();
      fxLayer.cels[f] = { id: `cel-fx-${f}`, dataUrl: canvas.toDataURL('image/png') };
    } else {
      fxLayer.emptyFrames.push(f);
    }
  }

  return {
    id: 'starter-bouncing-ball',
    name: 'Bouncing Ball Study (16:9 HD)',
    width,
    height,
    fps: 12,
    totalFrames,
    backgroundColor: '#FFFFFF',
    transparentBg: false,
    layers: [bgLayer, shadowLayer, ballLayer, fxLayer],
    onionSkin: {
      enabled: true,
      prevFrames: 2,
      nextFrames: 1,
      opacity: 0.42,
      prevTint: '#2D5B88',
      nextTint: '#2B7A57',
      showAllLayers: false,
    },
    audio: null,
    updatedAt: Date.now(),
  };
}

/**
 * Generates a second starter preset showcasing 2D Rigging (Bone Chain + Hierarchical Child Layer + Keyframed Pose Tweening).
 */
export function createRiggedCharacterPreset(): CelDeskProject {
  const width = 1280;
  const height = 720;
  const totalFrames = 12;

  const armLayer = makeLayer({
    id: 'layer-arm',
    name: 'Rigged Arm (Bones)',
    colorTag: '#2D5B88',
    bones: [
      { id: 'bone-upper', name: 'Upper Arm', parentId: null, x: 460, y: 360, length: 185, restAngle: 0, influenceRadius: 150 },
      { id: 'bone-fore', name: 'Forearm', parentId: 'bone-upper', x: 645, y: 360, length: 175, restAngle: 0, influenceRadius: 140 },
    ],
    keyframes: {
      0: {
        frame: 0,
        bonePose: { rotations: { 'bone-upper': -0.35, 'bone-fore': -0.45 }, translations: {} },
        easing: EASING_PRESETS.easeInOut,
      },
      6: {
        frame: 6,
        bonePose: { rotations: { 'bone-upper': 0.35, 'bone-fore': 0.55 }, translations: {} },
        easing: EASING_PRESETS.easeInOut,
      },
      11: {
        frame: 11,
        bonePose: { rotations: { 'bone-upper': -0.3, 'bone-fore': -0.4 }, translations: {} },
        easing: EASING_PRESETS.easeInOut,
      },
    },
  });

  {
    const [canvas, ctx] = createOffscreen(width, height);
    // Stylized inked cartoon sleeve & forearm centered on the rest bone chain (460,360) -> (820,360)
    ctx.save();
    ctx.fillStyle = '#E8C59B';
    ctx.strokeStyle = '#1F1D1A';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Upper sleeve
    ctx.fillStyle = '#2D5B88';
    ctx.beginPath();
    ctx.roundRect(435, 322, 215, 76, 36);
    ctx.fill();
    ctx.stroke();

    // Forearm & cuff
    ctx.fillStyle = '#E8B88A';
    ctx.beginPath();
    ctx.roundRect(628, 330, 196, 60, 28);
    ctx.fill();
    ctx.stroke();

    // Elbow fold line
    ctx.beginPath();
    ctx.arc(645, 360, 24, -0.8, 0.8);
    ctx.stroke();
    ctx.restore();
    armLayer.cels[0] = { id: 'cel-arm-0', dataUrl: canvas.toDataURL('image/png') };
  }

  // Child layer parented directly to the forearm bone!
  const propLayer = makeLayer({
    id: 'layer-brush-prop',
    name: 'Ink Brush (Parented)',
    colorTag: '#C84B31',
    parentLayerId: 'layer-arm',
    parentBoneId: 'bone-fore',
  });

  {
    const [canvas, ctx] = createOffscreen(width, height);
    ctx.save();
    // Draw a studio brush held at the hand end (820, 360)
    ctx.translate(822, 360);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#C84B31';
    ctx.strokeStyle = '#1F1D1A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-14, -95, 28, 160, 12);
    ctx.fill();
    ctx.stroke();

    // Ferrule
    ctx.fillStyle = '#D9C5A0';
    ctx.fillRect(-14, -125, 28, 32);
    ctx.strokeRect(-14, -125, 28, 32);

    // Bristle tip
    ctx.fillStyle = '#1F1D1A';
    ctx.beginPath();
    ctx.moveTo(-14, -125);
    ctx.quadraticCurveTo(0, -185, 14, -125);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    propLayer.cels[0] = { id: 'cel-prop-0', dataUrl: canvas.toDataURL('image/png') };
  }

  return {
    id: `rigged-arm-${Date.now()}`,
    name: 'Rigged Arm & Parented Brush',
    width,
    height,
    fps: 12,
    totalFrames,
    backgroundColor: '#FFFFFF',
    transparentBg: false,
    layers: [armLayer, propLayer],
    onionSkin: {
      enabled: true,
      prevFrames: 2,
      nextFrames: 1,
      opacity: 0.38,
      prevTint: '#2D5B88',
      nextTint: '#2B7A57',
      showAllLayers: true,
    },
    audio: null,
    updatedAt: Date.now(),
  };
}

export function createBlankProject(
  name: string,
  width: number,
  height: number,
  fps = 12,
  totalFrames = 12
): CelDeskProject {
  const sketchLayer = makeLayer({
    id: `layer-sketch-${Date.now()}`,
    name: 'Rough Sketch',
    colorTag: '#2D5B88',
  });
  const inkLayer = makeLayer({
    id: `layer-ink-${Date.now() + 1}`,
    name: 'Clean Ink',
    colorTag: '#C84B31',
  });
  return {
    id: `project-${Date.now()}`,
    name,
    width,
    height,
    fps,
    totalFrames,
    backgroundColor: '#FFFFFF',
    transparentBg: false,
    layers: [sketchLayer, inkLayer],
    onionSkin: {
      enabled: true,
      prevFrames: 2,
      nextFrames: 1,
      opacity: 0.4,
      prevTint: '#2D5B88',
      nextTint: '#2B7A57',
      showAllLayers: false,
    },
    audio: null,
    updatedAt: Date.now(),
  };
}

/**
 * Generates a real PCM WAV audio clip synchronized to the 12-frame bounce cycle
 * (soft studio tick + resonant low bounce thump on impact frame 5) so users can
 * immediately preview waveform sync and audio-mixed MP4/WebM export without uploading a file.
 */
export function generateDemoBounceAudio(totalFrames = 12, fps = 12): AudioTrackState {
  const sampleRate = 22050;
  const duration = Math.max(1, totalFrames / fps);
  const numSamples = Math.floor(sampleRate * duration);
  const samples = new Float32Array(numSamples);

  const impactTime = 5 / fps; // frame 5 impact!
  const tickInterval = 2 / fps;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let val = 0;

    // Bounce boing/thump right at impact frame
    const dtImpact = t - impactTime;
    if (dtImpact >= 0 && dtImpact < 0.32) {
      const env = Math.exp(-dtImpact * 14);
      const freq = 115 + 220 * Math.exp(-dtImpact * 18);
      val += Math.sin(2 * Math.PI * freq * dtImpact) * env * 0.65;
    }

    // Subtle wooden studio metronome tick every 2 frames
    const modTick = t % tickInterval;
    if (modTick < 0.025) {
      const env = Math.exp(-modTick * 160);
      val += Math.sin(2 * Math.PI * 880 * modTick) * env * 0.16;
    }

    samples[i] = Math.max(-1, Math.min(1, val));
  }

  // Encode 16-bit mono PCM WAV to base64 dataUrl
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, Math.round(samples[i] * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const dataUrl = `data:audio/wav;base64,${btoa(binary)}`;

  // Compute 96 normalized waveform peaks
  const bars = 96;
  const blockSize = Math.max(1, Math.floor(numSamples / bars));
  const waveform: number[] = [];
  for (let b = 0; b < bars; b++) {
    let peak = 0;
    const start = b * blockSize;
    const end = Math.min(numSamples, start + blockSize);
    for (let i = start; i < end; i++) {
      const a = Math.abs(samples[i]);
      if (a > peak) peak = a;
    }
    waveform.push(Number(peak.toFixed(3)));
  }

  return {
    name: 'Studio Bounce SFX.wav',
    duration,
    offsetSec: 0,
    volume: 0.85,
    muted: false,
    waveform,
    dataUrl,
    isDemoTrack: true,
  };
}

export { DEFAULT_EASING, DEFAULT_TRANSFORM };
