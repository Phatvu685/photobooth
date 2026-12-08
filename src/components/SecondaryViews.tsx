import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Cpu,
  Download,
  Eye,
  FolderHeart,
  Heart,
  Layers,
  Lock,
  LogIn,
  Palette,
  Printer,
  QrCode,
  Sparkles,
  Trash2,
  Upload,
  Usb,
  UserPlus,
  Wifi,
} from 'lucide-react';
import type {
  CameraDevice,
  CapturedPhoto,
  FrameTemplate,
  NavItemId,
  PhotostripLayout,
  StudioSession,
  StylePreset,
  StylePresetId,
} from '../types/studio';
import { detectFrameImageMeta } from '../utils/frameDetect';
import { HomeLandingPage } from './home/HomeLandingPage';
import type { StudioUser } from './modals/AuthModal';
import type { SavedPhotostrip } from '../data/userVaultStore';
import { triggerDownload } from '../utils/photostrip';

interface SecondaryViewsProps {
  activeNav: Exclude<NavItemId, 'studio'>;
  onGoStudio: () => void;
  onNavigate?: (nav: NavItemId) => void;
  onOpenBooking?: () => void;
  devices: CameraDevice[];
  activeDevice: CameraDevice;
  onSelectDevice: (id: string) => void;
  onOpenBridgeModal: () => void;
  sessions: StudioSession[];
  onLoadSession: (name: string) => void;
  templates: FrameTemplate[];
  activeTemplateId: string;
  onApplyTemplate: (template: FrameTemplate) => void;
  onUploadCustomFrame: (template: FrameTemplate) => void;
  styles: StylePreset[];
  activeStyleId: StylePresetId;
  onApplyStyle: (styleId: StylePresetId) => void;
  photos: CapturedPhoto[];
  currentUser: StudioUser | null;
  userGallery: CapturedPhoto[];
  userCollections: SavedPhotostrip[];
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onDeleteGalleryPhoto: (id: string) => void;
  onUseGalleryPhotoInStudio: (photo: CapturedPhoto) => void;
  onDeleteCollectionStrip: (id: string) => void;
  onOpenStripModal: () => void;
  onOpenQrModal: () => void;
  onDownloadPhoto: (photo: CapturedPhoto) => void;
}

