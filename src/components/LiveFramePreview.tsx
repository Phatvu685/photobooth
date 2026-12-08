import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, Download, Expand, FolderHeart, Layers, Loader2, QrCode, RotateCcw } from 'lucide-react';
import type { CapturedPhoto, FrameSlotRect, FrameTemplate, StylePreset } from '../types/studio';
import { buildLiveBeautyCssFilter, type LiveBeautyConfig } from '../utils/aiPhotoFx';

interface LiveFramePreviewProps {
  template: FrameTemplate;
  photos: CapturedPhoto[];
  activeStyle: StylePreset;
  isCapturing: boolean;
  retakingSlotIndex: number | null;
  liveStream: MediaStream | null;
  phonePreviewUrl: string | null;
  isLiveView: boolean;
  cameraZoom: number;
  liveBeauty: LiveBeautyConfig;
  isVirtualBgActive?: boolean;
  onRetakePhoto: (slotIndex: number) => void;
  onOpenStripModal: () => void;
  onDownloadLatest: () => void;
  onOpenQrShare: () => void;
  onClearPhotos: () => void;
  onSaveAndClearFrame: () => Promise<void>;
}

const SlotLiveVideo: React.FC<{
  stream: MediaStream;
  cssFilter: string;
  zoom: number;
  mirrored: boolean;
}> = ({ stream, cssFilter, zoom, mirrored }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    el.play().catch(() => {});
    return () => {
      if (el.srcObject === stream) el.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className="h-full w-full object-cover"
      style={{
        filter: cssFilter,
        transform: `${mirrored ? 'scaleX(-1) ' : ''}scale(${Math.max(1, zoom)})`,
      }}
    />
  );
};

function getDefaultSlots(cuts: number): FrameSlotRect[] {
  if (cuts === 2) {
    return [
      { x: 0.08, y: 0.07, w: 0.84, h: 0.4 },
      { x: 0.08, y: 0.51, w: 0.84, h: 0.4 },
    ];
  }
  if (cuts === 3) {
    return [
      { x: 0.08, y: 0.05, w: 0.84, h: 0.27 },
      { x: 0.08, y: 0.35, w: 0.84, h: 0.27 },
      { x: 0.08, y: 0.65, w: 0.84, h: 0.27 },
    ];
  }
  return [
    { x: 0.07, y: 0.05, w: 0.41, h: 0.41 },
    { x: 0.52, y: 0.05, w: 0.41, h: 0.41 },
    { x: 0.07, y: 0.5, w: 0.41, h: 0.41 },
    { x: 0.52, y: 0.5, w: 0.41, h: 0.41 },
  ];
}

function toPct(val: number): number {
  return val <= 1.05 ? val * 100 : val;
}

function slotClipPath(slot: FrameSlotRect): string | undefined {
  if (!slot.points || slot.points.length < 3 || slot.w <= 0 || slot.h <= 0) return undefined;
  const coords = slot.points.map((pt) => {
    const relX = ((pt.x - slot.x) / slot.w) * 100;
    const relY = ((pt.y - slot.y) / slot.h) * 100;
    return `${relX.toFixed(2)}% ${relY.toFixed(2)}%`;
  });
  return `polygon(${coords.join(', ')})`;
}

