import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import type { CapturedPhoto, FrameTemplate, StylePreset } from '../../types/studio';
import { renderPhotostripDataUrl, triggerDownload } from '../../utils/photostrip';

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
  sessionName: string;
  photoCount: number;
  photos?: CapturedPhoto[];
  activeTemplate?: FrameTemplate;
  activeStyle?: StylePreset;
  onStripGenerated?: (stripUrl: string) => void;
}

type QrMode = 'auto-page' | 'direct-file';

function compressDataUrlForCloud(dataUrl: string, maxDim: number, quality = 0.88): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || 1000;
      const h = img.naturalHeight || 1000;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * scale));
      const ch = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const QrShareModal: React.FC<QrShareModalProps> = ({
  open,
  onClose,
  sessionName,
  photoCount,
  photos = [],
  activeTemplate,
  activeStyle,
  onStripGenerated,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [stripPreview, setStripPreview] = useState<string>('');
  const [sharePageUrl, setSharePageUrl] = useState<string>('');
  const [directDownloadUrl, setDirectDownloadUrl] = useState<string>('');
  const [albumId, setAlbumId] = useState<string>('');
  const [qrMode, setQrMode] = useState<QrMode>('auto-page');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const activeUrl = qrMode === 'direct-file' ? directDownloadUrl : sharePageUrl;

  // Step 1: Render Photostrip & upload to /api/share-album whenever modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const buildAndShare = async () => {
      setLoading(true);
      setErrorMsg('');
      setQrDataUrl('');

      try {
        let stripDataUrl = '';

        if (activeTemplate && activeStyle && photos.length > 0) {
          stripDataUrl = await renderPhotostripDataUrl({
            photos,
            template: activeTemplate,
            style: activeStyle,
            customCaption: sessionName,
          });
        } else if (photos.length > 0) {
          stripDataUrl = photos[0].dataUrl;
        }

        if (!stripDataUrl) {
          throw new Error('Chưa có ảnh chụp nào để tạo mã QR. Hãy chụp ít nhất 1 ảnh trước nhé!');
        }

        if (cancelled) return;
        setStripPreview(stripDataUrl);
        onStripGenerated?.(stripDataUrl);

        // Compress strip & original shots so upload is fast (< 1.5MB) and well within Vercel's 4.5MB API limit
        const cloudStrip = await compressDataUrlForCloud(stripDataUrl, 1600, 0.9);
        const cloudPhotos = await Promise.all(
          photos.slice(0, 6).map((p) => compressDataUrlForCloud(p.dataUrl, 960, 0.8))
        );

        // Upload strip + original photos to /api/share-album (Vercel Supabase Storage or local dev server)
        const res = await fetch('/api/share-album', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stripDataUrl: cloudStrip,
            sessionName,
            templateName: activeTemplate?.name || 'LumiBooth Frame',
            photos: cloudPhotos,
          }),
        });

        const rawText = await res.text();
        let data: {
          ok?: boolean;
          id?: string;
          sharePageUrl?: string;
          directDownloadUrl?: string;
          error?: string;
        } = {};
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(`Máy chủ chưa phản hồi JSON (${res.status}). Vui lòng thử lại sau giây lát.`);
        }

        if (!res.ok || !data.ok || !data.sharePageUrl || !data.directDownloadUrl) {
          throw new Error(data.error || 'Không tạo được link tải ảnh.');
        }

        if (cancelled) return;
        setAlbumId(data.id || '');
        setSharePageUrl(data.sharePageUrl);
        setDirectDownloadUrl(data.directDownloadUrl);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Lỗi tạo mã QR tải ảnh.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    buildAndShare();
    return () => {
      cancelled = true;
    };
  }, [open, reloadTick]);

  // Step 2: Generate QR code image whenever activeUrl changes
  useEffect(() => {
    if (!open || !activeUrl) return;
    let cancelled = false;
    QRCode.toDataURL(activeUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#352666',
        light: '#FFFFFF',
      },
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeUrl]);

  if (!open) return null;

  const copyLink = async () => {
    if (!activeUrl) return;
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/45 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-[28px] bg-white shadow-2xl border border-[#EC72A8]/20 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EC72A8]/10 bg-gradient-to-r from-[#FFF8FB] to-[#FFF4F9]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF0F6] text-[#D85A98]">
              <QrCode className="h-4.5 w-4.5" strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-[#3D2232]">
                Quét QR tự động tải ảnh
              </h2>
              <p className="text-[11.5px] text-[#916C80]">
                Khách quét mã bằng điện thoại là ảnh tự tải về ngay
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#8F6A7E] hover:bg-[#FFEBF4] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          {/* Mode selector */}
          <div className="w-full grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FFF5FA] border border-[#EC72A8]/15 mb-4">
            <button
              type="button"
              onClick={() => setQrMode('auto-page')}
              className={`rounded-xl py-1.5 px-2 text-[11.5px] font-bold transition cursor-pointer ${
                qrMode === 'auto-page'
                  ? 'bg-white text-[#C94280] shadow-sm border border-[#EC72A8]/20'
                  : 'text-[#8F6A7E] hover:text-[#5B2C46]'
              }`}
            >
              Tự tải + Xem Album
            </button>
            <button
              type="button"
              onClick={() => setQrMode('direct-file')}
              className={`rounded-xl py-1.5 px-2 text-[11.5px] font-bold transition cursor-pointer ${
                qrMode === 'direct-file'
                  ? 'bg-white text-[#C94280] shadow-sm border border-[#EC72A8]/20'
                  : 'text-[#8F6A7E] hover:text-[#5B2C46]'
              }`}
            >
              Tải thẳng file PNG
            </button>
          </div>

          {/* QR + Mini Strip Preview */}
          {errorMsg ? (
            <div className="w-full rounded-2xl bg-rose-50 border border-rose-200 p-5 text-center">
              <p className="text-[12.5px] font-semibold text-rose-700">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white border border-rose-200 px-3.5 py-1.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử tạo lại
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3.5">
              <div className="relative rounded-3xl bg-gradient-to-br from-[#F6F2FF] to-[#FFF3F8] p-4 border border-[#EC72A8]/18 shadow-inner">
                {loading || !qrDataUrl ? (
                  <div className="h-48 w-48 rounded-2xl bg-white flex flex-col items-center justify-center gap-2 text-[#C94280]">
                    <Loader2 className="h-7 w-7 animate-spin" />
                    <span className="text-[11px] font-semibold text-[#916C80]">
                      Đang xuất ảnh HD...
                    </span>
                  </div>
                ) : (
                  <img
                    src={qrDataUrl}
                    alt="QR Code tự động tải ảnh"
                    className="h-48 w-48 rounded-2xl bg-white p-2 shadow-sm"
                  />
                )}
                <span className="absolute -top-2.5 -right-2.5 inline-flex items-center gap-1 rounded-full lavender-gradient px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                  <Sparkles className="h-3 w-3" />
                  Auto-Download
                </span>
              </div>

              {stripPreview && (
                <div className="hidden sm:flex flex-col items-center gap-1">
                  <img
                    src={stripPreview}
                    alt="Xem trước Photostrip"
                    className="h-48 w-auto max-w-[104px] rounded-xl border border-[#EC72A8]/20 shadow-md object-contain bg-[#FFF8FB]"
                  />
                  <span className="text-[10px] font-semibold text-[#916C80]">Ảnh sẽ tải</span>
                </div>
              )}
            </div>
          )}

          <h3 className="font-display text-[14.5px] font-bold text-[#3D2232] mt-4">
            {sessionName} {albumId ? `• ${albumId}` : ''}
          </h3>
          <p className="text-[11.5px] text-[#916C80] mt-1">
            {qrMode === 'auto-page'
              ? `Quét mã để tự động tải Photostrip + ${photoCount} ảnh gốc (Android & iPhone)`
              : 'Quét mã để trình duyệt tải thẳng file PNG chất lượng cao'}
          </p>

          {/* Copyable Real URL */}
          {activeUrl && (
            <div className="mt-3.5 w-full flex items-center gap-1.5 rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 p-1.5 pl-3">
              <span className="flex-1 text-left text-[11.5px] font-medium text-[#7A5468] truncate">
                {activeUrl}
              </span>
              <a
                href={activeUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Mở thử link"
                className="inline-flex items-center justify-center rounded-xl bg-white hover:bg-[#FFEBF4] border border-[#EC72A8]/15 p-1.5 text-[#C94280] shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-[#FFEBF4] border border-[#EC72A8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#C94280] cursor-pointer shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>
          )}

          <div className="mt-4 w-full grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={() => qrDataUrl && triggerDownload(qrDataUrl, `LumiBooth-QR-${albumId || 'Album'}.png`)}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl lavender-gradient py-2.5 px-3 text-[12px] font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải mã QR</span>
            </button>
            <button
              type="button"
              disabled={!stripPreview}
              onClick={() =>
                stripPreview && triggerDownload(stripPreview, `LumiBooth-Photostrip-${albumId || 'HD'}.png`)
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFF2F8] hover:bg-[#FFE4F1] border border-[#EC72A8]/25 py-2.5 px-3 text-[12px] font-bold text-[#C94280] cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải ảnh về PC</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
