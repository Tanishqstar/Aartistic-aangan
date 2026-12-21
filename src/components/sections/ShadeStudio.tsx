import React, { useMemo } from 'react';
import { Check, Plus, RotateCcw, Move3d, Trash2 } from 'lucide-react';
import { RANGOLI_SHADES, RangoliShade } from '../../data/shades';

interface ShadeStudioProps {
  activeShade: RangoliShade;
  onSelectShade: (shadeId: string) => void;
  paletteIds: string[];
  onTogglePaletteShade: (shadeId: string) => void;
  onClearPalette: () => void;
  onResetCamera: () => void;
  onInquirePalette: () => void;
}

/**
 * Live mini SVG color-harmony Mandala preview driven by the 3–6 user-selected shades.
 */
const MiniHarmonyMandala: React.FC<{ shades: RangoliShade[] }> = ({ shades }) => {
  const rings = useMemo(() => {
    return shades.length > 0 ? shades : [RANGOLI_SHADES[0], RANGOLI_SHADES[2], RANGOLI_SHADES[5]];
  }, [shades]);

  const petals12 = Array.from({ length: 12 }, (_, i) => i * 30);
  const petals8 = Array.from({ length: 8 }, (_, i) => i * 45);
  const dots16 = Array.from({ length: 16 }, (_, i) => i * 22.5);

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-28 sm:w-28">
      <svg viewBox="0 0 140 140" className="h-full w-full">
        <circle
          cx="70"
          cy="70"
          r="64"
          fill="rgba(13,9,8,0.65)"
          stroke="rgba(245,241,234,0.16)"
          strokeWidth="1"
        />

        {dots16.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={`od-${deg}`}
              cx={70 + Math.cos(rad) * 56}
              cy={70 + Math.sin(rad) * 56}
              r="3"
              fill={rings[idx % rings.length].hex}
              opacity="0.92"
            />
          );
        })}

        <g>
          {petals12.map((deg, idx) => (
            <path
              key={`p12-${deg}`}
              d="M70 70 C 60 44, 62 24, 70 16 C 78 24, 80 44, 70 70 Z"
              transform={`rotate(${deg} 70 70)`}
              fill={rings[(idx + 1) % rings.length].hex}
              fillOpacity="0.86"
              stroke="#0D0908"
              strokeWidth="0.8"
            />
          ))}
        </g>

        <g>
          {petals8.map((deg, idx) => (
            <path
              key={`p8-${deg}`}
              d="M70 70 C 62 52, 63 38, 70 30 C 77 38, 78 52, 70 70 Z"
              transform={`rotate(${deg + 22.5} 70 70)`}
              fill={rings[idx % Math.min(3, rings.length)].rimHex}
              fillOpacity="0.92"
              stroke="#F5F1EA"
              strokeWidth="0.45"
            />
          ))}
        </g>

        <circle cx="70" cy="70" r="9.5" fill={rings[0].hex} stroke="#F5F1EA" strokeWidth="1.2" />
        <circle cx="70" cy="70" r="3.5" fill="#F5F1EA" />
      </svg>
    </div>
  );
};

