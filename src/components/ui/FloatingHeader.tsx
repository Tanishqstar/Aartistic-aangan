import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ActiveSection } from '../../types/scene';

interface FloatingHeaderProps {
  activeShadeHex: string;
  activeSection: ActiveSection;
  onNavigate: (sectionId: string) => void;
}

const NAV_LINKS = [
  { id: 'hero', label: 'Collection', section: 'hero' as ActiveSection },
  { id: 'craft', label: 'Craft', section: 'craft' as ActiveSection },
  { id: 'studio', label: 'Palette Studio', section: 'studio' as ActiveSection },
  { id: 'gallery', label: 'Gallery', section: 'gallery' as ActiveSection },
];

export const FloatingHeader: React.FC<FloatingHeaderProps> = ({
  activeShadeHex,
  activeSection,
  onNavigate,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLink = (id: string) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-5 pt-4 sm:px-9 sm:pt-5">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        {/* Quiet, unboxed brand wordmark lockup */}
        <button
          onClick={() => handleLink('hero')}
          className="group flex items-center gap-2.5 text-left transition-opacity duration-200 hover:opacity-85"
          aria-label="Artistic Aangan Home"
        >
          <img
            src="/assets/brand/lotus-mark-gold.png"
            alt="Artistic Aangan Lotus"
            className="h-6 w-6 object-contain opacity-90 transition-transform duration-500 group-hover:rotate-12"
          />
          <span className="font-serif text-[19px] font-normal tracking-[-0.01em] text-[#F5F1EA] sm:text-[21px]">
            Artistic Aangan
          </span>
        </button>

        {/* Minimal hairline navigation bar */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 rounded-full border border-[#F5F1EA]/[0.14] bg-[#0D0908]/55 px-6 py-2 backdrop-blur-md md:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.section;
            return (
              <button
                key={link.id}
                onClick={() => handleLink(link.id)}
                className={`relative py-0.5 text-[12px] font-medium tracking-[0.04em] transition-colors duration-200 ${
                  isActive ? 'text-[#F5F1EA]' : 'text-[#B8AFA3] hover:text-[#F5F1EA]'
                }`}
              >
                <span>{link.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="activeNavUnderline"
                    className="absolute -bottom-[9px] left-0 right-0 h-px bg-[#F5F1EA]/75"
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Understated hairline CTA + Mobile toggle */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleLink('studio')}
            className="inline-flex items-center gap-2 rounded-full border border-[#F5F1EA]/[0.14] bg-[#0D0908]/55 px-4 py-2 text-[12px] font-medium tracking-[0.04em] text-[#F5F1EA] backdrop-blur-md transition-colors duration-200 hover:border-[#F5F1EA]/35 hover:bg-[#F5F1EA]/[0.06]"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: activeShadeHex }}
            />
            Explore Shades
          </button>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F5F1EA]/[0.14] bg-[#0D0908]/55 text-[#F5F1EA] backdrop-blur-md md:hidden"
            aria-label="Toggle Navigation Menu"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="mx-auto mt-3 flex max-w-xs flex-col rounded-2xl border border-[#F5F1EA]/[0.14] bg-[#120F0D]/92 p-2 backdrop-blur-xl md:hidden"
          >
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                onClick={() => handleLink(link.id)}
                className="rounded-xl px-4 py-3 text-left text-[13px] font-medium text-[#DDD6CC] transition-colors hover:bg-[#F5F1EA]/[0.06] hover:text-[#F5F1EA]"
              >
                {link.label}
              </button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
