import React from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Cpu,
  Heart,
  LayoutGrid,
  QrCode,
  Smartphone,
  Sparkles,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  CameraDevice,
  FrameTemplate,
  PhotostripLayout,
  StylePreset,
  StylePresetId,
} from '../types/studio';

interface RightPanelProps {
  devices: CameraDevice[];
  activeDevice: CameraDevice;
  onSelectDevice: (deviceId: string) => void;
  isLiveView: boolean;
  onToggleLiveView: () => void;
  onOpenBridgeModal: () => void;
  // Real device connection state
  useRealWebcam: boolean;
  realCameraName?: string;
  videoQualityLabel?: string;
  phoneConnected: boolean;
  phoneDeviceLabel?: string;
  phoneRoomId?: string;
  templates: FrameTemplate[];
  selectedLayout: PhotostripLayout;
  onSelectLayout: (layout: PhotostripLayout) => void;
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  onViewAllFrames: () => void;
  styles: StylePreset[];
  activeStyleId: StylePresetId;
  onSelectStyle: (styleId: StylePresetId) => void;
  bottomSlot?: React.ReactNode;
}

export interface FramePickerCardProps {
  templates: FrameTemplate[];
  selectedLayout: PhotostripLayout;
  onSelectLayout: (layout: PhotostripLayout) => void;
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  onViewAllFrames: () => void;
}

const LAYOUTS: PhotostripLayout[] = ['2-cut', '3-cut', '4-cut'];

/** Original handcrafted mini frame preview artwork (uses real PNG frame image when available) */
const MiniFramePreview: React.FC<{ tpl: FrameTemplate }> = ({ tpl }) => {
  if (tpl.frameImageUrl) {
    return (
      <div
        className="relative mx-auto w-full aspect-[3/4.2] rounded-xl overflow-hidden border shadow-2xs"
        style={{ backgroundColor: tpl.bgColor, borderColor: tpl.borderColor }}
      >
        <img
          src={tpl.frameImageUrl}
          alt={tpl.name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const isDark = tpl.decorType === 'editorial';
  return (
    <div
      className="relative mx-auto w-full aspect-[3/4.2] rounded-xl p-1.5 flex flex-col justify-between border overflow-hidden shadow-2xs"
      style={{
        backgroundColor: tpl.bgColor,
        borderColor: tpl.borderColor,
      }}
    >
      {/* Film sprocket holes for editorial style */}
      {isDark && (
        <div className="absolute left-1 top-2 bottom-2 flex flex-col justify-between pointer-events-none opacity-45">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-1.5 w-1 rounded-[1px] bg-[#FAB8D6]" />
          ))}
        </div>
      )}

      {/* Top cute accent */}
      <div className="flex items-center justify-between px-0.5 pb-0.5">
        {tpl.decorType === 'heart' ? (
          <>
            <Heart className="h-2.5 w-2.5 fill-current" style={{ color: tpl.accentColor }} />
            <span
              className="h-1 w-4 rounded-full opacity-55"
              style={{ backgroundColor: tpl.accentColor }}
            />
            <Heart className="h-2.5 w-2.5 fill-current" style={{ color: tpl.accentColor }} />
          </>
        ) : tpl.decorType === 'ribbon' ? (
          <div className="w-full flex items-center justify-center gap-0.5">
            <span className="h-1.5 w-2.5 rounded-full" style={{ backgroundColor: tpl.accentColor, opacity: 0.7 }} />
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tpl.accentColor }} />
            <span className="h-1.5 w-2.5 rounded-full" style={{ backgroundColor: tpl.accentColor, opacity: 0.7 }} />
          </div>
        ) : (
          <>
            <Sparkles className="h-2.5 w-2.5" style={{ color: tpl.accentColor }} />
            <Sparkles className="h-2 w-2 opacity-65" style={{ color: tpl.accentColor }} />
          </>
        )}
      </div>

      {/* Photo cut slots with soft portrait gradient */}
      <div className={`flex-1 flex flex-col gap-1 ${isDark ? 'pl-2' : ''}`}>
        {Array.from({ length: tpl.cuts }).map((_, idx) => (
          <div
            key={idx}
            className="relative flex-1 rounded-[5px] overflow-hidden border"
            style={{
              borderColor: isDark ? 'rgba(197,182,250,0.22)' : 'rgba(255,255,255,0.9)',
              background: isDark
                ? 'linear-gradient(135deg, rgba(197,182,250,0.22), rgba(244,154,194,0.16))'
                : 'linear-gradient(135deg, rgba(226,216,254,0.62), rgba(252,226,239,0.62))',
            }}
          >
            {/* Subtle cute silhouette hint inside slot */}
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[55%] w-[46%] rounded-t-full opacity-45"
              style={{ backgroundColor: isDark ? '#FCD7E8' : '#FFFFFF' }}
            />
          </div>
        ))}
      </div>

      {/* Bottom brand bar */}
      <div className="pt-1 flex items-center justify-center gap-1">
        <span
          className="h-[3px] w-6 rounded-full opacity-55"
          style={{ backgroundColor: tpl.accentColor }}
        />
      </div>
    </div>
  );
};

