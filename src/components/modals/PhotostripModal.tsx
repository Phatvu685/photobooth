import React, { useEffect, useState } from 'react';
import { Download, Printer, QrCode, Sparkles, X } from 'lucide-react';
import type {
  CapturedPhoto,
  FrameTemplate,
  PhotostripLayout,
  StylePreset,
} from '../../types/studio';
import { renderPhotostripDataUrl, triggerDownload } from '../../utils/photostrip';

interface PhotostripModalProps {
  open: boolean;
  onClose: () => void;
  photos: CapturedPhoto[];
  templates: FrameTemplate[];
  activeTemplate: FrameTemplate;
  onSelectTemplate: (id: string) => void;
  selectedLayout: PhotostripLayout;
  onSelectLayout: (layout: PhotostripLayout) => void;
  activeStyle: StylePreset;
  onOpenQrShare: () => void;
  onSaveStripToCollection?: (stripUrl: string, caption: string) => void;
}

export const PhotostripModal: React.FC<PhotostripModalProps> = ({
  open,
  onClose,
  photos,
  templates,
  activeTemplate,
  onSelectTemplate,
  selectedLayout,
  onSelectLayout,
  activeStyle,
  onOpenQrShare,
  onSaveStripToCollection,
}) => {
  const [stripDataUrl, setStripDataUrl] = useState<string>('');
  const [caption, setCaption] = useState<string>(activeTemplate.subtitle);
  const [rendering, setRendering] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setCaption(activeTemplate.subtitle);
  }, [activeTemplate.id, activeTemplate.subtitle]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRendering(true);
    renderPhotostripDataUrl({
      photos,
      template: activeTemplate,
      style: activeStyle,
      customCaption: caption,
    }).then((url) => {
      if (!cancelled) {
        setStripDataUrl(url);
        setRendering(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, photos, activeTemplate, activeStyle, caption]);

  if (!open) return null;

  const layoutTemplates = templates.filter((t) => t.layout === selectedLayout);

  const handleDownload = () => {
    if (!stripDataUrl) return;
    onSaveStripToCollection?.(stripDataUrl, caption);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    triggerDownload(
      stripDataUrl,
      `LumiBooth-${activeTemplate.layout}-${Date.now()}.png`
    );
  };

  const handleSaveCollectionOnly = () => {
    if (!stripDataUrl) return;
    onSaveStripToCollection?.(stripDataUrl, caption);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/40 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-[28px] bg-white shadow-2xl border border-[#EC72A8]/18 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EC72A8]/10 bg-gradient-to-r from-[#FFF8FB] to-[#FFF7FB]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl lavender-gradient text-white">
              <Sparkles className="h-4 w-4" strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-display text-[15.5px] font-bold text-[#3D2232]">
                Xem trước &amp; Ghép Photostrip
              </h2>
              <p className="text-[12px] text-[#916C80]">
                Phong cách {activeStyle.name} • Độ phân giải in ấn 300 DPI
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#8F6A7E] hover:bg-[#FFEBF4] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_340px] gap-5 p-5">
          {/* Left: Live Rendered Photostrip Preview */}
          <div className="flex items-center justify-center rounded-3xl bg-gradient-to-br from-[#FFF4F9] via-[#FDF9FC] to-[#FFF2F7] border border-[#EC72A8]/12 p-4 min-h-[320px] md:min-h-0 overflow-hidden">
            {rendering && !stripDataUrl ? (
              <div className="text-[13px] font-medium text-[#916C80]">Đang ghép Photostrip...</div>
            ) : (
              <img
                src={stripDataUrl}
                alt="Photostrip preview"
                className="max-h-[68vh] md:max-h-full max-w-full w-auto h-auto object-contain rounded-2xl shadow-xl shadow-[#C94280]/15 border border-white"
              />
            )}
          </div>

          {/* Right: Customization & Actions */}
          <div className="flex flex-col min-h-0 gap-3.5">
            <div className="shrink-0">
              <label className="block text-[12px] font-bold text-[#3D3459] mb-2">
                Bố cục Photostrip
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['2-cut', '3-cut', '4-cut', 'custom'] as PhotostripLayout[]).map((layout) => (
                  <button
                    key={layout}
                    onClick={() => onSelectLayout(layout)}
                    className={`rounded-xl py-2 text-[11.5px] font-bold border transition-all cursor-pointer ${
                      selectedLayout === layout
                        ? 'lavender-gradient text-white border-transparent shadow-xs'
                        : 'bg-[#FFF8FB] text-[#665E7D] border-[#EC72A8]/14 hover:bg-[#F2ECFF]'
                    }`}
                  >
                    {layout === 'custom' ? 'Khác' : layout}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between mb-1.5 shrink-0">
                <label className="block text-[12px] font-bold text-[#3D3459]">
                  Mẫu khung ảnh
                </label>
                <span className="text-[11px] font-semibold text-[#A06B86]">
                  {layoutTemplates.length} mẫu
                </span>
              </div>
              <div className="flex-1 min-h-[160px] max-h-[260px] md:max-h-none overflow-y-auto space-y-1.5 pr-1">
                {layoutTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 border text-left transition-all cursor-pointer ${
                      tpl.id === activeTemplate.id
                        ? 'border-[#EC72A8] bg-[#FFF4F9] shadow-xs'
                        : 'border-[#EC72A8]/12 bg-white hover:bg-[#FFF8FB]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-5 w-5 rounded-lg border shrink-0"
                        style={{
                          backgroundColor: tpl.bgColor,
                          borderColor: tpl.accentColor,
                        }}
                      />
                      <span className="text-[12px] font-semibold text-[#3D2232] truncate">
                        {tpl.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-[#EC72A8] shrink-0">
                      {tpl.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="shrink-0">
              <label className="block text-[12px] font-bold text-[#3D3459] mb-1.5">
                Chú thích dưới khung ảnh
              </label>
              <input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={34}
                placeholder="Nhập chữ ký hoặc tên sự kiện..."
                className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/18 px-3.5 py-2 text-[12.5px] font-medium text-[#3D2232] outline-none focus:border-[#EC72A8]"
              />
            </div>

            <div className="shrink-0 space-y-2 pt-3 border-t border-[#EC72A8]/10">
              <button
                onClick={handleDownload}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl lavender-gradient py-2.5 text-[13px] font-bold text-white shadow-md shadow-[#EC72A8]/25 hover:opacity-95 cursor-pointer"
              >
                <Download className="h-4 w-4" strokeWidth={2} />
                <span>Tải &amp; Lưu vào Bộ sưu tập</span>
              </button>

              {savedNotice && (
                <p className="text-center text-[11px] font-bold text-[#059669]">
                  ✓ Đã lưu ảnh ghép vào Bộ sưu tập của bạn!
                </p>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={handleSaveCollectionOnly}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#F3FCF8] hover:bg-[#E1F8EE] border border-[#10B981]/30 py-2 text-[11px] font-bold text-[#047857] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Lưu BST</span>
                </button>
                <button
                  onClick={() => {
                    if (stripDataUrl) onSaveStripToCollection?.(stripDataUrl, caption);
                    onClose();
                    onOpenQrShare();
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FFF2F8] hover:bg-[#FCE3EE] border border-[#F48BB8]/30 py-2 text-[11px] font-semibold text-[#B94680] cursor-pointer"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>Mã QR</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FFF4F9] hover:bg-[#FFEAF3] border border-[#EC72A8]/18 py-2 text-[11px] font-semibold text-[#5A41C6] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>In ngay</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