export const LiveFramePreview: React.FC<LiveFramePreviewProps> = ({
  template,
  photos,
  activeStyle,
  isCapturing,
  retakingSlotIndex,
  liveStream,
  phonePreviewUrl,
  isLiveView,
  cameraZoom,
  liveBeauty,
  isVirtualBgActive = false,
  onRetakePhoto,
  onOpenStripModal,
  onDownloadLatest,
  onOpenQrShare,
  onClearPhotos,
  onSaveAndClearFrame,
}) => {
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [savingAndClearing, setSavingAndClearing] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!downloadMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [downloadMenuOpen]);
  const [frameAspect, setFrameAspect] = useState<number>(2 / 3);

  useEffect(() => {
    if (!template.frameImageUrl) {
      setFrameAspect(template.cuts === 4 ? 2 / 3 : 1 / 2.6);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled && img.naturalWidth > 0 && img.naturalHeight > 0) {
        setFrameAspect(img.naturalWidth / img.naturalHeight);
      }
    };
    img.src = template.frameImageUrl;
    return () => {
      cancelled = true;
    };
  }, [template.frameImageUrl, template.cuts]);

  const slots =
    template.slots && template.slots.length > 0
      ? [...template.slots].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : getDefaultSlots(template.cuts);

  const filledCount = Math.min(photos.length, slots.length);
  const nextSlotIndex =
    retakingSlotIndex !== null
      ? retakingSlotIndex
      : photos.length < slots.length
      ? photos.length
      : -1;

  return (
    <div className="rounded-[24px] bg-white/95 border border-[#EC72A8]/22 p-3.5 space-y-3 shadow-2xs">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFF0F6] to-[#FFE3F0] text-[#EC65A9] shrink-0">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[12.5px] font-extrabold text-[#3D2232] truncate leading-tight">
              Khung ghép trực tiếp
            </div>
            <div className="text-[10.5px] text-[#916C80] truncate">{template.name}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {photos.length > 0 && (
            <button
              type="button"
              onClick={onClearPhotos}
              title="Xóa ảnh trong khung để chụp khung mới (ảnh cũ vẫn giữ trong Thư viện)"
              className="inline-flex items-center gap-1 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-600 transition cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Chụp mới</span>
            </button>
          )}
          <span className="rounded-full bg-[#FFF0F6] border border-[#EC72A8]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#CE4785]">
            {filledCount}/{slots.length} ảnh
          </span>
        </div>
      </div>

      {/* Live Auto-Fill Frame Canvas (Dynamically preserves exact frame aspect ratio — zero stretching) */}
      <div className="flex justify-center items-center py-0.5">
        {(() => {
          const maxW = 336;
          const maxH = 540;
          const safeAspect = Math.max(0.22, Math.min(2.5, frameAspect || 2 / 3));
          const isTall = safeAspect < maxW / maxH;
          const boxW = isTall ? Math.round(maxH * safeAspect) : maxW;
          const boxH = isTall ? maxH : Math.round(maxW / safeAspect);
          return (
            <div
              className="relative rounded-2xl overflow-hidden border shadow-[0_14px_32px_-12px_rgba(236,101,169,0.38)] transition-all duration-300"
              style={{
                width: `${boxW}px`,
                height: `${boxH}px`,
                maxWidth: '100%',
                backgroundColor: template.bgColor || '#FFFFFF',
                borderColor: template.borderColor || '#F8B9D9',
              }}
            >
          {/* Layer 1: Photo Slots positioned behind the transparent PNG frame */}
          {slots.map((slot, idx) => {
            const photo = photos[idx];
            const isNextTarget = idx === nextSlotIndex;
            const showLiveInSlot =
              isNextTarget &&
              isLiveView &&
              (Boolean(liveStream) || Boolean(phonePreviewUrl)) &&
              (!photo || retakingSlotIndex === idx);
            const clip = slotClipPath(slot);

            return (
              <div
                key={idx}
                onClick={() => {
                  if (photo && !isCapturing) onRetakePhoto(idx);
                }}
                title={
                  photo
                    ? `Ô #${idx + 1} — Bấm để chụp lại ô này`
                    : isNextTarget
                    ? `Ô #${idx + 1} — Camera đang hiển thị trực tiếp vào ô này`
                    : `Ô #${idx + 1}`
                }
                style={{
                  left: `${toPct(slot.x)}%`,
                  top: `${toPct(slot.y)}%`,
                  width: `${toPct(slot.w)}%`,
                  height: `${toPct(slot.h)}%`,
                  transform: slot.rotation ? `rotate(${slot.rotation}deg)` : undefined,
                  clipPath: clip,
                }}
                className={`group absolute overflow-hidden transition-all ${
                  photo ? 'cursor-pointer' : ''
                } ${
                  showLiveInSlot
                    ? 'bg-black ring-2 ring-inset ring-[#EC65A9]'
                    : !photo && isNextTarget
                    ? 'bg-[#FFEAF4]/90 ring-2 ring-inset ring-[#EC65A9] animate-pulse'
                    : !photo
                    ? 'bg-[#FFF5FA]/80'
                    : ''
                }`}
              >
                {showLiveInSlot ? (
                  <>
                    {liveStream ? (
                      <SlotLiveVideo
                        stream={liveStream}
                        cssFilter={
                          isVirtualBgActive
                            ? 'none'
                            : `${activeStyle.cssFilter} ${buildLiveBeautyCssFilter(liveBeauty)}`.trim()
                        }
                        zoom={isVirtualBgActive ? 1 : cameraZoom}
                        mirrored={!isVirtualBgActive}
                      />
                    ) : (
                      <img
                        src={phonePreviewUrl || ''}
                        alt={`Live #${idx + 1}`}
                        className="h-full w-full object-cover"
                        style={{
                          filter: `${activeStyle.cssFilter} ${buildLiveBeautyCssFilter(liveBeauty)}`.trim(),
                        }}
                      />
                    )}
                    {liveBeauty.enabled && !isVirtualBgActive && !liveStream && (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(circle at 50% 42%, rgba(255, 244, 250, ${(
                            liveBeauty.skinSmooth * 0.22
                          ).toFixed(3)}) 0%, transparent 62%)`,
                          mixBlendMode: 'soft-light',
                        }}
                      />
                    )}
                    <span className="pointer-events-none absolute top-1 left-1 z-20 inline-flex items-center gap-1 rounded-full bg-[#EC65A9]/90 px-1.5 py-0.5 text-[8.5px] font-extrabold text-white shadow-xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      #{idx + 1}
                    </span>
                  </>
                ) : photo ? (
                  <>
                    <img
                      src={photo.dataUrl}
                      alt={`Ô #${idx + 1}`}
                      className="h-full w-full object-cover"
                      style={{ filter: activeStyle.cssFilter }}
                    />
                    {/* Hover retake overlay */}
                    <div className="absolute inset-0 bg-[#3D2232]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-20">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[9.5px] font-extrabold text-[#C94280] shadow-xs">
                        <RotateCcw className="h-2.5 w-2.5" />
                        Chụp lại #{idx + 1}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center gap-0.5 text-center p-1">
                    <span
                      className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                        isNextTarget
                          ? 'bg-[#EC65A9] text-white shadow-xs'
                          : 'bg-white/90 text-[#A87F95] border border-[#EC72A8]/20'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    {isNextTarget && (
                      <span className="text-[8.5px] font-bold text-[#CE4785] leading-tight inline-flex items-center gap-0.5">
                        <Camera className="h-2.5 w-2.5" />
                        {isCapturing ? 'Đang chụp' : 'Sắp ghép'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Layer 2: Transparent PNG Frame Overlay on top */}
          {template.frameImageUrl && (
            <img
              src={template.frameImageUrl}
              alt={template.name}
              className="pointer-events-none absolute inset-0 h-full w-full object-fill z-10 select-none"
            />
          )}
            </div>
          );
        })()}
      </div>

      {/* Save to Collection & Clear Frame button when current frame is complete */}
      {filledCount >= slots.length && slots.length > 0 && (
        <button
          type="button"
          disabled={savingAndClearing}
          onClick={async () => {
            setSavingAndClearing(true);
            try {
              await onSaveAndClearFrame();
              setSavedBanner(true);
              window.setTimeout(() => setSavedBanner(false), 2800);
            } finally {
              setSavingAndClearing(false);
            }
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ECFDF5] to-[#F0FDF9] hover:from-[#DCFCE7] hover:to-[#CCFBF1] border border-[#10B981]/35 py-2 px-2.5 text-[11.5px] font-extrabold text-[#047857] transition cursor-pointer disabled:opacity-60 shadow-2xs"
        >
          {savingAndClearing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FolderHeart className="h-3.5 w-3.5" />
          )}
          <span>
            {savingAndClearing
              ? 'Đang lưu vào Bộ sưu tập...'
              : 'Lưu vào Bộ sưu tập & Chụp khung mới'}
          </span>
        </button>
      )}

      {savedBanner && (
        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 py-1.5 px-2.5 text-[11px] font-bold text-[#047857]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
          <span>Đã lưu vào Bộ sưu tập! Sẵn sàng chụp khung mới</span>
        </div>
      )}

      {/* Footer Quick Actions */}
      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={onOpenStripModal}
          className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FFF0F7] hover:bg-[#FFE3F0] py-1.5 px-2 text-[11px] font-bold text-[#C94280] cursor-pointer"
        >
          <Expand className="h-3 w-3" />
          <span>Xem lớn</span>
        </button>

        <div className="relative" ref={downloadMenuRef}>
          <button
            type="button"
            disabled={photos.length === 0}
            onClick={() => setDownloadMenuOpen((prev) => !prev)}
            className="w-full inline-flex items-center justify-center gap-1 rounded-xl lavender-gradient py-1.5 px-2 text-[11px] font-bold text-white disabled:opacity-45 cursor-pointer"
          >
            <Download className="h-3 w-3" />
            <span>Tải ảnh ghép</span>
            <ChevronDown className={`h-3 w-3 transition-transform ${downloadMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {downloadMenuOpen && photos.length > 0 && (
            <div className="absolute right-0 bottom-full mb-2 w-56 rounded-2xl bg-white shadow-2xl border border-[#EC72A8]/22 p-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setDownloadMenuOpen(false);
                  onDownloadLatest();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-[#FFF2F8] transition cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF0F6] text-[#D85A98] shrink-0">
                  <Download className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-[#3D2232] leading-tight">
                    1. Tải về máy
                  </p>
                  <p className="text-[10.5px] text-[#916C80] leading-tight mt-0.5">
                    Lưu file Photostrip PNG HD
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDownloadMenuOpen(false);
                  onOpenQrShare();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-[#F5F0FF] transition cursor-pointer mt-0.5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl lavender-gradient text-white shrink-0">
                  <QrCode className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-[#3D2232] leading-tight">
                    2. Quét mã QR
                  </p>
                  <p className="text-[10.5px] text-[#916C80] leading-tight mt-0.5">
                    Quét là tự động tải về ĐT
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
