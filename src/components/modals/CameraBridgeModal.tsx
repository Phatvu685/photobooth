import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FolderOpen,
  FolderSync,
  QrCode,
  RefreshCw,
  Smartphone,
  Sparkles,
  Unplug,
  Usb,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { CameraDevice } from '../../types/studio';

export type VideoQualityPreset = '720p' | '1080p' | '4k';

interface CameraBridgeModalProps {
  open: boolean;
  onClose: () => void;
  devices: CameraDevice[];
  activeDevice: CameraDevice;
  onSelectDevice: (id: string) => void;
  onTestCapture: () => void;
  // Method 1: Real USB / Virtual Camera (Camo, Iriun, DroidCam, Webcam)
  videoDevices: MediaDeviceInfo[];
  selectedVideoDeviceId: string;
  videoQuality: VideoQualityPreset;
  useRealWebcam: boolean;
  onSelectRealCamera: (deviceId: string) => void;
  onChangeVideoQuality: (quality: VideoQualityPreset) => void;
  onRefreshVideoDevices: () => Promise<void>;
  // Method 2: Direct Phone Camera via QR + WebRTC
  phoneRoomId: string;
  phoneConnected: boolean;
  phoneLastConnectedAt?: number;
  phoneDeviceLabel: string;
  usePhoneCamera: boolean;
  onActivatePhoneCamera: () => void;
  onDisconnectPhone: () => void;
  // Method 3: Universal Hot Folder (D:\LumiBooth_Inbox) for iPhone & Android (Any Camera App)
  hotFolderEnabled: boolean;
  onToggleHotFolder: (enabled: boolean) => void;
  hotFolderPath: string;
  onChangeHotFolderPath: (nextPath: string) => Promise<boolean>;
  hotFolderImportedCount: number;
}

const QUALITY_OPTIONS: { id: VideoQualityPreset; label: string; sub: string }[] = [
  { id: '720p', label: '720p HD', sub: '1280×720' },
  { id: '1080p', label: '1080p Full HD', sub: '1920×1080' },
  { id: '4k', label: '4K UHD', sub: '3840×2160' },
];