export const ShadeStudio: React.FC<ShadeStudioProps> = ({
  activeShade,
  onSelectShade,
  paletteIds,
  onTogglePaletteShade,
  onClearPalette,
  onResetCamera,
  onInquirePalette,
}) => {
  const paletteShades = useMemo(
    () =>
      paletteIds
        .map((id) => RANGOLI_SHADES.find((s) => s.id === id))
        .filter(Boolean) as RangoliShade[],
    [paletteIds]
  );

  const isSelectedInPalette = paletteIds.includes(activeShade.id);

  return (
    <section
      id="studio"
      className="pointer-events-none relative z-10 min-h-screen w-full px-5 py-24 sm:px-9 lg:px-12"
      aria-label="Interactive 360 degree Shade Studio and Festive Palette Builder"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
        {/* Decluttered single-surface left panel with hairline dividers (zero nested dark boxes) */}
        <div className="pointer-events-auto flex w-full max-w-[520px] flex-col gap-5 rounded-2xl border border-[#F5F1EA]/[0.14] bg-[#120F0D]/80 p-6 backdrop-blur-xl sm:p-7">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="type-eyebrow">Interactive 360° Studio</p>
              <h2 className="type-h2 mt-2">Shade Atelier</h2>
            </div>
            <button
              onClick={onResetCamera}
              className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F5F1EA]/[0.14] px-3 py-1.5 text-[12px] font-medium text-[#DDD6CC] transition-colors hover:border-[#F5F1EA]/35 hover:text-[#F5F1EA]"
              title="Reset 3D camera"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>

          {/* Active shade summary */}
          <div className="flex items-start gap-4 border-t border-[#F5F1EA]/10 pt-5">
            <img
              src={activeShade.thumb}
              alt={`${activeShade.name} product photo`}
              decoding="async"
              className="h-16 w-16 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-serif text-[24px] font-normal leading-tight text-[#F5F1EA]">
                  {activeShade.name}
                </h3>
                <span className="text-[12px] font-medium text-[#B8AFA3]">
                  {activeShade.packWeight}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[#B8AFA3]">
                {activeShade.mood} · {activeShade.pigmentFinish}
              </p>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-[#DDD6CC]">
                {activeShade.description}
              </p>
            </div>
          </div>

          {/* All 12 shades clean swatch grid */}
          <div className="border-t border-[#F5F1EA]/10 pt-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="type-eyebrow">All 12 Shades</span>
              <span className="font-mono text-[12px] text-[#B8AFA3]">{activeShade.hex}</span>
            </div>

            <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
              {RANGOLI_SHADES.map((shade) => {
                const isActive = shade.id === activeShade.id;
                const inPalette = paletteIds.includes(shade.id);
                return (
                  <button
                    key={shade.id}
                    onClick={() => onSelectShade(shade.id)}
                    className={`group flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors duration-200 ${
                      isActive ? 'bg-[#F5F1EA]/[0.09]' : 'hover:bg-[#F5F1EA]/[0.04]'
                    }`}
                    title={`${shade.name} (${shade.packWeight})`}
                  >
                    <span
                      className="relative h-6 w-6 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-105"
                      style={{
                        background: `radial-gradient(circle at 32% 30%, ${shade.sparkleHex}, ${shade.hex} 60%, ${shade.deepHex})`,
                        boxShadow: isActive ? `0 0 0 2px #0D0908, 0 0 0 3px #F5F1EA` : 'none',
                      }}
                    >
                      {inPalette && (
                        <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F5F1EA] text-[#0D0908]">
                          <Check size={9} strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-[12px] font-medium leading-tight ${
                          isActive ? 'text-[#F5F1EA]' : 'text-[#DDD6CC]'
                        }`}
                      >
                        {shade.labelText}
                      </span>
                      <span className="block text-[11px] leading-tight text-[#B8AFA3]">
                        {shade.packWeight}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add / Remove action */}
          <div className="flex items-center gap-2.5 border-t border-[#F5F1EA]/10 pt-5">
            <button
              onClick={() => onTogglePaletteShade(activeShade.id)}
              disabled={!isSelectedInPalette && paletteIds.length >= 6}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-[#F5F1EA]/[0.18] px-4 py-2.5 text-[13px] font-medium text-[#F5F1EA] transition-colors duration-200 hover:border-[#F5F1EA]/40 hover:bg-[#F5F1EA]/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
              style={
                !isSelectedInPalette
                  ? { backgroundColor: `${activeShade.hex}28` }
                  : { backgroundColor: 'rgba(245, 241, 234, 0.08)' }
              }
            >
              {isSelectedInPalette ? (
                <>
                  <Check size={15} /> Added to Palette
                </>
              ) : (
                <>
                  <Plus size={15} /> Add to Palette ({paletteIds.length}/6)
                </>
              )}
            </button>
            {paletteIds.length > 0 && (
              <button
                onClick={onClearPalette}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F5F1EA]/[0.14] text-[#B8AFA3] transition-colors hover:border-[#F5F1EA]/35 hover:text-[#F5F1EA]"
                title="Clear palette"
                aria-label="Clear palette"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>

          {/* Festive Palette Builder tray */}
          <div className="flex flex-col items-center gap-4 border-t border-[#F5F1EA]/10 pt-5 sm:flex-row sm:items-center">
            <MiniHarmonyMandala shades={paletteShades} />
            <div className="flex-1 text-center sm:text-left">
              <p className="type-eyebrow">Festive Palette Preview</p>
              <p className="mt-1.5 text-[14px] leading-[1.6] text-[#DDD6CC]">
                {paletteIds.length < 3
                  ? `Choose ${3 - paletteIds.length} more shade${
                      3 - paletteIds.length === 1 ? '' : 's'
                    } to preview your 3–6 color harmony mandala.`
                  : `${paletteIds.length} shades paired for custom festive boxes and gift hampers.`}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:justify-start">
                {paletteShades.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onTogglePaletteShade(s.id)}
                    className="inline-flex items-center gap-1.5 text-[12px] text-[#DDD6CC] transition-colors hover:text-[#F5F1EA]"
                    title="Click to remove"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: s.hex }}
                    />
                    {s.labelText}
                  </button>
                ))}
              </div>

              {paletteIds.length >= 3 && (
                <button
                  onClick={onInquirePalette}
                  className="mt-3 text-[13px] font-medium text-[#F5F1EA] underline decoration-[#F5F1EA]/35 underline-offset-4 transition-colors hover:decoration-[#F5F1EA]"
                >
                  Inquire about this combo →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right viewport drag hint */}
        <div className="pointer-events-none flex min-h-[240px] flex-1 flex-col items-center justify-end lg:min-h-[540px]">
          <div className="flex items-center gap-2 rounded-full border border-[#F5F1EA]/[0.14] bg-[#0D0908]/60 px-4 py-2 text-[12px] font-medium text-[#DDD6CC] backdrop-blur-md">
            <Move3d size={15} className="text-[#F5F1EA]" />
            Drag to rotate 360°
          </div>
        </div>
      </div>
    </section>
  );
};