export const FramePickerCard: React.FC<FramePickerCardProps> = ({
  templates,
  selectedLayout,
  onSelectLayout,
  activeTemplateId,
  onSelectTemplate,
  onViewAllFrames,
}) => {
  const visibleTemplates = templates.filter((t) => t.layout === selectedLayout);
  const hasCustomLayout = templates.some((t) => t.layout === 'custom');
  const availableLayouts: PhotostripLayout[] = hasCustomLayout
    ? [...LAYOUTS, 'custom']
    : LAYOUTS;

  return (
    <div className="studio-card rounded-[26px] p-4 space-y-4 overflow-hidden">
      <div className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-[#FCE3EE]/50 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-[#FFE3F0]/50 blur-2xl" />

      <div className="relative space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFEAF3] to-[#FCE4F0] text-[#DB5492]">
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <h3 className="font-display text-[13.5px] font-extrabold text-[#3D2232]">
              Chọn khung ảnh
            </h3>
          </div>
          <button
            onClick={onViewAllFrames}
            className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#DB5492] hover:text-[#583CC2] cursor-pointer"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </div>

        {/* 2-cut / 3-cut / 4-cut / custom pill switcher */}
        <div
          className={`grid gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/12 ${
            availableLayouts.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {availableLayouts.map((layout) => (
            <button
              key={layout}
              onClick={() => onSelectLayout(layout)}
              className={`rounded-full py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                selectedLayout === layout
                  ? 'lavender-pill-active text-white'
                  : 'text-[#8F6A7E] hover:text-[#3D2232]'
              }`}
            >
              {layout === 'custom' ? 'Khác' : layout}
            </button>
          ))}
        </div>

        {/* Handcrafted Mini Frame Cards */}
        <div className="grid grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-0.5 pt-1">
          {visibleTemplates.map((tpl) => {
            const isSelected = tpl.id === activeTemplateId;
            return (
              <button
                key={tpl.id}
                onClick={() => onSelectTemplate(tpl.id)}
                className={`group relative rounded-2xl p-2 text-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'border-[#EC72A8] bg-gradient-to-b from-[#FFF2F7] to-[#FFF4F9] ring-2 ring-[#EC72A8]/22 shadow-sm -translate-y-0.5'
                    : 'border-[#EC72A8]/14 bg-white/95 hover:border-[#EC72A8]/35 hover:-translate-y-0.5'
                }`}
              >
                <MiniFramePreview tpl={tpl} />
                <div className="mt-1.5 text-[11px] font-bold text-[#2D2447] truncate">
                  {tpl.name}
                </div>
                <div className="text-[9.5px] font-semibold text-[#8E83AD]">{tpl.badge}</div>

                {isSelected && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full lavender-gradient text-white shadow-sm ring-2 ring-white">
                    <Check className="h-3 w-3" strokeWidth={2.6} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const RightPanel: React.FC<RightPanelProps> = ({
  isLiveView,
  onToggleLiveView,
  onOpenBridgeModal,
  useRealWebcam,
  realCameraName,
  videoQualityLabel,
  phoneConnected,
  phoneDeviceLabel,
  phoneRoomId,
  templates,
  selectedLayout,
  onSelectLayout,
  activeTemplateId,
  onSelectTemplate,
  onViewAllFrames,
  bottomSlot,
}) => {
  const isActuallyConnected = phoneConnected || useRealWebcam;
  const connectedName = phoneConnected
    ? phoneDeviceLabel || 'Camera Điện thoại'
    : realCameraName || 'Camera thiết bị';
  const connectedMethod = phoneConnected ? 'QR Web • HTTPS' : 'USB / Camera thật';
  const connectedDetail = phoneConnected
    ? `Phòng ${phoneRoomId || 'Studio'}`
    : videoQualityLabel || '1080P';

  return (
    <aside className="w-full xl:w-[348px] 2xl:w-[376px] shrink-0 space-y-3">
      {/* 1. Thiết bị kết nối (Compact) */}
      <div className="studio-card rounded-[20px] p-3 space-y-2 overflow-hidden">
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFEAF3] to-[#FCE6F1] text-[#DB5492]">
              <Camera className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <h3 className="font-display text-[12.5px] font-extrabold text-[#3D2232] truncate">
              Thiết bị kết nối
            </h3>
          </div>
          {isActuallyConnected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/25 px-2 py-0.5 text-[10px] font-bold text-[#158058] shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
              {isLiveView ? 'Đang Live' : 'Đã kết nối'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F1FA] border border-[#EC72A8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#997488] shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B7AECB]" />
              Chưa kết nối
            </span>
          )}
        </div>

        {/* Compact Real Device Strip */}
        {isActuallyConnected ? (
          <div className="relative rounded-xl bg-[#FFF7FB] border border-[#EC72A8]/16 px-2.5 py-2 flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-[#EC72A8]/15 text-[#D64E8B]">
              {phoneConnected ? (
                <Smartphone className="h-4 w-4" strokeWidth={1.9} />
              ) : (
                <Camera className="h-4 w-4" strokeWidth={1.9} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-bold text-[#3D2232] truncate leading-tight">
                {connectedName}
              </div>
              <div className="text-[10px] text-[#7A5468] flex items-center gap-1 mt-0.5 truncate">
                {phoneConnected ? (
                  <Wifi className="h-2.5 w-2.5 text-[#EC72A8] shrink-0" />
                ) : (
                  <Usb className="h-2.5 w-2.5 text-[#EC72A8] shrink-0" />
                )}
                <span className="truncate">
                  {connectedMethod} • {connectedDetail}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative rounded-xl border border-dashed border-[#EC72A8]/25 bg-[#FFF8FB]/80 px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white border border-[#EC72A8]/15 text-[#EC72A8]">
                <QrCode className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11px] font-semibold text-[#7A5468] truncate">
                Chưa kết nối camera
              </span>
            </div>
            <button
              onClick={onOpenBridgeModal}
              className="shrink-0 rounded-lg lavender-gradient px-2.5 py-1 text-[10.5px] font-bold text-white cursor-pointer"
            >
              Kết nối
            </button>
          </div>
        )}

        {/* Compact Live View Switch + Camera Bridge */}
        <div className="relative flex items-center justify-between gap-2">
          <button
            onClick={onToggleLiveView}
            className="flex items-center gap-1.5 text-[11px] font-bold text-[#613C50] cursor-pointer"
          >
            <span
              className={`relative inline-flex h-4.5 w-8 items-center rounded-full transition-colors ${
                isLiveView ? 'bg-gradient-to-r from-[#EC72A8] to-[#E990BE]' : 'bg-[#D8D1EA]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                  isLiveView ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>Live View</span>
          </button>

          <button
            onClick={onOpenBridgeModal}
            className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1F7] hover:bg-[#FFE3F0] border border-[#EC72A8]/16 px-2 py-1 text-[10.5px] font-bold text-[#CE4785] transition-colors cursor-pointer"
          >
            <Cpu className="h-3 w-3" strokeWidth={1.9} />
            <span>Camera Bridge</span>
          </button>
        </div>
      </div>

      {/* 2. Bottom Card (LiveFramePreview when swapped, or default FramePickerCard) */}
      {bottomSlot ?? (
        <FramePickerCard
          templates={templates}
          selectedLayout={selectedLayout}
          onSelectLayout={onSelectLayout}
          activeTemplateId={activeTemplateId}
          onSelectTemplate={onSelectTemplate}
          onViewAllFrames={onViewAllFrames}
        />
      )}

      {/* Cozy Cloud Lumi Bunny Accent at bottom-right */}
      <div className="hidden xl:flex items-center justify-end pr-2 pt-1 pointer-events-none select-none">
        <div className="relative flex items-center gap-2">
          <div className="rounded-2xl bg-white/88 backdrop-blur-md border border-[#EC72A8]/15 px-3 py-1.5 shadow-xs">
            <span className="font-script text-[15px] font-bold text-[#6E53D6]">
              Ready to glow ✨
            </span>
          </div>
          <img
            src="/mascot-cozy.png"
            alt="Lumi Bunny Cozy Cloud"
            className="h-[82px] w-auto object-contain animate-float-slow drop-shadow-[0_6px_14px_rgba(139,114,232,0.16)]"
          />
        </div>
      </div>
    </aside>
  );
};