export const CameraBridgeModal: React.FC<CameraBridgeModalProps> = ({
  open,
  onClose,
  onTestCapture,
  videoDevices,
  selectedVideoDeviceId,
  videoQuality,
  useRealWebcam,
  onSelectRealCamera,
  onChangeVideoQuality,
  onRefreshVideoDevices,
  phoneRoomId,
  phoneConnected,
  phoneLastConnectedAt = 0,
  phoneDeviceLabel,
  usePhoneCamera,
  onActivatePhoneCamera,
  onDisconnectPhone,
  hotFolderEnabled,
  onToggleHotFolder,
  hotFolderPath,
  onChangeHotFolderPath,
  hotFolderImportedCount,
}) => {
  const [activeTab, setActiveTab] = useState<'qr' | 'usb' | 'hotfolder'>('qr');
  const [guideOs, setGuideOs] = useState<'iphone' | 'android'>('iphone');
  const [folderInput, setFolderInput] = useState(hotFolderPath);
  const [folderSaving, setFolderSaving] = useState(false);
  const [folderSavedMsg, setFolderSavedMsg] = useState<string | null>(null);
  const [uploadApiUrl, setUploadApiUrl] = useState('');
  const [copiedUpload, setCopiedUpload] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [phoneUrl, setPhoneUrl] = useState('');
  const [isHttpsTunnel, setIsHttpsTunnel] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [connectedToast, setConnectedToast] = useState<string | null>(null);
  const prevPhoneConnectedRef = useRef<boolean>(phoneConnected);
  const openedAtRef = useRef<number>(0);

  // Record exact timestamp when modal opens
  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      prevPhoneConnectedRef.current = phoneConnected;
      setConnectedToast(null);
    }
  }, [open]);

  // Auto-close modal 100% reliably whenever Phone QR connects (even if reconnecting!)
  useEffect(() => {
    if (!open) return;
    const justConnectedFlag = !prevPhoneConnectedRef.current && phoneConnected;
    const justConnectedEvent = phoneLastConnectedAt > openedAtRef.current && phoneLastConnectedAt > 0;
    prevPhoneConnectedRef.current = phoneConnected;

    if (justConnectedFlag || justConnectedEvent) {
      setConnectedToast(`Đã kết nối ${phoneDeviceLabel || 'Camera Điện thoại'}!`);
      const t = window.setTimeout(() => {
        onClose();
      }, 450);
      return () => window.clearTimeout(t);
    }
  }, [open, phoneConnected, phoneLastConnectedAt, phoneDeviceLabel, onClose]);

  useEffect(() => {
    setFolderInput(hotFolderPath);
  }, [hotFolderPath]);

  // Load Hot Folder config (Upload API URL) when modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/hotfolder/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { uploadUrl?: string; folderPath?: string } | null) => {
        if (cancelled || !data) return;
        if (data.uploadUrl) setUploadApiUrl(data.uploadUrl);
        if (data.folderPath && !folderInput) setFolderInput(data.folderPath);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [open, folderInput]);

  // Fetch public HTTPS tunnel URL (or LAN IP fallback) and generate QR code for Method 2
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadQr() {
      let host = window.location.hostname;
      let port = window.location.port || '5173';
      let publicUrl =
        window.location.protocol === 'https:' &&
        host !== 'localhost' &&
        host !== '127.0.0.1'
          ? window.location.origin
          : '';
      if (!publicUrl) {
        try {
          const res = await fetch('/api/network-info');
          if (res.ok) {
            const info = (await res.json()) as { ip?: string; port?: string; publicUrl?: string };
            if (info.ip) host = info.ip;
            if (info.port) port = String(info.port);
            if (info.publicUrl) publicUrl = info.publicUrl.replace(/\/+$/, '');
          }
        } catch {
          // fallback to current hostname
        }
      }

      let url = '';
      if (publicUrl) {
        url = `${publicUrl}/phone-camera?room=${encodeURIComponent(phoneRoomId)}`;
      } else {
        const protocol = window.location.protocol;
        const isStandardPort =
          (protocol === 'https:' && port === '443') || (protocol === 'http:' && port === '80');
        url = `${protocol}//${host}${isStandardPort ? '' : `:${port}`}/phone-camera?room=${encodeURIComponent(
          phoneRoomId
        )}`;
      }

      if (cancelled) return;
      setPhoneUrl(url);
      setIsHttpsTunnel(url.startsWith('https://'));

      try {
        const dataUrl = await QRCode.toDataURL(url, {
          width: 260,
          margin: 1,
          color: { dark: '#7A2952', light: '#FFFFFF' },
        });
        if (!cancelled) setQrDataUrl(dataUrl);
      } catch {
        // ignore QR errors
      }
    }

    loadQr();
    return () => {
      cancelled = true;
    };
  }, [open, phoneRoomId]);

  if (!open) return null;

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await onRefreshVideoDevices();
    } finally {
      setTimeout(() => setSyncing(false), 500);
    }
  };

  const handleCopyUrl = () => {
    if (!phoneUrl) return;
    navigator.clipboard?.writeText(phoneUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyUploadUrl = () => {
    if (!uploadApiUrl) return;
    navigator.clipboard?.writeText(uploadApiUrl);
    setCopiedUpload(true);
    setTimeout(() => setCopiedUpload(false), 1800);
  };

  const handleSaveFolder = async () => {
    if (!folderInput.trim()) return;
    setFolderSaving(true);
    setFolderSavedMsg(null);
    const ok = await onChangeHotFolderPath(folderInput.trim());
    setFolderSaving(false);
    setFolderSavedMsg(ok ? 'Đã kết nối Hot Folder thành công!' : 'Không thể truy cập thư mục này.');
    if (ok) {
      if (!hotFolderEnabled) onToggleHotFolder(true);
      setConnectedToast('Đã bật Hot Folder thành công!');
      window.setTimeout(() => {
        setFolderSavedMsg(null);
        onClose();
      }, 550);
    } else {
      window.setTimeout(() => setFolderSavedMsg(null), 2600);
    }
  };

  const handleOpenFolder = async () => {
    try {
      await fetch('/api/hotfolder/open', { method: 'POST' });
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E1633]/45 backdrop-blur-md">
      <div className="relative w-full max-w-[600px] rounded-[32px] bg-white shadow-[0_32px_80px_-20px_rgba(74,47,158,0.42)] border border-[#EC72A8]/20 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Soft Pastel Ambient Aura */}
        <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-[#F9D8EC]/45 blur-3xl" />
        <div className="pointer-events-none absolute -top-20 -left-16 h-48 w-48 rounded-full bg-[#FCD7E8]/50 blur-3xl" />

        {/* Header */}
        <div className="relative flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#EC72A8]/10 bg-gradient-to-r from-[#FFF7FB]/90 via-white/95 to-[#FFF6FA]/90 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl lavender-gradient text-white shadow-md shadow-[#EC72A8]/25">
              <Cpu className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="font-display text-[16.5px] font-extrabold text-[#3D2232] tracking-tight">
                Kết nối Camera Điện thoại
              </h2>
              <p className="text-[11.5px] text-[#916C80]">
                Biến điện thoại thành ống kính Studio nét chuẩn 4K
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF2F7] text-[#855F73] hover:bg-[#FFE3F0] hover:text-[#3D2232] transition-colors cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* 3-Mode Switcher Tabs */}
        <div className="relative px-6 pt-4 shrink-0">
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#FFF2F7] p-1.5 border border-[#EC72A8]/12">
            <button
              onClick={() => setActiveTab('qr')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[12px] font-bold transition-all cursor-pointer ${
                activeTab === 'qr'
                  ? 'lavender-pill-active text-white shadow-sm'
                  : 'text-[#855F73] hover:text-[#3D2232] hover:bg-white/60'
              }`}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Quét QR Web</span>
              {phoneConnected && (
                <span className="h-2 w-2 rounded-full bg-[#34D399] ring-2 ring-white/80 shrink-0" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('usb')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[12px] font-bold transition-all cursor-pointer ${
                activeTab === 'usb'
                  ? 'lavender-pill-active text-white shadow-sm'
                  : 'text-[#855F73] hover:text-[#3D2232] hover:bg-white/60'
              }`}
            >
              <Usb className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">USB / Camo</span>
            </button>
            <button
              onClick={() => setActiveTab('hotfolder')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[12px] font-bold transition-all cursor-pointer ${
                activeTab === 'hotfolder'
                  ? 'lavender-pill-active text-white shadow-sm'
                  : 'text-[#855F73] hover:text-[#3D2232] hover:bg-white/60'
              }`}
            >
              <FolderSync className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Hot Folder (Ổ D)</span>
              {hotFolderEnabled && (
                <span className="h-2 w-2 rounded-full bg-[#34D399] ring-2 ring-white/80 shrink-0" />
              )}
            </button>
          </div>
        </div>

        {/* Auto-Close Success Banner */}
        {connectedToast && (
          <div className="mx-6 mt-3 flex items-center justify-center gap-2 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 px-4 py-2 text-[12px] font-bold text-[#047857]">
            <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
            <span>{connectedToast} Đang quay về Studio...</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {activeTab === 'hotfolder' ? (
            <div className="space-y-4">
              {/* Live Status Banner + Toggle */}
              <div
                className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
                  hotFolderEnabled
                    ? 'bg-[#F3FCF8] border-[#10B981]/25'
                    : 'bg-[#FFF8FB] border-[#EC72A8]/18'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      hotFolderEnabled
                        ? 'bg-[#10B981]/15 text-[#059669]'
                        : 'bg-[#FFEAF3] text-[#D64E8B]'
                    }`}
                  >
                    <FolderSync className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[#3D2232]">
                      {hotFolderEnabled
                        ? 'Đang tự động nhận ảnh từ Hot Folder'
                        : 'Hot Folder đang tạm tắt'}
                    </div>
                    <div className="text-[11.5px] text-[#5B5374] truncate">
                      Chụp bằng <strong>mọi app camera</strong> (iPhone & Android) → ảnh tự hiện lên web
                      {hotFolderImportedCount > 0 ? ` • Đã nhận ${hotFolderImportedCount} ảnh` : ''}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const next = !hotFolderEnabled;
                    onToggleHotFolder(next);
                    if (next) {
                      setConnectedToast('Đã bật nhận ảnh tự động từ Hot Folder!');
                      window.setTimeout(() => onClose(), 550);
                    }
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11.5px] font-bold transition-all cursor-pointer ${
                    hotFolderEnabled
                      ? 'bg-[#10B981] text-white hover:bg-[#059669]'
                      : 'bg-[#E5E0F5] text-[#C94280] hover:bg-[#D7CEF2]'
                  }`}
                >
                  {hotFolderEnabled ? 'Đang Bật' : 'Đang Tắt'}
                </button>
              </div>

              {/* Folder Path Picker (Default D:\LumiBooth_Inbox) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-bold text-[#664055]">
                    Thư mục lưu & theo dõi ảnh (Hot Folder)
                  </label>
                  <button
                    onClick={handleOpenFolder}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FFF2F7] hover:bg-[#FFE5F1] px-2.5 py-1 text-[11px] font-bold text-[#C94280] cursor-pointer"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Mở thư mục trên máy</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    placeholder="D:\LumiBooth_Inbox"
                    className="flex-1 min-w-0 rounded-xl border border-[#EC72A8]/22 bg-[#FFF8FB] px-3 py-2 text-[12.5px] font-medium text-[#3D2232] outline-none focus:border-[#EC72A8]"
                  />
                  <button
                    onClick={handleSaveFolder}
                    disabled={folderSaving}
                    className="shrink-0 rounded-xl lavender-gradient px-4 py-2 text-[12px] font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {folderSaving ? 'Đang lưu...' : 'Áp dụng'}
                  </button>
                </div>
                {folderSavedMsg && (
                  <p className="text-[11.5px] font-semibold text-[#059669]">{folderSavedMsg}</p>
                )}
              </div>

              {/* Direct Upload API URL (for iPhone Shortcuts / PhotoSync HTTP) */}
              {uploadApiUrl && (
                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-bold text-[#664055]">
                    Link API nhận ảnh trực tiếp (cho Phím tắt iPhone / PhotoSync HTTP)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={uploadApiUrl}
                      className="flex-1 min-w-0 rounded-xl border border-[#EC72A8]/18 bg-[#FFF8FB] px-3 py-1.5 text-[11px] text-[#664055] outline-none"
                    />
                    <button
                      onClick={handleCopyUploadUrl}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FFEBF4] hover:bg-[#FFE1EF] px-3 py-1.5 text-[11px] font-bold text-[#C94280] cursor-pointer shrink-0"
                    >
                      {copiedUpload ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedUpload ? 'Đã copy' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* iPhone & Android Setup Guides */}
              <div className="rounded-2xl border border-[#EC72A8]/15 bg-[#FFFCFD] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[12.5px] font-bold text-[#3D2232]">
                    Hướng dẫn kết nối điện thoại (Không cần mở Web)
                  </div>
                  <div className="inline-flex rounded-xl bg-[#FFEBF4] p-0.5 border border-[#EC72A8]/12">
                    <button
                      onClick={() => setGuideOs('iphone')}
                      className={`rounded-lg px-3 py-1 text-[11px] font-bold cursor-pointer transition-all ${
                        guideOs === 'iphone'
                          ? 'bg-white text-[#C94280] shadow-2xs'
                          : 'text-[#8F6A7E] hover:text-[#3D2232]'
                      }`}
                    >
                      iPhone (iOS)
                    </button>
                    <button
                      onClick={() => setGuideOs('android')}
                      className={`rounded-lg px-3 py-1 text-[11px] font-bold cursor-pointer transition-all ${
                        guideOs === 'android'
                          ? 'bg-white text-[#C94280] shadow-2xs'
                          : 'text-[#8F6A7E] hover:text-[#3D2232]'
                      }`}
                    >
                      Android
                    </button>
                  </div>
                </div>

                {guideOs === 'iphone' ? (
                  <div className="space-y-2 text-[11.5px] text-[#664055] leading-relaxed">
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">1</span>
                      <span>
                        Cài app <strong>PhotoSync</strong> trên iPhone → bật <em>Tự động gửi (AutoTransfer)</em> về thư mục{' '}
                        <code className="px-1 rounded bg-[#FFEBF4]">D:\LumiBooth_Inbox</code> (hoặc dán Link API ở trên).
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">2</span>
                      <span>
                        Mở bất kỳ app chụp ảnh nào bạn thích (<strong>Camera gốc, Dazz Cam, Ulike...</strong>) và bấm chụp bình thường.
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">3</span>
                      <span>
                        Ảnh sẽ tự động bay lên khung ghép trên web sau <strong>1–2 giây</strong>!
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#FFF8EB] border border-[#F59E0B]/20 px-2.5 py-1.5 text-[10.5px] text-[#92400E]">
                      <strong>Mẹo:</strong> Vào <em>Cài đặt iPhone → Camera → Định dạng → Tương thích nhất</em> để ảnh lên web nhanh nhất.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-[11.5px] text-[#664055] leading-relaxed">
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">1</span>
                      <span>
                        <strong>Qua Wi-Fi (Miễn phí):</strong> Cài <strong>Syncthing</strong> trên Android &amp; PC, đồng bộ thư mục{' '}
                        <code className="px-1 rounded bg-[#FFEBF4]">DCIM/Camera</code> vào{' '}
                        <code className="px-1 rounded bg-[#FFEBF4]">D:\LumiBooth_Inbox</code>.
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">2</span>
                      <span>
                        <strong>Qua cáp USB:</strong> Cắm dây USB và chạy{' '}
                        <code className="px-1 rounded bg-[#FFEBF4]">scripts\android-usb-sync.ps1</code> để tự hút ảnh mới chụp.
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#FFEAF3] text-[10px] font-extrabold text-[#D64E8B] mt-0.5">3</span>
                      <span>
                        Chụp bằng <strong>Camera gốc, Soda, Ulike</strong> là ảnh tự ghép vào khung ngay!
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'usb' ? (
            <>
              {/* Simple 3-Step Guide for USB / Camo */}
              <div className="rounded-2xl bg-gradient-to-r from-[#F6F2FF] to-[#FFF4FA] border border-[#EC72A8]/18 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-[12px] font-extrabold text-[#3D2232]">
                  <Sparkles className="h-3.5 w-3.5 text-[#D64E8B]" />
                  <span>Cách kết nối Webcam / Camo Studio (3 bước)</span>
                </div>
                <div className="space-y-1 text-[11.5px] text-[#664055] leading-snug">
                  <div>
                    <strong>1.</strong> Mở <strong>Camo Studio</strong> (hoặc cắm Webcam USB / máy ảnh) trên máy tính &amp; điện thoại.
                  </div>
                  <div>
                    <strong>2.</strong> Bấm <strong>Quét lại thiết bị</strong> nếu chưa thấy tên camera bên dưới.
                  </div>
                  <div>
                    <strong>3.</strong> Chọn tên camera muốn dùng — bảng này sẽ <strong>tự đóng</strong> và bật Live ngay!
                  </div>
                </div>
              </div>

              {/* Resolution Selector */}
              <div className="space-y-2">
                <div className="text-[12px] font-bold text-[#664055]">Độ phân giải mục tiêu</div>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_OPTIONS.map((q) => {
                    const active = videoQuality === q.id;
                    return (
                      <button
                        key={q.id}
                        onClick={() => onChangeVideoQuality(q.id)}
                        className={`rounded-xl px-3 py-2 border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#EC72A8] bg-[#FFF4F9] ring-2 ring-[#EC72A8]/15'
                            : 'border-[#EC72A8]/14 bg-white hover:bg-[#FFF8FB]'
                        }`}
                      >
                        <div className="text-[12px] font-bold text-[#3D2232]">{q.label}</div>
                        <div className="text-[10.5px] text-[#916C80]">{q.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Real Browser Video Input Devices */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-bold text-[#664055]">
                    Camera thật trên máy ({videoDevices.length})
                  </div>
                  <button
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF2F7] hover:bg-[#FFE5F1] px-3 py-1.5 text-[11.5px] font-bold text-[#C94280] cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    <span>Quét lại thiết bị</span>
                  </button>
                </div>

                {videoDevices.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#EC72A8]/25 bg-[#FFF8FB] p-4 text-center space-y-2">
                    <p className="text-[12px] text-[#6B6187]">
                      Chưa thấy tên camera thật. Hãy bấm <strong>Quét lại thiết bị</strong> để cấp quyền
                      Camera cho trình duyệt.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {videoDevices.map((dev, index) => {
                      const isSelected =
                        useRealWebcam && !usePhoneCamera && selectedVideoDeviceId === dev.deviceId;
                      const label = dev.label || `Camera Video #${index + 1}`;
                      const isPhoneVirtual = /camo|iriun|droidcam|epoccam|iphone|android|obs/i.test(
                        label
                      );
                      return (
                        <button
                          key={dev.deviceId || index}
                          onClick={() => {
                            onSelectRealCamera(dev.deviceId);
                            setConnectedToast(`Đã kết nối ${label}!`);
                            window.setTimeout(() => onClose(), 350);
                          }}
                          className={`w-full flex items-center justify-between rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#EC72A8] bg-[#FFF4F9] ring-2 ring-[#EC72A8]/15'
                              : 'border-[#EC72A8]/12 bg-white hover:bg-[#FFF8FB]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                isSelected
                                  ? 'lavender-gradient text-white'
                                  : 'bg-[#F4F1FA] text-[#916C80]'
                              }`}
                            >
                              {isPhoneVirtual ? (
                                <Smartphone className="h-5 w-5" strokeWidth={1.8} />
                              ) : (
                                <Camera className="h-5 w-5" strokeWidth={1.8} />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[#3D2232] truncate">
                                {label}
                              </div>
                              <div className="text-[11px] text-[#916C80] flex items-center gap-1.5 mt-0.5">
                                <span className="inline-flex items-center gap-1 text-[#C94280] font-semibold">
                                  {isPhoneVirtual ? 'Camera Điện thoại (Ảo/USB)' : 'Camera Thiết bị'}
                                </span>
                                <span>•</span>
                                <span>{videoQuality.toUpperCase()}</span>
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${
                              isSelected
                                ? 'bg-[#FFEAF3] text-[#C94280]'
                                : 'bg-[#F4F2F8] text-[#9E798D]'
                            }`}
                          >
                            {isSelected ? 'Đang Live' : 'Dùng ngay'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Tab 1: Direct Phone Camera via QR Code (Luxury Korean Studio Card) */
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FFF6FA] via-white to-[#FFF5FA] border border-[#EC72A8]/18 p-5 shadow-[0_12px_32px_-16px_rgba(124,94,224,0.22)]">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  {/* Illuminated Pastel QR Pedestal */}
                  <div className="flex flex-col items-center gap-2.5 shrink-0">
                    <div className="relative p-[3px] rounded-[24px] bg-gradient-to-br from-[#FAB8D6] via-[#F9BBD8] to-[#9E84F3] shadow-[0_14px_30px_-14px_rgba(124,94,224,0.45)]">
                      <div className="relative rounded-[21px] bg-white p-3">
                        {/* Delicate Camera Corner Brackets */}
                        <span className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 border-t-2 border-l-2 border-[#EC72A8]/55 rounded-tl-md" />
                        <span className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 border-t-2 border-r-2 border-[#EC72A8]/55 rounded-tr-md" />
                        <span className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b-2 border-l-2 border-[#F08BB8]/60 rounded-bl-md" />
                        <span className="pointer-events-none absolute bottom-2 right-2 h-3.5 w-3.5 border-b-2 border-r-2 border-[#F08BB8]/60 rounded-br-md" />

                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt="QR kết nối camera điện thoại"
                            className="h-44 w-44 rounded-xl"
                          />
                        ) : (
                          <div className="h-44 w-44 rounded-xl bg-[#FFF3F8] flex items-center justify-center text-[11px] text-[#916C80]">
                            Đang tạo mã QR...
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Room & HTTPS Pill */}
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#EC72A8]/18 px-3 py-1 text-[10.5px] font-bold text-[#C94280] shadow-2xs">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isHttpsTunnel ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                        }`}
                      />
                      <span>Phòng {phoneRoomId}</span>
                      <span className="opacity-35">•</span>
                      <span className={isHttpsTunnel ? 'text-[#059669]' : 'text-[#B45309]'}>
                        {isHttpsTunnel ? 'HTTPS An toàn' : 'LAN'}
                      </span>
                    </div>
                  </div>

                  {/* Right Side: Live Status + Clean 3 Steps + Copy */}
                  <div className="flex-1 min-w-0 w-full space-y-3.5">
                    {/* Compact Status Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11.5px] font-bold border ${
                          phoneConnected
                            ? 'bg-[#ECFDF5] text-[#047857] border-[#10B981]/25'
                            : 'bg-[#FFEBF4] text-[#C94280] border-[#EC72A8]/20'
                        }`}
                      >
                        {phoneConnected ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5 text-[#E25E9B] animate-pulse" />
                        )}
                        <span className="truncate">
                          {phoneConnected ? `Đã kết nối • ${phoneDeviceLabel}` : 'Đang chờ quét mã QR...'}
                        </span>
                      </span>

                      {phoneConnected && (
                        <button
                          onClick={onDisconnectPhone}
                          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#F43F5E]/25 px-2.5 py-1 text-[11px] font-bold text-[#E11D48] hover:bg-[#FFF1F2] cursor-pointer shrink-0"
                        >
                          <Unplug className="h-3 w-3" />
                          <span>Ngắt</span>
                        </button>
                      )}
                    </div>

                    {/* Clean 3 Numbered Steps */}
                    <div className="space-y-2">
                      {[
                        'Mở Camera trên điện thoại (iPhone / Android, dùng Wi-Fi hay 4G đều được).',
                        'Đưa vào mã QR bên trái, bấm mở link rồi chọn Cho phép Camera.',
                        'Kết nối xong bảng này sẽ tự đóng — hình lên Studio ngay (chọn 0.5x hoặc xoay ngang để chụp nhóm)!',
                      ].map((text, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-[12px] text-[#664055] leading-snug">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FFEAF3] to-[#FCE4F0] text-[10.5px] font-extrabold text-[#D64E8B] mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{text}</span>
                        </div>
                      ))}
                    </div>

                    {/* Sleek Copy Link Bar */}
                    <div className="flex items-center gap-1.5 rounded-2xl bg-white border border-[#EC72A8]/16 p-1.5 shadow-2xs">
                      <input
                        type="text"
                        readOnly
                        value={phoneUrl}
                        className="flex-1 min-w-0 bg-transparent px-2 text-[11px] text-[#855F73] outline-none truncate"
                      />
                      <button
                        onClick={handleCopyUrl}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#FFEBF4] hover:bg-[#FFE1EF] px-3 py-1.5 text-[11px] font-bold text-[#C94280] transition-colors cursor-pointer shrink-0"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? 'Đã copy' : 'Copy'}</span>
                      </button>
                    </div>

                    {phoneConnected && !usePhoneCamera && (
                      <button
                        onClick={() => {
                          onActivatePhoneCamera();
                          onClose();
                        }}
                        className="w-full rounded-xl lavender-gradient py-2 text-[12px] font-bold text-white shadow-sm cursor-pointer"
                      >
                        Hiển thị Camera Điện thoại lên Studio
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2.5 px-6 py-4 border-t border-[#EC72A8]/10 bg-gradient-to-r from-[#FFFCFD] to-[#FFF9FC] shrink-0">
          <span className="text-[11px] text-[#8E85A8] hidden sm:inline">
            LumiBooth Camera Bridge • Hỗ trợ iOS &amp; Android
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => {
                onClose();
                onTestCapture();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF2F7] hover:bg-[#FFE5F1] px-4 py-2 text-[12.5px] font-semibold text-[#C94280] transition-colors cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Chụp thử</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-full lavender-gradient px-5 py-2 text-[12.5px] font-bold text-white shadow-sm shadow-[#EC72A8]/25 cursor-pointer"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
