import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, ImageDown, Loader2, Share2, Sparkles, AlertCircle } from 'lucide-react';

interface SharedAlbumMeta {
  ok: boolean;
  id: string;
  sessionName: string;
  templateName: string;
  createdAt: number;
  photoCount: number;
  stripUrl: string;
  downloadUrl: string;
  photoUrls: string[];
}

interface ShareDownloadPageProps {
  shareId: string;
}

export const ShareDownloadPage: React.FC<ShareDownloadPageProps> = ({ shareId }) => {
  const [meta, setMeta] = useState<SharedAlbumMeta | null>(null);
  const [error, setError] = useState<string>('');
  const [autoDownloaded, setAutoDownloaded] = useState(false);
  const [sharing, setSharing] = useState(false);
  const triggeredRef = useRef(false);

  const triggerFileDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  useEffect(() => {
    let cancelled = false;
    setError('');
    const fetchMeta = async (): Promise<SharedAlbumMeta> => {
      // Try Vercel serverless endpoint (?id=...) first, then fallback to local dev endpoint (/:id/meta)
      const endpoints = [
        `/api/share-album?id=${encodeURIComponent(shareId)}`,
        `/api/share-album/${encodeURIComponent(shareId)}/meta`,
      ];
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep);
          if (res.ok) {
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              return (await res.json()) as SharedAlbumMeta;
            }
          }
        } catch {
          // try next endpoint
        }
      }
      throw new Error('Link ảnh không tồn tại hoặc đã hết hạn.');
    };

    fetchMeta()
      .then((data) => {
        if (cancelled) return;
        setMeta(data);

        // Automatically trigger download as soon as the phone opens the QR link
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          window.setTimeout(() => {
            triggerFileDownload(data.downloadUrl, `LumiBooth-${data.id}.png`);
            setAutoDownloaded(true);
          }, 350);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Không thể tải album ảnh.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [shareId]);

  const handleNativeShare = async () => {
    if (!meta) return;
    setSharing(true);
    try {
      const res = await fetch(meta.stripUrl);
      const blob = await res.blob();
      const file = new File([blob], `LumiBooth-${meta.id}.png`, { type: blob.type || 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: meta.sessionName,
          text: 'Ảnh Photostrip từ LumiBooth Studio ✨',
          files: [file],
        });
      } else {
        triggerFileDownload(meta.downloadUrl, `LumiBooth-${meta.id}.png`);
      }
    } catch {
      // User cancelled share sheet or unsupported — fallback to direct download
      triggerFileDownload(meta.downloadUrl, `LumiBooth-${meta.id}.png`);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF5FA] via-[#FFF9FC] to-[#FCEAF3] text-[#3D2232] px-4 py-6 flex flex-col items-center">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-2xl lavender-gradient text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="text-left">
            <p className="font-display text-[15px] font-extrabold text-[#3D2232] leading-tight">
              LumiBooth Studio
            </p>
            <p className="text-[11px] font-semibold text-[#A06B86]">
              Tải ảnh Photostrip chất lượng HD
            </p>
          </div>
        </div>

        {/* Loading state */}
        {!meta && !error && (
          <div className="rounded-[28px] bg-white/95 border border-[#EC72A8]/20 shadow-xl p-8 flex flex-col items-center text-center">
            <Loader2 className="h-9 w-9 text-[#E0539A] animate-spin mb-3" />
            <p className="font-display text-[15px] font-bold text-[#3D2232]">
              Đang chuẩn bị ảnh tải về...
            </p>
            <p className="text-[12px] text-[#8E667A] mt-1">
              Ảnh sẽ tự động tải xuống điện thoại của bạn ngay lập tức
            </p>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="rounded-[28px] bg-white/95 border border-rose-200 shadow-xl p-7 flex flex-col items-center text-center">
            <AlertCircle className="h-10 w-10 text-rose-500 mb-3" />
            <h2 className="font-display text-[16px] font-bold text-[#3D2232]">
              Không tìm thấy ảnh
            </h2>
            <p className="text-[12.5px] text-[#8E667A] mt-1.5 leading-relaxed">{error}</p>
            <p className="text-[11.5px] text-[#B07A96] mt-3">
              Hãy tạo lại mã QR mới trên màn hình Studio rồi quét lại nhé!
            </p>
          </div>
        )}

        {/* Loaded Album */}
        {meta && (
          <div className="rounded-[28px] bg-white/95 border border-[#EC72A8]/20 shadow-xl overflow-hidden">
            {/* Auto-download status banner */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#FFF0F7] to-[#F7F1FF] border-b border-[#EC72A8]/12 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                <p className="text-[12px] font-bold text-[#4D2940] truncate">
                  {autoDownloaded
                    ? 'Đã tự động tải Photostrip về máy!'
                    : 'Đang tự động tải xuống...'}
                </p>
              </div>
              <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#C94280] border border-[#EC72A8]/20 shrink-0">
                {meta.id}
              </span>
            </div>

            <div className="p-5 flex flex-col items-center">
              <h1 className="font-display text-[16px] font-extrabold text-[#3D2232] text-center">
                {meta.sessionName}
              </h1>
              <p className="text-[11.5px] text-[#916C80] mt-0.5 text-center">
                Khung {meta.templateName} • Nhấn giữ ảnh để lưu nhanh vào Thư viện (iPhone)
              </p>

              {/* Main Photostrip Preview */}
              <div className="mt-4 w-full rounded-2xl bg-[#FFF6FA] border border-[#EC72A8]/15 p-3 flex justify-center">
                <img
                  src={meta.stripUrl}
                  alt={meta.sessionName}
                  className="max-h-[460px] w-auto rounded-xl shadow-md object-contain"
                />
              </div>

              {/* Action buttons */}
              <div className="mt-4 w-full grid grid-cols-1 gap-2.5">
                <a
                  href={meta.downloadUrl}
                  download={`LumiBooth-${meta.id}.png`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl lavender-gradient py-3 text-[13.5px] font-bold text-white shadow-md active:scale-[0.99] transition"
                >
                  <Download className="h-4.5 w-4.5" />
                  <span>Tải Photostrip HD về máy</span>
                </a>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={sharing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFF2F8] hover:bg-[#FFE5F2] border border-[#EC72A8]/25 py-2.5 text-[12.5px] font-bold text-[#C94280] cursor-pointer active:scale-[0.99] transition"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{sharing ? 'Đang mở...' : 'Lưu vào Thư viện / Chia sẻ'}</span>
                </button>
              </div>

              {/* Individual Original Photos */}
              {meta.photoUrls.length > 0 && (
                <div className="mt-6 w-full pt-4 border-t border-[#EC72A8]/12">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[12px] font-bold text-[#5E354C] flex items-center gap-1.5">
                      <ImageDown className="h-4 w-4 text-[#D85A98]" />
                      Ảnh gốc từng tấm ({meta.photoUrls.length})
                    </span>
                    <span className="text-[10.5px] text-[#9A7188]">Chạm để tải riêng</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {meta.photoUrls.map((url, idx) => {
                      const dlHref = url.includes('supabase.co')
                        ? `${url}?download=LumiBooth-${meta.id}-shot-${idx + 1}.jpg`
                        : `${url}?download=1`;
                      return (
                      <a
                        key={url}
                        href={dlHref}
                        download={`LumiBooth-${meta.id}-shot-${idx + 1}.jpg`}
                        className="group relative rounded-xl overflow-hidden border border-[#EC72A8]/18 bg-[#FFF7FA] aspect-[4/3] block"
                      >
                        <img
                          src={url}
                          alt={`Ảnh gốc #${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-sm px-2 py-0.5 text-[10px] font-bold text-white">
                          <Download className="h-2.5 w-2.5" /> #{idx + 1}
                        </span>
                      </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
