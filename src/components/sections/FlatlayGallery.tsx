import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ZoomIn, Box } from 'lucide-react';
import { GALLERY_PHOTOS, GalleryPhoto, getShadeById } from '../../data/shades';

type FilterTab = 'featured' | '250g' | '150g' | '500+100g';

interface FlatlayGalleryProps {
  activeShadeHex: string;
  onInspectIn3D: (shadeId: string) => void;
}

const TiltGalleryCard: React.FC<{
  photo: GalleryPhoto;
  index: number;
  onOpen: (photo: GalleryPhoto) => void;
}> = ({ photo, index, onOpen }) => {
  const shade = getShadeById(photo.shadeId);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.transform = `perspective(900px) rotateY(${px * 8}deg) rotateX(${-py * 8}deg) translateY(-3px)`;
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg) translateY(0px)';
  };

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.035, 0.24) }}
      onClick={() => onOpen(photo)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#F5F1EA]/[0.14] bg-[#120F0D] text-left transition-transform duration-200 will-change-transform hover:border-[#F5F1EA]/35"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#191412]">
        <img
          src={photo.thumb}
          alt={`${photo.title} ${photo.weight} real flatlay`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0908]/90 via-transparent to-black/15" />

        <span className="absolute left-3 top-3 rounded-full border border-[#F5F1EA]/20 bg-[#0D0908]/72 px-2.5 py-0.5 text-[11px] font-medium text-[#F5F1EA] backdrop-blur-md">
          {photo.weight}
        </span>

        <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#F5F1EA]/20 bg-[#0D0908]/60 text-[#F5F1EA] opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
          <ZoomIn size={14} />
        </span>

        <div className="absolute inset-x-0 bottom-0 p-4">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/30"
              style={{ backgroundColor: shade.hex }}
            />
            <span className="font-serif text-[20px] font-normal leading-tight text-[#F5F1EA]">
              {photo.title}
            </span>
          </div>
          {photo.printedLabel.toLowerCase() !== shade.labelText.toLowerCase() && (
            <p className="mt-1 text-[11px] tracking-[0.04em] text-[#B8AFA3]">
              Batch label: “{photo.printedLabel}”
            </p>
          )}
        </div>
      </div>
    </motion.button>
  );
};

export const FlatlayGallery: React.FC<FlatlayGalleryProps> = ({
  activeShadeHex,
  onInspectIn3D,
}) => {
  const [filter, setFilter] = useState<FilterTab>('featured');
  const [selected, setSelected] = useState<GalleryPhoto | null>(null);

  const visiblePhotos = useMemo(() => {
    if (filter === 'featured') return GALLERY_PHOTOS.filter((p) => p.featured);
    return GALLERY_PHOTOS.filter((p) => p.weight === filter);
  }, [filter]);

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'featured', label: 'All 12 Shades' },
    { id: '250g', label: '250g (9)' },
    { id: '150g', label: '150g (9)' },
    { id: '500+100g', label: 'Value Pack' },
  ];

  const selectedShade = selected ? getShadeById(selected.shadeId) : null;

  return (
    <section
      id="gallery"
      className="relative z-10 w-full bg-gradient-to-b from-transparent via-[#0D0908]/92 to-[#0D0908] px-5 py-28 sm:px-9 lg:px-12"
      aria-label="Real-World Festive Flatlay Gallery"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="type-eyebrow">Studio Photography</p>
            <h2 className="type-h2 mt-3">
              From our studio table
              <span className="block">to your doorstep.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full border px-4 py-2 text-[12px] font-medium transition-colors duration-200 ${
                    active
                      ? 'border-[#F5F1EA]/40 text-[#F5F1EA]'
                      : 'border-[#F5F1EA]/[0.14] text-[#B8AFA3] hover:border-[#F5F1EA]/30 hover:text-[#F5F1EA]'
                  }`}
                  style={active ? { backgroundColor: `${activeShadeHex}26` } : undefined}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {visiblePhotos.map((photo, idx) => (
            <div key={photo.id} className={idx % 2 === 1 ? 'sm:translate-y-4' : ''}>
              <TiltGalleryCard photo={photo} index={idx} onOpen={setSelected} />
            </div>
          ))}
        </div>

        <AnimatePresence>
          {selected && selectedShade && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/86 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative grid w-full max-w-4xl overflow-hidden rounded-2xl border border-[#F5F1EA]/[0.14] bg-[#120F0D] md:grid-cols-[1.15fr_0.85fr]"
              >
                <button
                  onClick={() => setSelected(null)}
                  className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#F5F1EA]/20 bg-[#0D0908]/70 text-[#F5F1EA] backdrop-blur-md hover:bg-[#0D0908]"
                  aria-label="Close lightbox"
                >
                  <X size={16} />
                </button>

                <div className="relative max-h-[72vh] overflow-hidden bg-[#0D0908]">
                  <img
                    src={selected.file}
                    alt={selected.title}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-col justify-between p-6 sm:p-8">
                  <div>
                    <p className="type-eyebrow">Artistic Aangan Original Photo</p>
                    <h3 className="mt-3 font-serif text-[34px] font-normal leading-tight text-[#F5F1EA]">
                      {selected.title}
                    </h3>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-[#DDD6CC]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: selectedShade.hex }}
                        />
                        {selectedShade.hex}
                      </span>
                      <span className="text-[#B8AFA3]">·</span>
                      <span>{selected.weight}</span>
                    </div>
                    <p className="type-body mt-5">{selected.caption}</p>
                    <p className="mt-3 text-[14.5px] leading-[1.6] text-[#B8AFA3]">
                      {selectedShade.pairingTip}
                    </p>
                    {selected.printedLabel.toLowerCase() !== selectedShade.labelText.toLowerCase() && (
                      <p className="mt-5 border-t border-[#F5F1EA]/10 pt-4 text-[13px] leading-relaxed text-[#B8AFA3]">
                        Printed batch label on this pouch reads “{selected.printedLabel}”. True powder pigment is shown in this photograph and in the 3D Studio.
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      const targetId = selected.shadeId;
                      setSelected(null);
                      onInspectIn3D(targetId);
                    }}
                    className="mt-8 flex items-center justify-center gap-2 rounded-full border border-[#F5F1EA]/25 bg-[#F5F1EA]/[0.06] px-5 py-3 text-[13px] font-medium text-[#F5F1EA] transition-colors duration-200 hover:border-[#F5F1EA]/45 hover:bg-[#F5F1EA]/[0.12]"
                  >
                    <Box size={15} />
                    Inspect in 3D Studio
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};
