import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import {
  HSB,
  STUDIO_PALETTES,
  clamp,
  computeHarmonies,
  hexToHsb,
  hexToRgb,
  hsbToHex,
  normalizeHex,
  rgbToHex,
} from '../engine/color';

interface ColorInspectorProps {
  primaryColor: string;
  secondaryColor: string;
  brushOpacity: number;
  customSwatches: string[];
  onChangePrimary: (hex: string) => void;
  onChangeSecondary: (hex: string) => void;
  onSwapColors: () => void;
  onChangeOpacity: (opacity: number) => void;
  onAddSwatch: (hex: string) => void;
}

/**
 * Pro Color Inspector with 2D Saturation/Brightness square, Hue rail, Alpha slider,
 * HEX/RGB/HSB inputs, color harmonies, and curated studio gouache palettes.
 *
 * All parent callbacks (`onChangePrimary`, `onSwapColors`) are invoked directly
 * inside event handlers (never inside functional setState updaters) to guarantee
 * zero React state-update-during-render warnings.
 */
export const ColorInspector: React.FC<ColorInspectorProps> = ({
  primaryColor,
  secondaryColor,
  brushOpacity,
  customSwatches,
  onChangePrimary,
  onSwapColors,
  onChangeOpacity,
  onAddSwatch,
}) => {
  const [hsb, setHsb] = useState<HSB>(() => hexToHsb(primaryColor));
  const [hexDraft, setHexDraft] = useState<string>(() => normalizeHex(primaryColor));
  const [paletteIdx, setPaletteIdx] = useState<number>(0);

  const squareRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const draggingSquare = useRef(false);
  const draggingHue = useRef(false);

  // Sync local HSB/HEX draft when parent primaryColor changes externally (e.g. swap or eyedropper)
  useEffect(() => {
    const normalized = normalizeHex(primaryColor);
    const currentFromHsb = hsbToHex(hsb);
    if (normalized !== currentFromHsb) {
      setHsb(hexToHsb(normalized));
    }
    setHexDraft(normalized);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryColor]);

  const rgb = useMemo(() => hexToRgb(primaryColor), [primaryColor]);
  const harmonies = useMemo(() => computeHarmonies(primaryColor), [primaryColor]);

  const commitHsb = (next: HSB) => {
    setHsb(next);
    const nextHex = hsbToHex(next);
    setHexDraft(nextHex);
    onChangePrimary(nextHex);
  };

  const updateSquareFromPointer = (clientX: number, clientY: number) => {
    const el = squareRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.round(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
    const b = Math.round(clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100));
    commitHsb({ h: hsb.h, s, b });
  };

  const updateHueFromPointer = (clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const h = Math.round(clamp(((clientX - rect.left) / rect.width) * 359, 0, 359));
    commitHsb({ h, s: hsb.s, b: hsb.b });
  };

  const handleRgbChange = (channel: 'r' | 'g' | 'b', val: number) => {
    const nextRgb = { ...rgb, [channel]: clamp(val, 0, 255) };
    const nextHex = rgbToHex(nextRgb);
    setHsb(hexToHsb(nextHex));
    setHexDraft(nextHex);
    onChangePrimary(nextHex);
  };

  const handleHexCommit = (raw: string) => {
    setHexDraft(raw);
    const cleaned = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      const normalized = `#${cleaned.toUpperCase()}`;
      setHsb(hexToHsb(normalized));
      onChangePrimary(normalized);
    }
  };

  const pureHueHex = hsbToHex({ h: hsb.h, s: 100, b: 100 });
  const activePalette = STUDIO_PALETTES[paletteIdx] ?? STUDIO_PALETTES[0];

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Primary / Secondary Swatch Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DEC9]">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-md border border-[#1F1D1A]/20 shadow-xs"
            style={{ backgroundColor: primaryColor }}
            aria-label={`Primary swatch ${primaryColor}`}
          />
          <div>
            <div className="text-[11px] font-semibold text-[#1F1D1A]">Primary Ink</div>
            <div className="font-mono tabular-nums text-[11px] text-[#6E6659]">{normalizeHex(primaryColor)}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSwapColors}
            aria-label="Swap primary and secondary swatches"
            className="px-2 py-1 rounded border border-[#D8D0C0] bg-white hover:bg-[#EFEAE0] text-[#1F1D1A] flex items-center gap-1 transition-colors"
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>Swap</span>
          </button>
          <div
            className="w-6 h-6 rounded border border-[#1F1D1A]/20"
            style={{ backgroundColor: secondaryColor }}
            title={`Secondary color: ${secondaryColor}`}
          />
        </div>
      </div>

      {/* 2D Saturation / Brightness Color Square */}
      <div
        ref={squareRef}
        role="slider"
        aria-label="Color saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={hsb.s}
        tabIndex={0}
        onPointerDown={(e) => {
          draggingSquare.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateSquareFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingSquare.current) {
            updateSquareFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          draggingSquare.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="relative w-full h-36 rounded-md border border-[#C5BBA7] cursor-crosshair select-none overflow-hidden"
        style={{
          backgroundColor: pureHueHex,
          backgroundImage:
            'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)',
        }}
      >
        <div
          className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(31,29,26,0.75)] pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${hsb.s}%`,
            top: `${100 - hsb.b}%`,
            backgroundColor: primaryColor,
          }}
        />
      </div>

      {/* Hue Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[#5C564C]">
          <span>Hue</span>
          <span className="font-mono tabular-nums">{hsb.h}°</span>
        </div>
        <div
          ref={hueRef}
          role="slider"
          aria-label="Hue angle"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={hsb.h}
          tabIndex={0}
          onPointerDown={(e) => {
            draggingHue.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateHueFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (draggingHue.current) {
              updateHueFromPointer(e.clientX);
            }
          }}
          onPointerUp={(e) => {
            draggingHue.current = false;
            e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          className="relative w-full h-3.5 rounded-full border border-[#C5BBA7] cursor-ew-resize select-none"
          style={{
            background:
              'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
          }}
        >
          <div
            className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(31,29,26,0.65)] pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(hsb.h / 359) * 100}%`, backgroundColor: pureHueHex }}
          />
        </div>
      </div>

      {/* Alpha / Opacity Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-[#5C564C]">
          <label htmlFor="color-alpha-slider">Ink Opacity</label>
          <span className="font-mono tabular-nums">{Math.round(brushOpacity * 100)}%</span>
        </div>
        <input
          id="color-alpha-slider"
          type="range"
          min={5}
          max={100}
          value={Math.round(brushOpacity * 100)}
          onChange={(e) => onChangeOpacity(Number(e.target.value) / 100)}
          className="w-full accent-[#C84B31]"
        />
      </div>

      {/* HEX & RGB / HSB Numeric Inputs */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="col-span-2">
          <label htmlFor="hex-input" className="block text-[10px] text-[#6E6659] mb-0.5">
            HEX
          </label>
          <input
            id="hex-input"
            type="text"
            value={hexDraft}
            onChange={(e) => handleHexCommit(e.target.value)}
            onBlur={() => setHexDraft(normalizeHex(primaryColor))}
            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-[#1F1D1A]"
          />
        </div>
        <div>
          <label htmlFor="hsb-s-input" className="block text-[10px] text-[#6E6659] mb-0.5">
            Sat
          </label>
          <input
            id="hsb-s-input"
            type="number"
            min={0}
            max={100}
            value={hsb.s}
            onChange={(e) => commitHsb({ ...hsb, s: clamp(Number(e.target.value), 0, 100) })}
            className="w-full px-1.5 py-1 text-xs font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-[#1F1D1A]"
          />
        </div>
        <div>
          <label htmlFor="hsb-b-input" className="block text-[10px] text-[#6E6659] mb-0.5">
            Brt
          </label>
          <input
            id="hsb-b-input"
            type="number"
            min={0}
            max={100}
            value={hsb.b}
            onChange={(e) => commitHsb({ ...hsb, b: clamp(Number(e.target.value), 0, 100) })}
            className="w-full px-1.5 py-1 text-xs font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-[#1F1D1A]"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(['r', 'g', 'b'] as const).map((ch) => (
          <div key={ch}>
            <label htmlFor={`rgb-${ch}`} className="block text-[10px] text-[#6E6659] mb-0.5">
              {ch.toUpperCase()}
            </label>
            <input
              id={`rgb-${ch}`}
              type="number"
              min={0}
              max={255}
              value={rgb[ch]}
              onChange={(e) => handleRgbChange(ch, Number(e.target.value))}
              className="w-full px-1.5 py-1 text-xs font-mono tabular-nums bg-white border border-[#D8D0C0] rounded text-[#1F1D1A]"
            />
          </div>
        ))}
      </div>

      {/* Harmonies */}
      <div className="space-y-1.5 pt-2 border-t border-[#E5DEC9]">
        <div className="text-[11px] font-semibold text-[#1F1D1A]">Color Harmonies</div>
        <div className="space-y-1.5">
          {[
            { label: 'Shades', colors: harmonies.shades },
            { label: 'Analogous', colors: harmonies.analogous },
            { label: 'Triadic', colors: harmonies.triadic },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#6E6659] w-16 shrink-0">{row.label}</span>
              <div className="flex items-center gap-1 flex-1 justify-end">
                {row.colors.map((hex, idx) => (
                  <button
                    key={`${row.label}-${idx}`}
                    type="button"
                    onClick={() => onChangePrimary(hex)}
                    aria-label={`Pick ${row.label} color ${hex}`}
                    title={hex}
                    className="w-5 h-5 rounded border border-[#1F1D1A]/20 hover:scale-110 transition-transform"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Studio Palettes & Custom Swatches */}
      <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="studio-palette-select" className="text-[11px] font-semibold text-[#1F1D1A]">
            Studio Palette
          </label>
          <select
            id="studio-palette-select"
            value={paletteIdx}
            onChange={(e) => setPaletteIdx(Number(e.target.value))}
            className="text-[11px] bg-white border border-[#D8D0C0] rounded px-1.5 py-0.5 text-[#1F1D1A]"
          >
            {STUDIO_PALETTES.map((p, idx) => (
              <option key={p.name} value={idx}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-8 gap-1">
          {activePalette.colors.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChangePrimary(hex)}
              aria-label={`Select studio swatch ${hex}`}
              title={hex}
              className={`h-6 rounded border transition-transform hover:scale-105 ${
                normalizeHex(primaryColor) === normalizeHex(hex)
                  ? 'border-[#1F1D1A] ring-1 ring-[#C84B31]'
                  : 'border-[#1F1D1A]/20'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[#6E6659]">Saved Swatches</span>
          <button
            type="button"
            onClick={() => onAddSwatch(normalizeHex(primaryColor))}
            aria-label="Save current color to swatches"
            className="flex items-center gap-0.5 text-[11px] font-medium text-[#C84B31] hover:underline"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {customSwatches.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              type="button"
              onClick={() => onChangePrimary(hex)}
              aria-label={`Use saved swatch ${hex}`}
              title={hex}
              className="w-5 h-5 rounded border border-[#1F1D1A]/20 hover:scale-110 transition-transform"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
