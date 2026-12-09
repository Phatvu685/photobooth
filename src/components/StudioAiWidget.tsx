import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { runAiStudioTask, type AiStudioResponse } from '../services/backend';
import type { CapturedPhoto } from '../types/studio';
import {
  applyKoreanBeautyRetouch,
  downscaleForVision,
  LIVE_BEAUTY_PRESETS,
  type LiveBeautyConfig,
} from '../utils/aiPhotoFx';
import type { VirtualBgId } from '../utils/liveVirtualBg';
import type { ArFaceFilterId } from '../utils/liveArFaceFilter';
import {
  AI_CONFIG_EVENT,
  loadAiConfig,
  type AiStudioConfig,
} from '../data/aiConfigStore';

type AiLabTab = 'retouch' | 'background' | 'stylize' | 'pose';

interface StudioAiWidgetProps {
  photos: CapturedPhoto[];
  activeFrameName: string;
  liveBeauty: LiveBeautyConfig;
  onChangeLiveBeauty: (next: LiveBeautyConfig) => void;
  virtualBgId: VirtualBgId;
  onChangeVirtualBg: (id: VirtualBgId) => void;
  virtualBgLoading?: boolean;
  arFilterId: ArFaceFilterId;
  onChangeArFilter: (id: ArFaceFilterId) => void;
  arFilterLoading?: boolean;
  arUserScale: number;
  arUserOffsetY: number;
  onChangeArUserScale: (v: number) => void;
  onChangeArUserOffsetY: (v: number) => void;
  onCaptureLiveFrameForAi?: () => string | null;
  onUpdatePhoto: (id: string, nextDataUrl: string) => void;
}

