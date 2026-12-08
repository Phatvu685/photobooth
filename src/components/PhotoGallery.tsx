import React from 'react';
import {
  Camera,
  Download,
  Heart,
  Layers,
  QrCode,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CapturedPhoto, PhotoCount } from '../types/studio';

interface PhotoGalleryProps {
  photos: CapturedPhoto[];
  targetCount: PhotoCount;
  isCapturing: boolean;
  onDeletePhoto: (id: string) => void;
  onRetakePhoto: (index: number) => void;
  onQuickAddShot: () => void;
  onComposeStrip: () => void;
  onDownloadLatest: () => void;
  onOpenQrShare: () => void;
}

export const PhotoGallery: React.FC<PhotoGalleryProps> = ({
  photos,
  targetCount,
  isCapturing,
  onDeletePhoto,
  onRetakePhoto,
  onQuickAddShot,
  onComposeStrip,
  onDownloadLatest,
  onOpenQrShare,
}) => {
  const totalSlots = Math.max(targetCount, photos.length);

  return (
    <section className="studio-card rounded-[26px] p-4 bg-gradient-to-r from-[#FFF8FB] via-white to-[#FFF4F9] flex flex-col xl:flex-row xl:items-center justify-between gap-4 overflow-hidden">
      {/* Subtle pastel shimmer */}
      <div className="pointer-events-none absolute -top-10 right-24 h-24 w-48 rounded-full bg-[#FCE3EE]/55 blur-2xl" />

      {/* Left: Cute Title Badge + Polaroid Slot Tray */}
      <div className="relative flex flex-wrap items-center gap-3.5 min-w-0 flex-1">
        <div className="shrink-0">
          <h2 className="font-display text-[14px] font-extrabold text-[#3D2232] flex items-center gap-1.5">
            <span>Ảnh vừa chụp</span>
            <Heart className="h-3.5 w-3.5 text-[#EC65A9] fill-[#FCD5E7]" strokeWidth={2} />
          </h2>
          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FFF0F7] border border-[#F9D8EA] px-2.5 py-0.5 text-[11px] font-bold text-[#C94280]">
            <Sparkles className="h-3 w-3 text-[#EC65A9]" />
            <span>
              {photos.length}/{targetCount} ảnh
            </span>
          </div>
        </div>

        {/* Cute Mini Polaroid Filmstrip Slots (always shows targetCount cute slots!) */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-0.5">
          {Array.from({ length: totalSlots }).map((_, index) => {
            const photo = photos[index];
            if (photo) {
              return (
                <div
                  key={photo.id}
                  className="group relative h-[72px] w-[86px] shrink-0 rounded-2xl bg-white p-1 pb-2.5 border border-[#F9D8EA] shadow-[0_8px_18px_-10px_rgba(236,101,169,0.32)] transition-transform hover:-translate-y-0.5"
                >
                  <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#FFF5FA]">
                    <img
                      src={photo.dataUrl}
                      alt={photo.label}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {/* Cute Pink Index Pill */}
                    <div className="absolute top-1 left-1 rounded-full bg-[#EC65A9]/85 backdrop-blur-xs px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                      #{index + 1}
                    </div>

                    {/* Hover Action Overlay */}
                    <div className="absolute inset-0 bg-[#3D2232]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => onRetakePhoto(index)}
                        disabled={isCapturing}
                        className="p-1.5 rounded-full bg-white/95 hover:bg-white text-[#C94280] shadow-xs cursor-pointer disabled:opacity-50"
                        title="Chụp lại ảnh này"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.1} />
                      </button>
                      <button
                        onClick={() => onDeletePhoto(photo.id)}
                        disabled={isCapturing}
                        className="p-1.5 rounded-full bg-[#FFF0F5]/95 hover:bg-[#FFE0EC] text-[#D4447D] shadow-xs cursor-pointer disabled:opacity-50"
                        title="Xóa ảnh"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2.1} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            // Cute Empty Polaroid Placeholder Slot
            return (
              <button
                key={`empty-${index}`}
                onClick={onQuickAddShot}
                disabled={isCapturing}
                title={`Chụp ảnh #${index + 1}`}
                className="group h-[72px] w-[82px] shrink-0 rounded-2xl border-2 border-dashed border-[#F7BBD7] bg-gradient-to-b from-[#FFF9FC] to-[#FFF0F7] hover:border-[#EC65A9] hover:bg-[#FFEAF4] flex flex-col items-center justify-center gap-1 transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#EC65A9] shadow-2xs group-hover:scale-110 transition-transform">
                  <Camera className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
                <span className="text-[10px] font-bold text-[#B07A96] group-hover:text-[#C94280]">
                  Ảnh #{index + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Cute Pastel Export & Share Actions */}
      <div className="relative flex flex-wrap items-center gap-2 shrink-0">
        <button
          onClick={onComposeStrip}
          disabled={photos.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2.5 text-[12.5px] font-bold text-white hover:brightness-105 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Layers className="h-3.5 w-3.5" strokeWidth={2.1} />
          <span>Ghép Photostrip</span>
        </button>

        <button
          onClick={onDownloadLatest}
          disabled={photos.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF5FA] border border-[#F7C6DF] px-3.5 py-2.5 text-[12.5px] font-bold text-[#5C384C] shadow-2xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Download className="h-3.5 w-3.5 text-[#EC65A9]" strokeWidth={2} />
          <span>Tải ảnh</span>
        </button>

        <button
          onClick={onOpenQrShare}
          disabled={photos.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F7] hover:bg-[#FFE1EF] border border-[#F49AC2]/40 px-3.5 py-2.5 text-[12.5px] font-bold text-[#C94280] shadow-2xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <QrCode className="h-3.5 w-3.5 text-[#EC65A9]" strokeWidth={2} />
          <span>Chia sẻ QR Code</span>
        </button>
      </div>
    </section>
  );
};