export const SecondaryViews: React.FC<SecondaryViewsProps> = ({
  activeNav,
  onGoStudio,
  onNavigate,
  onOpenBooking,
  devices,
  activeDevice,
  onSelectDevice,
  onOpenBridgeModal,
  templates,
  activeTemplateId,
  onApplyTemplate,
  onUploadCustomFrame,
  styles,
  activeStyleId,
  onApplyStyle,
  photos,
  currentUser,
  userGallery,
  userCollections,
  onOpenAuth,
  onDeleteGalleryPhoto,
  onUseGalleryPhotoInStudio,
  onDeleteCollectionStrip,
  onOpenStripModal,
  onOpenQrModal,
  onDownloadPhoto,
}) => {
  const [frameFilter, setFrameFilter] = useState<'all' | PhotostripLayout>('all');
  const [uploadLayout, setUploadLayout] = useState<PhotostripLayout>('4-cut');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFrameFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      let ratioLabel: string | undefined;
      let dims: string | undefined;
      let layout = uploadLayout;
      try {
        const meta = await detectFrameImageMeta(dataUrl);
        ratioLabel = meta.ratioLabel;
        dims = `${meta.width}×${meta.height}px`;
        layout = meta.suggestedLayout;
        setUploadLayout(layout);
      } catch {
        // fallback to manual layout
      }
      const cuts = layout === '2-cut' ? 2 : layout === '3-cut' ? 3 : 4;
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 22) || 'Khung PNG của bạn';
      const newTpl: FrameTemplate = {
        id: `custom-${Date.now()}`,
        name: cleanName,
        layout,
        cuts,
        bgColor: '#FFF7FB',
        accentColor: '#EC72A8',
        textColor: '#3B2F63',
        borderColor: '#FCD7E8',
        badge: 'PNG Riêng',
        decorType: 'sparkle',
        subtitle: cleanName,
        frameImageUrl: dataUrl,
        aspectRatioLabel: ratioLabel,
        dimensions: dims,
        isCustom: true,
      };
      onUploadCustomFrame(newTpl);
      setFrameFilter(layout);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (activeNav === 'home') {
    return (
      <HomeLandingPage
        templates={templates}
        photos={photos}
        onGoStudio={onGoStudio}
        onNavigate={(nav) => (onNavigate ? onNavigate(nav) : onGoStudio())}
        onOpenBooking={() => (onOpenBooking ? onOpenBooking() : onGoStudio())}
      />
    );
  }

  if (activeNav === 'devices') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#3D2232]">Thiết bị kết nối</h2>
            <p className="text-[13px] text-[#916C80]">
              Quản lý máy ảnh DSLR/Mirrorless, Webcam và dịch vụ Camera Bridge
            </p>
          </div>
          <button
            onClick={onOpenBridgeModal}
            className="inline-flex items-center gap-2 rounded-2xl lavender-gradient px-4 py-2.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
          >
            <Cpu className="h-4 w-4" />
            <span>Mở Camera Bridge</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {devices.map((d) => {
            const selected = d.id === activeDevice.id;
            return (
              <div
                key={d.id}
                className={`studio-card rounded-[24px] p-5 flex flex-col justify-between gap-4 border ${
                  selected ? 'border-[#EC72A8] ring-2 ring-[#EC72A8]/15' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF1F7] text-[#DB5492]">
                      <Camera className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        selected
                          ? 'bg-[#ECFDF5] text-[#158058]'
                          : 'bg-[#F4F2F8] text-[#9E798D]'
                      }`}
                    >
                      {selected ? 'Đang kích hoạt' : 'Sẵn sàng'}
                    </span>
                  </div>
                  <h3 className="font-display text-[15px] font-bold text-[#3D2232] mt-3.5">
                    {d.name}
                  </h3>
                  <div className="mt-2 space-y-1.5 text-[12px] text-[#6B6384]">
                    <div className="flex items-center gap-1.5">
                      {d.connectionType === 'Wi-Fi Direct' ? (
                        <Wifi className="h-3.5 w-3.5 text-[#EC72A8]" />
                      ) : (
                        <Usb className="h-3.5 w-3.5 text-[#EC72A8]" />
                      )}
                      <span>{d.connectionType}</span>
                    </div>
                    <div>
                      Độ phân giải: <strong>{d.resolution}</strong> ({d.fps}fps)
                    </div>
                    <div>
                      Độ trễ: <strong>{d.latencyMs}ms</strong> • Pin: <strong>{d.battery}%</strong>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    onSelectDevice(d.id);
                    onGoStudio();
                  }}
                  className={`w-full rounded-xl py-2.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#FFEAF3] text-[#C94280]'
                      : 'lavender-gradient text-white'
                  }`}
                >
                  {selected ? 'Đang dùng trong Studio' : 'Sử dụng máy ảnh này'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeNav === 'frames') {
    const filteredTemplates =
      frameFilter === 'all'
        ? templates
        : templates.filter((t) => t.layout === frameFilter);

    return (
      <div className="space-y-5">
        <div className="studio-card rounded-[24px] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF2F7] px-3 py-0.5 text-[11px] font-bold text-[#D64E8B]">
              <Sparkles className="h-3 w-3 text-[#EA86B6]" />
              Bộ sưu tập Khung Photostrip thiết kế riêng
            </span>
            <h2 className="font-display text-xl font-extrabold text-[#3D2232] mt-1.5">
              Khung ảnh Studio &amp; Photostrip
            </h2>
            <p className="text-[12.5px] text-[#916C80] mt-0.5">
              Xem thử trực tiếp với ảnh vừa chụp hoặc áp dụng ngay vào phòng chụp Studio
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/14">
              {(['all', '2-cut', '3-cut', '4-cut', 'custom'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFrameFilter(tab)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                    frameFilter === tab
                      ? 'lavender-pill-active text-white'
                      : 'text-[#8A6478] hover:text-[#3D2232]'
                  }`}
                >
                  {tab === 'all' ? `Tất cả (${templates.length})` : tab === 'custom' ? 'Khác' : tab}
                </button>
              ))}
            </div>

            {/* Custom PNG Frame Upload Control */}
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-[#EC72A8]/18 p-1 pl-2.5 shadow-2xs">
              <select
                value={uploadLayout}
                onChange={(e) => setUploadLayout(e.target.value as PhotostripLayout)}
                className="bg-transparent text-[11.5px] font-bold text-[#C94280] outline-none cursor-pointer"
                aria-label="Chọn kiểu khung tải lên"
              >
                <option value="4-cut">4-cut</option>
                <option value="3-cut">3-cut</option>
                <option value="2-cut">2-cut</option>
              </select>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleFrameFileChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full lavender-gradient px-3.5 py-1.5 text-[12px] font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Tải khung PNG</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTemplates.map((tpl) => {
            const selected = tpl.id === activeTemplateId;
            const isDark = tpl.decorType === 'editorial';
            const previewFallback = [
              '/samples/sample-1.jpg',
              '/samples/sample-2.jpg',
              '/samples/sample-3.jpg',
              '/samples/sample-4.jpg',
            ];
            return (
              <div
                key={tpl.id}
                className={`group studio-card studio-card-hover rounded-[28px] p-3 flex flex-col justify-between border transition-all ${
                  selected
                    ? 'border-[#EC65A9] ring-2 ring-[#EC65A9]/25 bg-gradient-to-b from-white to-[#FFF4F9]'
                    : 'border-white/90 hover:border-[#F7BBD7]'
                }`}
              >
                {/* Cute Pastel Showcase Stage — shows FULL frame uncropped! */}
                <div
                  onClick={() => {
                    onApplyTemplate(tpl);
                    onOpenStripModal();
                  }}
                  className="relative h-[255px] w-full rounded-[22px] bg-gradient-to-b from-[#FFF2F8] via-[#FFF9FC] to-[#FFEAF3] cute-dots-bg border border-[#FCDCEB]/70 p-3 flex items-center justify-center overflow-hidden cursor-pointer"
                >
                  {/* Floating Top-Left Layout Badge */}
                  <span className="absolute top-2.5 left-2.5 z-20 rounded-full bg-white/92 backdrop-blur-sm border border-[#F9D8EA] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C94280] shadow-2xs">
                    {tpl.layout === 'custom' ? `${tpl.cuts}-cut` : tpl.layout}
                  </span>

                  {/* Floating Top-Right Active / Style Badge */}
                  {selected ? (
                    <span className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-full lavender-pill-active px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                      <Heart className="h-2.5 w-2.5 fill-white" />
                      Đang dùng
                    </span>
                  ) : (
                    <span className="absolute top-2.5 right-2.5 z-20 rounded-full bg-white/88 backdrop-blur-sm border border-[#F9D8EA] px-2 py-0.5 text-[10px] font-bold text-[#8A6478]">
                      {tpl.badge}
                    </span>
                  )}

                  {/* Full Uncropped Mini Photostrip Preview */}
                  {tpl.frameImageUrl ? (
                    <div
                      className="relative h-full max-w-full flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.04]"
                    >
                      <div
                        className="relative h-full rounded-[14px] overflow-hidden shadow-[0_12px_26px_-10px_rgba(88,49,107,0.32)] border-2 border-white"
                        style={{ backgroundColor: tpl.bgColor }}
                      >
                        {/* Live captured photos (or cute studio portrait preview behind transparent slots) */}
                        {(tpl.slots || []).map((slot, idx) => {
                          const src = photos[idx]?.dataUrl || previewFallback[idx % previewFallback.length];
                          return (
                            <img
                              key={idx}
                              src={src}
                              alt=""
                              style={{
                                left: `${slot.x * 100}%`,
                                top: `${slot.y * 100}%`,
                                width: `${slot.w * 100}%`,
                                height: `${slot.h * 100}%`,
                              }}
                              className="absolute object-cover"
                            />
                          );
                        })}
                        {/* Transparent PNG Frame Overlay on top */}
                        <img
                          src={tpl.frameImageUrl}
                          alt={tpl.name}
                          className="relative z-10 h-full w-auto max-w-full object-contain block"
                        />
                      </div>
                    </div>
                  ) : (
                    <div
                      className="relative h-full aspect-[3/5.1] rounded-[14px] p-2 flex flex-col justify-between border-2 border-white shadow-[0_12px_26px_-10px_rgba(88,49,107,0.28)] overflow-hidden transition-transform duration-300 group-hover:scale-[1.04]"
                      style={{ backgroundColor: tpl.bgColor }}
                    >
                      {isDark && (
                        <div className="absolute left-1 top-2 bottom-2 flex flex-col justify-between opacity-45">
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <span key={i} className="h-1.5 w-1 rounded-[1px] bg-[#FAB8D6]" />
                          ))}
                        </div>
                      )}
                      <div className="flex items-center justify-center pb-1">
                        {tpl.decorType === 'heart' || tpl.decorType === 'ribbon' ? (
                          <Heart className="h-3 w-3 fill-current" style={{ color: tpl.accentColor }} />
                        ) : (
                          <Sparkles className="h-3 w-3" style={{ color: tpl.accentColor }} />
                        )}
                      </div>
                      <div className={`flex-1 flex flex-col gap-1.5 ${isDark ? 'pl-2' : ''}`}>
                        {Array.from({ length: tpl.cuts }).map((_, idx) => {
                          const src = photos[idx]?.dataUrl || previewFallback[idx % previewFallback.length];
                          return (
                            <div
                              key={idx}
                              className="flex-1 rounded-[6px] overflow-hidden border border-white/80 bg-[#FFF0F7]"
                            >
                              <img src={src} alt="" className="h-full w-full object-cover" />
                            </div>
                          );
                        })}
                      </div>
                      <div
                        className="pt-1.5 text-center text-[7.5px] font-bold truncate"
                        style={{ color: tpl.textColor }}
                      >
                        {tpl.subtitle}
                      </div>
                    </div>
                  )}

                  {/* Soft Hover Quick-Preview Pill */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md border border-[#F9D8EA] px-3 py-1 text-[11px] font-bold text-[#C94280] shadow-md">
                      <Eye className="h-3 w-3" />
                      Xem thử bản in
                    </span>
                  </div>
                </div>

                {/* Bottom Cute Info & Compact Pill Actions */}
                <div className="pt-3 px-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[14.5px] font-extrabold text-[#3D2232] truncate">
                      {tpl.name}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-[#EC72A8]/25"
                        style={{ backgroundColor: tpl.bgColor }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white shadow-2xs"
                        style={{ backgroundColor: tpl.accentColor }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        onApplyTemplate(tpl);
                        onOpenStripModal();
                      }}
                      title="Xem thử bản in"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF2F8] hover:bg-[#FFE3F0] border border-[#F9D8EA] text-[#C94280] transition-colors cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        onApplyTemplate(tpl);
                        onGoStudio();
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-full text-[12px] font-extrabold transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#FFEAF3] text-[#C94280] border border-[#F7BBD7]'
                          : 'lavender-gradient text-white shadow-sm shadow-[#EC65A9]/25 hover:brightness-105'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Đang chọn</span>
                        </>
                      ) : (
                        <>
                          <Heart className="h-3.5 w-3.5 fill-white/80" />
                          <span>Chọn khung</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeNav === 'filters') {
    const previewPhoto = photos[0];
    return (
      <div className="space-y-5">
        <div className="studio-card rounded-[24px] p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F6] px-3 py-0.5 text-[11px] font-bold text-[#C8538E]">
              <Palette className="h-3 w-3" />
              Color Grading &amp; Studio LUTs
            </span>
            <h2 className="font-display text-xl font-extrabold text-[#3D2232] mt-1.5">
              Bộ lọc &amp; Phong cách màu Studio
            </h2>
            <p className="text-[12.5px] text-[#916C80] mt-0.5">
              Xem trước trực tiếp hiệu ứng màu sắc lên ảnh thật của phiên chụp và áp dụng ngay cho Live View
            </p>
          </div>
          <button
            onClick={onGoStudio}
            className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12.5px] font-bold text-white cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            <span>Quay lại Studio</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {styles.map((style) => {
            const selected = style.id === activeStyleId;
            return (
              <div
                key={style.id}
                className={`studio-card studio-card-hover rounded-[26px] overflow-hidden border flex flex-col ${
                  selected ? 'border-[#EC72A8] ring-2 ring-[#EC72A8]/20' : ''
                }`}
              >
                {/* Live Photo Filter Preview Banner */}
                <div className="relative h-44 w-full overflow-hidden bg-[#FFF2F7]">
                  {previewPhoto ? (
                    <img
                      src={previewPhoto.dataUrl}
                      alt={style.name}
                      style={{ filter: style.cssFilter }}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src="/studio-bunny-stage.jpg"
                      alt={style.name}
                      style={{ filter: style.cssFilter }}
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ background: style.overlayGradient }}
                  />
                  <span
                    className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold shadow-xs ${style.badgeBg}`}
                  >
                    {style.tag}
                  </span>
                  {selected && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full lavender-gradient px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                      <Check className="h-3.5 w-3.5" />
                      Đang dùng
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-[16.5px] font-extrabold text-[#3D2232]">
                        {style.name}
                      </h3>
                      <p className="text-[12.5px] text-[#6B6384] mt-1">{style.description}</p>
                    </div>
                    <div className="flex -space-x-1.5 shrink-0 pt-1">
                      {style.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-7 w-7 rounded-full border-2 border-white shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onApplyStyle(style.id);
                      onGoStudio();
                    }}
                    className={`w-full rounded-2xl py-2.5 text-[12.5px] font-bold cursor-pointer ${
                      selected
                        ? 'bg-[#FFEAF3] text-[#C94280]'
                        : 'lavender-gradient text-white shadow-sm'
                    }`}
                  >
                    {selected ? 'Đang áp dụng trong Studio' : 'Áp dụng phong cách này'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeNav === 'gallery') {
    if (!currentUser) {
      return (
        <div className="studio-card rounded-[28px] p-10 max-w-lg mx-auto text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0F7] text-[#D85A98]">
            <Lock className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#3D2232]">
              Thư viện ảnh gốc cá nhân
            </h2>
            <p className="text-[13px] text-[#916C80] mt-1.5 leading-relaxed">
              Mỗi tài khoản có Thư viện lưu riêng toàn bộ <strong>ảnh gốc chưa ghép</strong> đã chụp.
              Hãy đăng nhập hoặc đăng ký tài khoản riêng để xem ảnh của bạn!
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>Đăng nhập</span>
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF0F7] hover:bg-[#FFE3F0] border border-[#EC72A8]/25 px-5 py-2.5 text-[12.5px] font-bold text-[#C94280] cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Đăng ký mới</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-xl font-bold text-[#3D2232]">
                Thư viện ảnh gốc (Chưa ghép)
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F7] border border-[#EC72A8]/22 px-3 py-0.5 text-[11px] font-bold text-[#C94280]">
                {currentUser.name} • {currentUser.email}
              </span>
            </div>
            <p className="text-[13px] text-[#916C80] mt-0.5">
              Lưu riêng <strong>{userGallery.length} ảnh gốc chưa ghép</strong> của tài khoản này. Bạn có thể tải về hoặc đưa vào khung ghép bất cứ lúc nào.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onGoStudio}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-4 py-2 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>Chụp thêm ảnh</span>
            </button>
            {photos.length > 0 && (
              <button
                onClick={onOpenStripModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF0F6] border border-[#F48BB8]/30 px-4 py-2 text-[12.5px] font-semibold text-[#B94680] cursor-pointer"
              >
                <Layers className="h-4 w-4" />
                <span>Ghép Photostrip</span>
              </button>
            )}
          </div>
        </div>

        {userGallery.length === 0 ? (
          <div className="studio-card rounded-[24px] p-10 text-center space-y-3">
            <p className="text-[14px] font-bold text-[#3D2232]">Chưa có ảnh gốc nào trong Thư viện</p>
            <p className="text-[12.5px] text-[#916C80]">
              Vào Studio chụp hình — toàn bộ ảnh gốc chưa ghép sẽ tự động lưu riêng vào đây cho tài khoản <strong>{currentUser.name}</strong>!
            </p>
            <button
              onClick={onGoStudio}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>Bắt đầu chụp ngay</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {userGallery.map((p, i) => (
              <div key={p.id} className="studio-card rounded-[22px] overflow-hidden flex flex-col">
                <div className="relative aspect-[4/3] bg-[#F5F2FC]">
                  <img src={p.dataUrl} alt={p.label} className="h-full w-full object-cover" />
                  <span className="absolute top-2 left-2 rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-bold text-white">
                    Ảnh gốc #{userGallery.length - i}
                  </span>
                </div>
                <div className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-[#3D2232] truncate">{p.label}</div>
                      <div className="text-[11px] text-[#9E798D]">
                        {p.timestamp} • {p.aspectRatio}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onDownloadPhoto(p)}
                        className="p-1.5 rounded-xl bg-[#FFF2F7] hover:bg-[#FFE3F0] text-[#CE4785] cursor-pointer"
                        title="Tải ảnh gốc"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteGalleryPhoto(p.id)}
                        className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-500 cursor-pointer"
                        title="Xóa ảnh"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => onUseGalleryPhotoInStudio(p)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFF2F8] hover:bg-[#FFE4F1] border border-[#EC72A8]/20 py-1.5 text-[11.5px] font-bold text-[#C94280] cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Đưa vào khung ghép</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeNav === 'collections') {
    if (!currentUser) {
      return (
        <div className="studio-card rounded-[28px] p-10 max-w-lg mx-auto text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0F7] text-[#D85A98]">
            <FolderHeart className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#3D2232]">
              Bộ sưu tập Photostrip cá nhân
            </h2>
            <p className="text-[13px] text-[#916C80] mt-1.5 leading-relaxed">
              Toàn bộ <strong>ảnh đã ghép khung Photostrip</strong> của bạn được lưu riêng theo tài khoản.
              Đăng nhập hoặc đăng ký để xem Bộ sưu tập của riêng bạn!
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>Đăng nhập</span>
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF0F7] hover:bg-[#FFE3F0] border border-[#EC72A8]/25 px-5 py-2.5 text-[12.5px] font-bold text-[#C94280] cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Đăng ký mới</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-xl font-bold text-[#3D2232]">
                Bộ sưu tập ảnh đã ghép khung
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F7] border border-[#EC72A8]/22 px-3 py-0.5 text-[11px] font-bold text-[#C94280]">
                {currentUser.name} • {currentUser.email}
              </span>
            </div>
            <p className="text-[13px] text-[#916C80] mt-0.5">
              Hiện có <strong>{userCollections.length} ảnh Photostrip đã ghép</strong> lưu riêng trong tài khoản của bạn.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onGoStudio}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-4 py-2 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>Chụp &amp; Ghép khung mới</span>
            </button>
            {photos.length > 0 && (
              <button
                onClick={onOpenQrModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF0F6] border border-[#F48BB8]/30 px-4 py-2 text-[12.5px] font-semibold text-[#B94680] cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                <span>QR Album hiện tại</span>
              </button>
            )}
          </div>
        </div>

        {userCollections.length === 0 ? (
          <div className="studio-card rounded-[24px] p-10 text-center space-y-3">
            <p className="text-[14px] font-bold text-[#3D2232]">
              Bộ sưu tập của {currentUser.name} chưa có ảnh ghép nào
            </p>
            <p className="text-[12.5px] text-[#916C80]">
              Sau khi chụp ở Studio, bấm <strong>Tải ảnh ghép</strong>, <strong>Lưu BST</strong> hoặc <strong>Quét mã QR</strong> — ảnh Photostrip đã ghép khung sẽ tự động lưu tại đây!
            </p>
            <button
              onClick={onGoStudio}
              className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>Vào Studio chụp ngay</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {userCollections.map((strip) => (
              <div key={strip.id} className="studio-card rounded-[24px] overflow-hidden flex flex-col">
                <div className="relative bg-gradient-to-br from-[#FFF4F9] to-[#F7F1FF] p-3 flex items-center justify-center h-[320px]">
                  <img
                    src={strip.dataUrl}
                    alt={strip.templateName}
                    className="max-h-full max-w-full w-auto object-contain rounded-xl shadow-md"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-full lavender-gradient px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    {strip.layout}
                  </span>
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div>
                    <div className="text-[13px] font-bold text-[#3D2232] truncate">
                      {strip.templateName}
                    </div>
                    <div className="text-[11px] text-[#9E798D] truncate">
                      {strip.createdAt} • {strip.photoCount} ảnh
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        triggerDownload(strip.dataUrl, `LumiBooth-${strip.templateName}-${strip.id}.png`)
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl lavender-gradient py-1.5 text-[11.5px] font-bold text-white shadow-xs cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải ảnh ghép</span>
                    </button>
                    <button
                      onClick={() => onDeleteCollectionStrip(strip.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-500 cursor-pointer"
                      title="Xóa khỏi Bộ sưu tập"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Settings
  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h2 className="font-display text-xl font-bold text-[#3D2232]">Cài đặt Studio</h2>
        <p className="text-[13px] text-[#916C80]">
          Cấu hình máy in nhiệt Photostrip, lưu trữ đám mây và chia sẻ QR tự động
        </p>
      </div>
      <div className="studio-card rounded-[24px] p-6 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-[#EC72A8]/10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1F7] text-[#DB5492]">
              <Printer className="h-5 w-5" />
            </span>
            <div>
              <div className="text-[13.5px] font-bold text-[#3D2232]">Máy in DNP DS-RX1HS</div>
              <div className="text-[12px] text-[#916C80]">Tự động cắt 2 dải 2x6 inch sau khi ghép</div>
            </div>
          </div>
          <span className="rounded-full bg-[#ECFDF5] px-3 py-1 text-[11.5px] font-semibold text-[#158058]">
            Đã kết nối
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/10 p-4">
            <div className="text-[12.5px] font-bold text-[#3D2232]">Tự động tạo mã QR Album</div>
            <p className="text-[11.5px] text-[#916C80] mt-1">
              Tự động tải Photostrip lên Cloud ngay sau khi hoàn tất lượt chụp.
            </p>
          </div>
          <div className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/10 p-4">
            <div className="text-[12.5px] font-bold text-[#3D2232]">Âm thanh đếm ngược Studio</div>
            <p className="text-[11.5px] text-[#916C80] mt-1">
              Phát tiếng bíp nhẹ và âm màn trập chuyên nghiệp khi chụp.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