export const StudioAiWidget: React.FC<StudioAiWidgetProps> = ({
  photos,
  activeFrameName,
  liveBeauty,
  onChangeLiveBeauty,
  virtualBgId,
  onChangeVirtualBg,
  virtualBgLoading = false,
  arFilterId,
  onChangeArFilter,
  arFilterLoading = false,
  arUserScale,
  arUserOffsetY,
  onChangeArUserScale,
  onChangeArUserOffsetY,
  onCaptureLiveFrameForAi,
  onUpdatePhoto,
}) => {
  const [tab, setTab] = useState<AiLabTab>('retouch');
  const [aiConfig, setAiConfig] = useState<AiStudioConfig>(() => loadAiConfig());
  const [activeBeautyId, setActiveBeautyId] = useState<string>('korean');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const originalsRef = useRef<Map<string, string>>(new Map());

  const [poseThemeId, setPoseThemeId] = useState<string>('cute');
  const [poseResult, setPoseResult] = useState<AiStudioResponse | null>(null);
  const [captionResult, setCaptionResult] = useState<AiStudioResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const sync = () => setAiConfig(loadAiConfig());
    window.addEventListener(AI_CONFIG_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AI_CONFIG_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const activeBeautyPresets = aiConfig.beautyPresets.filter((p) => p.active);
  const activeVirtualBgs = aiConfig.virtualBgs.filter((b) => b.active);
  const activeArFilters = aiConfig.arFilters.filter((f) => f.active);
  const activePoseThemes = aiConfig.poseThemes.filter((p) => p.active);

  const rememberOriginal = (photo: CapturedPhoto) => {
    if (!originalsRef.current.has(photo.id)) {
      originalsRef.current.set(photo.id, photo.dataUrl);
    }
  };

  const [faceDiagnosis, setFaceDiagnosis] = useState<{ faceShape: string; note: string } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [showSliders, setShowSliders] = useState(true);

  const handleAutoTuneLiveCamera = async () => {
    const liveSnap = onCaptureLiveFrameForAi?.();
    if (!liveSnap) {
      onChangeLiveBeauty(LIVE_BEAUTY_PRESETS.korean);
      setStatusMsg('Đã bật AI Làm đẹp Chuẩn Hàn (Mịn da + Che khuyết điểm + Thon mặt V-line)!');
      return;
    }
    setLoading(true);
    setStatusMsg('Gemini Vision đang soi dáng mặt, làn da & ánh sáng để tự căn chỉnh đẹp nhất...');
    try {
      const small = await downscaleForVision(liveSnap, 480);
      const resp = await runAiStudioTask({ task: 'face_beauty_auto', imageDataUrl: small });
      const r = resp.recipe;
      onChangeLiveBeauty({
        enabled: true,
        preset: 'korean',
        brightness: r?.brightness ?? 1.09,
        contrast: r?.contrast ?? 0.97,
        saturate: r?.saturate ?? 1.07,
        skinSmooth: r?.skinSmooth ?? 0.34,
        warmth: r?.warmth ?? 0.09,
        blemishConceal: r?.blemishConceal ?? 0.42,
        faceSlim: r?.faceSlim ?? 0.28,
      });
      setFaceDiagnosis({
        faceShape: resp.faceShape || 'Hài hòa tự nhiên',
        note: resp.note || 'AI đã tự cân chỉnh mịn da, che khuyết điểm & thon mặt V-line!',
      });
      setStatusMsg(resp.note || 'AI đã tự soi khuôn mặt & cân chỉnh xong!');
    } finally {
      setLoading(false);
    }
  };

  const handleRetouchCaptured = async () => {
    if (photos.length === 0) return;
    setLoading(true);
    setStatusMsg('Đang làm đẹp & cân sáng 4K cho ảnh đã chụp...');
    try {
      for (const photo of photos) {
        rememberOriginal(photo);
        const origUrl = originalsRef.current.get(photo.id) || photo.dataUrl;
        const retouched = await applyKoreanBeautyRetouch(origUrl, liveBeauty);
        onUpdatePhoto(photo.id, retouched);
      }
      setStatusMsg(`Đã áp dụng làm đẹp cho cả ${photos.length} ảnh!`);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestPoses = async () => {
    setLoading(true);
    try {
      const selected =
        activePoseThemes.find((t) => t.id === poseThemeId) || activePoseThemes[0];
      const resp = await runAiStudioTask({
        task: 'pose_suggest',
        theme: selected?.promptTheme || 'dễ thương pastel',
        peopleCount: selected?.peopleCount || 2,
      });
      setPoseResult(resp);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCaption = async () => {
    setLoading(true);
    setCopied(false);
    try {
      const resp = await runAiStudioTask({ task: 'caption', frameName: activeFrameName });
      setCaptionResult(resp);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCaption = () => {
    if (!captionResult?.caption) return;
    const text = `${captionResult.caption}\n${(captionResult.hashtags || []).join(' ')}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-[20px] bg-gradient-to-br from-[#FFF6FA] via-white to-[#F7F1FF] border border-[#EC72A8]/22 p-2.5 space-y-2 shadow-2xs">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-1.5 text-left cursor-pointer min-w-0"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg lavender-gradient text-white shadow-xs shrink-0">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-[12.5px] font-extrabold text-[#3D2232] truncate">
            AI Magic Lab
          </span>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <span className="rounded-full bg-[#FFEAF3] px-1.5 py-0.5 text-[9.5px] font-bold text-[#CE4785]">
            Live AI
          </span>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Mở rộng AI Magic Lab' : 'Thu gọn AI Magic Lab'}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-[#8A6478] hover:bg-[#FFEAF3] cursor-pointer"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${collapsed ? '-rotate-90' : ''}`}
            />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
      {/* 4 Compact Single-Row Tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#FFF0F6] p-0.5">
        {(
          [
            { id: 'retouch', label: 'Đẹp', icon: Sparkles },
            { id: 'background', label: 'Phông', icon: ImageIcon },
            { id: 'stylize', label: 'Filter', icon: Palette },
            { id: 'pose', label: 'Pose', icon: Wand2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setStatusMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1 px-1 text-[10.5px] font-bold transition-all cursor-pointer ${
                active
                  ? 'lavender-pill-active text-white shadow-2xs'
                  : 'text-[#8A6478] hover:text-[#3D2232]'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LÀM ĐẸP TRỰC TIẾP TRÊN CAMERA */}
      {tab === 'retouch' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FFF0F7] border border-[#EC72A8]/16 px-2.5 py-1.5">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[#3D2232] leading-tight truncate">
                AI Nhận diện khuôn mặt
              </div>
              <div className="text-[9.5px] text-[#8E6A7D] truncate">
                {liveBeauty.enabled ? 'Chỉ làm đẹp da mặt • Giữ phông gốc' : 'Đang tắt làm đẹp'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {liveBeauty.enabled && (
                <button
                  type="button"
                  onClick={() => setShowSliders((s) => !s)}
                  title={showSliders ? 'Ẩn thanh chỉnh' : 'Hiện thanh chỉnh'}
                  className={`flex h-5 w-5 items-center justify-center rounded-md border text-[#C94280] cursor-pointer ${
                    showSliders
                      ? 'bg-white border-[#EC72A8]/30'
                      : 'bg-[#FFE6F1] border-transparent'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onChangeLiveBeauty(
                    liveBeauty.enabled ? LIVE_BEAUTY_PRESETS.off : LIVE_BEAUTY_PRESETS.korean
                  )
                }
                className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  liveBeauty.enabled ? 'lavender-gradient' : 'bg-[#D8D1EA]'
                }`}
                aria-label="Bật hoặc tắt làm đẹp trực tiếp"
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                    liveBeauty.enabled ? 'translate-x-4' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveBeautyId('off');
                onChangeLiveBeauty(LIVE_BEAUTY_PRESETS.off);
              }}
              className={`rounded-lg py-1 px-1 text-[10px] font-bold border transition-all cursor-pointer truncate ${
                !liveBeauty.enabled
                  ? 'lavender-pill-active text-white border-transparent'
                  : 'bg-white border-[#EC72A8]/18 text-[#7A5468] hover:bg-[#FFF5FA]'
              }`}
            >
              Tắt
            </button>
            {activeBeautyPresets.map((p) => {
              const active = liveBeauty.enabled && activeBeautyId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveBeautyId(p.id);
                    onChangeLiveBeauty({
                      enabled: true,
                      preset: 'korean',
                      brightness: p.brightness,
                      contrast: p.contrast,
                      saturate: p.saturate,
                      skinSmooth: p.skinSmooth,
                      warmth: p.warmth,
                      blemishConceal: liveBeauty.blemishConceal ?? 0.42,
                      faceSlim: liveBeauty.faceSlim ?? 0.28,
                    });
                  }}
                  className={`rounded-lg py-1 px-1 text-[10px] font-bold border transition-all cursor-pointer truncate ${
                    active
                      ? 'lavender-pill-active text-white border-transparent'
                      : 'bg-white border-[#EC72A8]/18 text-[#7A5468] hover:bg-[#FFF5FA]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {liveBeauty.enabled && showSliders && (
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 rounded-xl bg-white border border-[#EC72A8]/14 p-2">
              <div>
                <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                  <span>Mịn da</span>
                  <span className="text-[#EC65A9]">{Math.round(liveBeauty.skinSmooth * 100)}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={Math.round(liveBeauty.skinSmooth * 100)}
                  onChange={(e) =>
                    onChangeLiveBeauty({
                      ...liveBeauty,
                      skinSmooth: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                  <span>Sáng da</span>
                  <span className="text-[#EC65A9]">
                    {Math.round((liveBeauty.brightness - 0.9) * 300)}%
                  </span>
                </label>
                <input
                  type="range"
                  min={95}
                  max={125}
                  value={Math.round(liveBeauty.brightness * 100)}
                  onChange={(e) =>
                    onChangeLiveBeauty({
                      ...liveBeauty,
                      brightness: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                  <span>Hồng hào</span>
                  <span className="text-[#EC65A9]">{Math.round(liveBeauty.warmth * 400)}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={Math.round(liveBeauty.warmth * 100)}
                  onChange={(e) =>
                    onChangeLiveBeauty({
                      ...liveBeauty,
                      warmth: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                  <span>Che khuyết điểm</span>
                  <span className="text-[#EC65A9]">
                    {Math.round((liveBeauty.blemishConceal ?? 0) * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round((liveBeauty.blemishConceal ?? 0) * 100)}
                  onChange={(e) =>
                    onChangeLiveBeauty({
                      ...liveBeauty,
                      blemishConceal: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                />
              </div>

              <div className="col-span-2">
                <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                  <span>Thon gọn mặt V-line</span>
                  <span className="text-[#EC65A9]">
                    {Math.round((liveBeauty.faceSlim ?? 0) * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round((liveBeauty.faceSlim ?? 0) * 100)}
                  onChange={(e) =>
                    onChangeLiveBeauty({
                      ...liveBeauty,
                      faceSlim: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                />
              </div>
            </div>
          )}

          {faceDiagnosis && (
            <div className="rounded-xl bg-gradient-to-r from-[#FFF0F8] to-[#F5F0FF] border border-[#EC72A8]/22 px-2 py-1.5 text-left">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] font-extrabold text-[#C94280]">
                  ✨ AI Phân tích mặt
                </span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#7A3F9E] border border-[#EC72A8]/20">
                  {faceDiagnosis.faceShape}
                </span>
              </div>
              <p className="text-[10px] text-[#5B354B] mt-0.5 leading-snug">
                {faceDiagnosis.note}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-1">
            <button
              type="button"
              disabled={loading}
              onClick={handleAutoTuneLiveCamera}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl lavender-gradient py-1.5 px-2 text-[10.5px] font-bold text-white disabled:opacity-50 cursor-pointer shadow-xs"
            >
              <Sparkles className="h-3 w-3" />
              <span>
                {loading ? 'AI đang soi khuôn mặt...' : 'AI Tự soi mặt & Căn đẹp'}
              </span>
            </button>
            {photos.length > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={handleRetouchCaptured}
                className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-white hover:bg-[#FFF0F7] border border-[#EC72A8]/22 py-1.5 px-2.5 text-[10.5px] font-bold text-[#C94280] disabled:opacity-50 cursor-pointer"
              >
                <span>Áp dụng thêm cho {photos.length} ảnh đã chụp</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ĐỔI PHÔNG TRỰC TIẾP TRÊN CAMERA (NOEL, TẾT, STUDIO...) */}
      {tab === 'background' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-[#7A5468] leading-snug">
              Chọn chủ đề — AI tự tách nền &amp; ghép phông trực tiếp lên Webcam:
            </p>
          </div>

          {virtualBgLoading && (
            <div className="rounded-xl bg-[#FFF0F6] border border-[#EC72A8]/25 px-2.5 py-1.5 text-[10.5px] font-bold text-[#CE4785]">
              ✨ Đang khởi động AI tách nền mượt viền tóc...
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeVirtualBg('off')}
              className={`col-span-2 rounded-xl border bg-white px-2.5 py-2 flex items-center justify-between transition-all cursor-pointer ${
                virtualBgId === 'off'
                  ? 'border-[#EC65A9] ring-2 ring-[#EC65A9]/30 shadow-xs'
                  : 'border-[#EC72A8]/18 hover:border-[#EC65A9]/50'
              }`}
            >
              <span className="text-[11px] font-bold text-[#3D2232]">
                📷 Phông thật (Tắt đổi phông)
              </span>
              {virtualBgId === 'off' && (
                <span className="rounded-full bg-[#FFF0F6] px-2 py-0.5 text-[9.5px] font-extrabold text-[#CE4785]">
                  Đang dùng
                </span>
              )}
            </button>
            {activeVirtualBgs.map((bg) => {
              const active = virtualBgId === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => onChangeVirtualBg(bg.id as VirtualBgId)}
                  className={`group relative overflow-hidden rounded-xl border text-left transition-all cursor-pointer h-[62px] ${
                    active
                      ? 'border-[#EC65A9] ring-2 ring-[#EC65A9]/30 shadow-xs'
                      : 'border-[#EC72A8]/18 hover:border-[#EC65A9]/50'
                  }`}
                >
                  {bg.imageUrl && (
                    <img
                      src={bg.imageUrl}
                      alt={bg.label}
                      className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#2A1522]/75 via-[#2A1522]/15 to-transparent" />
                  <div className="relative h-full p-2 flex flex-col justify-between">
                    <div className="flex justify-end">
                      {active && (
                        <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#EC65A9] text-white shadow-xs">
                          <Check className="h-3 w-3" strokeWidth={2.8} />
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] font-extrabold text-white drop-shadow-xs truncate">
                      {bg.emoji} {bg.label}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: AI FILTER AR KIỂU TIKTOK (TAI THỎ, MẮT KÍNH, NƠ...) */}
      {tab === 'stylize' && (
        <div className="space-y-2">
          <p className="text-[11px] text-[#7A5468] leading-snug">
            Chọn phụ kiện AR — tự nhận diện khuôn mặt &amp; gắn trực tiếp lên Webcam (tối đa 4 người):
          </p>

          {arFilterLoading && (
            <div className="rounded-xl bg-[#FFF0F6] border border-[#EC72A8]/25 px-2.5 py-1.5 text-[10.5px] font-bold text-[#CE4785]">
              ✨ Đang tải AI nhận diện khuôn mặt AR...
            </div>
          )}

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onChangeArFilter('off')}
              className={`w-full flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                arFilterId === 'off'
                  ? 'bg-[#FFF0F7] border-[#EC65A9] ring-2 ring-[#EC65A9]/25 shadow-2xs'
                  : 'bg-white border-[#EC72A8]/18 hover:bg-[#FFF8FB]'
              }`}
            >
              <span className="text-[10.5px] font-extrabold text-[#3D2232]">
                🚫 Tắt Filter ({activeArFilters.length} phụ kiện)
              </span>
              {arFilterId === 'off' && (
                <span className="rounded-full bg-[#FFEAF3] px-2 py-0.5 text-[9px] font-extrabold text-[#CE4785]">
                  Đang tắt
                </span>
              )}
            </button>

            {arFilterId !== 'off' && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-white border border-[#EC72A8]/18 p-2">
                <div>
                  <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                    <span>Cỡ icon</span>
                    <span className="text-[#EC65A9]">{Math.round(arUserScale * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={60}
                    max={150}
                    value={Math.round(arUserScale * 100)}
                    onChange={(e) => onChangeArUserScale(Number(e.target.value) / 100)}
                    className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between text-[9.5px] font-bold text-[#6E495D]">
                    <span>Lên / Xuống</span>
                    <span className="text-[#EC65A9]">
                      {arUserOffsetY === 0 ? 'Chuẩn' : `${arUserOffsetY > 0 ? '+' : ''}${Math.round(arUserOffsetY * 100)}%`}
                    </span>
                  </label>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={Math.round(arUserOffsetY * 100)}
                    onChange={(e) => onChangeArUserOffsetY(Number(e.target.value) / 100)}
                    className="w-full accent-[#EC65A9] h-1 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 max-h-[215px] overflow-y-auto pr-0.5">
              {activeArFilters.map((item) => {
                const active = arFilterId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => onChangeArFilter(item.id as ArFaceFilterId)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-center transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FFF0F7] border-[#EC65A9] ring-2 ring-[#EC65A9]/25 shadow-2xs'
                        : 'bg-white border-[#EC72A8]/16 hover:bg-[#FFF8FB]'
                    }`}
                  >
                    <div className="h-9 w-full flex items-center justify-center">
                      {item.customImageUrl ? (
                        <img
                          src={item.customImageUrl}
                          alt={item.label}
                          loading="lazy"
                          className="max-h-9 max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[22px] leading-none">{item.emoji}</span>
                      )}
                    </div>
                    <div className="text-[9.5px] font-bold text-[#3D2232] leading-tight line-clamp-1 w-full">
                      {item.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: POSE & CAPTION QR */}
      {tab === 'pose' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1 rounded-2xl bg-[#FFF0F6] p-1">
            {activePoseThemes.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPoseThemeId(item.id)}
                className={`flex-1 min-w-[74px] rounded-full py-1 px-2 text-[10.5px] font-bold transition-all cursor-pointer truncate ${
                  poseThemeId === item.id
                    ? 'lavender-pill-active text-white'
                    : 'text-[#8A6478] hover:text-[#3D2232]'
                }`}
              >
                {item.emoji} {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleSuggestPoses}
              className="inline-flex items-center justify-center gap-1 rounded-xl lavender-gradient py-2 text-[11px] font-bold text-white disabled:opacity-60 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{loading ? 'Đang tạo...' : 'Gợi ý 4 Pose'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerateCaption}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-white hover:bg-[#FFF0F7] border border-[#EC72A8]/25 py-2 text-[11px] font-bold text-[#C94280] disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Caption QR</span>
            </button>
          </div>

          {poseResult?.poses && poseResult.poses.length > 0 && (
            <div className="space-y-1.5">
              {poseResult.poses.map((p, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white border border-[#EC72A8]/14 px-2.5 py-1.5 flex items-start gap-2"
                >
                  <span className="text-[14px] leading-none mt-0.5">{p.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#3D2232]">
                      #{idx + 1} {p.title}
                    </div>
                    <div className="text-[10.5px] text-[#8E6A7D] leading-snug">{p.tip}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {captionResult?.caption && (
            <div className="rounded-xl bg-white border border-[#EC72A8]/18 p-2.5 space-y-1.5">
              <p className="text-[11px] text-[#3D2232] leading-relaxed">{captionResult.caption}</p>
              {captionResult.hashtags && (
                <div className="text-[10.5px] font-semibold text-[#CE4785]">
                  {captionResult.hashtags.join(' ')}
                </div>
              )}
              <button
                type="button"
                onClick={handleCopyCaption}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F6] hover:bg-[#FCE0EE] px-2.5 py-1 text-[10.5px] font-bold text-[#C94280] cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Đã sao chép!' : 'Sao chép Caption'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl bg-[#FFF0F6] border border-[#EC72A8]/25 px-2.5 py-1 text-[10.5px] font-semibold text-[#C94280]">
          {statusMsg}
        </div>
      )}
        </>
      )}
    </div>
  );
};
