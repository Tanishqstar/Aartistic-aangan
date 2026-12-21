import React from 'react';
import { MessageCircle, Instagram, Mail, ArrowUpRight } from 'lucide-react';
import { RANGOLI_SHADES, RangoliShade } from '../../data/shades';

interface FooterStoryProps {
  activeShade: RangoliShade;
  paletteIds: string[];
  onSelectShadeAndTop: (id: string) => void;
}

export const FooterStory: React.FC<FooterStoryProps> = ({
  activeShade,
  paletteIds,
  onSelectShadeAndTop,
}) => {
  const paletteNames = paletteIds
    .map((id) => RANGOLI_SHADES.find((s) => s.id === id)?.name)
    .filter(Boolean);

  const waText = encodeURIComponent(
    paletteNames.length > 0
      ? `Namaste Artistic Aangan! I would love to inquire about your 250g Rangoli Pouches combo: ${paletteNames.join(', ')}.`
      : `Namaste Artistic Aangan! I would love to order your 250g crystalline Rangoli Pouches (starting with ${activeShade.name}).`
  );

  return (
    <footer
      id="story"
      className="relative z-10 overflow-hidden bg-gradient-to-b from-[#0D0908] via-[#100C0A] to-[#0A0706] px-5 pb-12 pt-28 sm:px-9 lg:px-12"
      aria-label="Brand Story and Footer"
    >
      <div className="mx-auto mb-20 flex max-w-4xl items-center justify-center gap-4">
        <span className="h-px flex-1 bg-[#F5F1EA]/[0.12]" />
        <img
          src="/assets/brand/lotus-mark-gold.png"
          alt=""
          className="h-7 w-7 object-contain opacity-80"
        />
        <span className="h-px flex-1 bg-[#F5F1EA]/[0.12]" />
      </div>

      <div className="mx-auto max-w-3xl text-center">
        <p className="type-eyebrow">Handmade Festive Artistry</p>
        <h2 className="type-h2 mt-4">
          Every courtyard deserves
          <span className="block">a luminous welcome.</span>
        </h2>
        <p className="type-body mx-auto mt-6">
          Born from the warmth of Diwali mornings and family traditions, Artistic Aangan packs
          finely sifted crystalline rangoli shades into airtight 250g stand-up pouches—clean to
          pour, effortless to store, and radiant beneath diya light.
        </p>

        {/* Simplified hairline CTA buttons */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`https://wa.me/?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#F5F1EA]/25 bg-[#F5F1EA]/[0.07] px-6 py-3 text-[13px] font-medium text-[#F5F1EA] transition-colors duration-200 hover:border-[#F5F1EA]/45 hover:bg-[#F5F1EA]/[0.12]"
          >
            <MessageCircle size={15} />
            WhatsApp Inquiry
            <ArrowUpRight size={14} className="opacity-70" />
          </a>

          <a
            href="#studio"
            className="inline-flex items-center gap-2 rounded-full border border-[#F5F1EA]/[0.14] px-6 py-3 text-[13px] font-medium text-[#DDD6CC] transition-colors duration-200 hover:border-[#F5F1EA]/35 hover:text-[#F5F1EA]"
          >
            <Instagram size={15} />
            @artisticaangan
          </a>

          <a
            href={`mailto:hello@artisticaangan.com?subject=${encodeURIComponent(
              'Rangoli Pouch Order Inquiry'
            )}&body=${waText}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#F5F1EA]/[0.14] px-6 py-3 text-[13px] font-medium text-[#DDD6CC] transition-colors duration-200 hover:border-[#F5F1EA]/35 hover:text-[#F5F1EA]"
          >
            <Mail size={15} />
            Bulk &amp; Festive Hampers
          </a>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-center gap-2.5">
          {RANGOLI_SHADES.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelectShadeAndTop(s.id)}
              title={`Preview ${s.name} at top`}
              aria-label={`Preview ${s.name} at top`}
              className="h-3 w-3 rounded-full transition-transform duration-200 hover:scale-125"
              style={{
                backgroundColor: s.hex,
                boxShadow:
                  s.id === activeShade.id ? '0 0 0 2px #0D0908, 0 0 0 3px #F5F1EA' : 'none',
              }}
            />
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-4 border-t border-[#F5F1EA]/10 pt-8 sm:flex-row sm:justify-between">
          <img
            src="/assets/brand/logo-full-cream.png"
            alt="Artistic Aangan"
            className="h-9 w-auto object-contain opacity-90"
          />
          <p className="text-[12px] text-[#B8AFA3]">
            © {new Date().getFullYear()} Artistic Aangan · 250g Crystalline Rangoli Collection
          </p>
        </div>
      </div>
    </footer>
  );
};
