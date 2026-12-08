import React, { useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Grid3X3,
  Heart,
  Layers,
  Moon,
  Sparkles,
  Timer,
  Video,
  VideoOff,
  Wand2,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AspectRatio,
  CameraDevice,
  CountdownSeconds,
  FrameTemplate,
  PhotoCount,
  StylePreset,
  StylePresetId,
} from '../types/studio';

import { buildLiveBeautyCssFilter, type LiveBeautyConfig } from '../utils/aiPhotoFx';

interface CameraPreviewProps {
  activeDevice: CameraDevice;
  isLiveView: boolean;
  onToggleLiveView: () => void;
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  photoCount: PhotoCount;
  onChangePhotoCount: (count: PhotoCount) => void;
  countdownSeconds: CountdownSeconds;
  onChangeCountdown: (sec: CountdownSeconds) => void;
  styles: StylePreset[];
  activeStyle: StylePreset;
  onSelectStyle: (id: StylePresetId) => void;
  activeTemplate: FrameTemplate;
  isCapturing: boolean;
  countdownValue: number | null;
  currentShotIndex: number;
  totalShotsPlanned: number;
  retakingSlotIndex: number | null;
  flashActive: boolean;
  onStartCapture: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  useRealWebcam: boolean;
  onToggleRealWebcam: () => void;
  webcamError: string | null;
  phonePreviewUrl?: string | null;
  phoneConnected?: boolean;
  cameraZoom: number;
  onChangeCameraZoom: (zoom: number) => void;
  liveBeauty: LiveBeautyConfig;
  onToggleLiveBeauty: () => void;
  virtualBgCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  isVirtualBgActive?: boolean;
}

const PHOTO_COUNTS: PhotoCount[] = [1, 2, 3, 4, 5, 6];
const COUNTDOWNS: CountdownSeconds[] = [0, 3, 5, 10];

const POSE_HINTS = [
  'Thả tim má hồng & mỉm cười nhẹ ♥',
  'Giơ tay chữ V kiểu Seoul 4-Cut ✦',
  'Nghiêng đầu dễ thương & nháy mắt ★',
  'Tạo dáng tự do cực sang chảnh ✧',
];

export const CameraPreview: React.FC<CameraPreviewProps> = ({
  activeDevice,
  isLiveView,
  onToggleLiveView,
  aspectRatio,
  onChangeAspectRatio,
  photoCount,
  onChangePhotoCount,
  countdownSeconds,
  onChangeCountdown,
  styles,
  activeStyle,
  onSelectStyle,
  activeTemplate,
  isCapturing,
  countdownValue,
  currentShotIndex,
  totalShotsPlanned,
  retakingSlotIndex,
  flashActive,
  onStartCapture,
  videoRef,
  useRealWebcam,
  onToggleRealWebcam,
  webcamError,
  phonePreviewUrl,
  phoneConnected,
  cameraZoom,
  onChangeCameraZoom,
  liveBeauty,
  onToggleLiveBeauty,
  virtualBgCanvasRef,
  isVirtualBgActive = false,
}) => {
  const [showGrid, setShowGrid] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [poseIdx, setPoseIdx] = useState(0);

  const beautyMode = liveBeauty.enabled;
  const beautyCss = buildLiveBeautyCssFilter(liveBeauty);
  const combinedFilter = `${activeStyle.cssFilter}${beautyCss ? ` ${beautyCss}` : ''}`;

  return (
    <section className="studio-card rounded-[28px] p-4 sm:p-5 flex flex-col gap-3.5 overflow-hidden">
      {/* Subtle Pastel Corner Aura inside Card */}
      <div className="pointer-events-none absolute -top-12 -left-12 h-36 w-36 rounded-full bg-[#FFE0EE]/55 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 rounded-full bg-[#FDE0EE]/55 blur-2xl" />

      {/* Top Studio Stage Header Bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-gradient-to-r from-[#FFF7FB] via-white to-[#FFF7FB] border border-[#EC72A8]/12 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* LIVE Pill */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-bold tracking-wide transition-colors ${
              isLiveView
                ? 'bg-[#FFF0F5] text-[#D44888] border border-[#F7B7D5]/75 shadow-2xs'
                : 'bg-[#F3F1F8] text-[#9E798D] border border-[#E5E0F2]'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {isLiveView && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F472B6] opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  isLiveView ? 'bg-[#EC4899]' : 'bg-[#B1A9C7]'
                }`}
              />
            </span>
            {isLiveView ? 'LIVE' : 'TẠM DỪNG'}
          </span>

          {/* Quick Style Tabs */}
          <div className="hidden md:flex items-center gap-1 rounded-full bg-[#FFEBF4] p-1 border border-[#EC72A8]/12">
            {styles.map((st) => {
              const active = st.id === activeStyle.id;
              return (
                <button
                  key={st.id}
                  onClick={() => onSelectStyle(st.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'lavender-pill-active text-white'
                      : 'text-[#855F73] hover:text-[#3D2232]'
                  }`}
                >
                  {st.name}
                </button>
              );
            })}
          </div>

          <span className="hidden 2xl:inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#9E798D] ml-1">
            {activeDevice.resolution} • {activeDevice.fps}fps • {aspectRatio}
          </span>
        </div>

        {/* Viewfinder Quick Toggles */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleLiveBeauty}
            className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer border ${
              beautyMode
                ? 'bg-[#FFF0F7] text-[#C84E8A] border-[#F49AC2]/45'
                : 'bg-white text-[#7C7396] border-[#EC72A8]/14 hover:bg-[#FFF6FA]'
            }`}
            title="Làm mịn da & sáng hồng tự nhiên"
          >
            <Wand2 className="h-3.5 w-3.5" strokeWidth={1.9} />
            <span>Beauty</span>
          </button>

          <button
            onClick={onToggleRealWebcam}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer border ${
              useRealWebcam
                ? 'bg-[#FFEAF3] text-[#C94280] border-[#EC72A8]/32'
                : 'bg-white text-[#7A5468] border-[#EC72A8]/16 hover:bg-[#FFF6FA]'
            }`}
            title="Chuyển giữa Webcam thật và Studio Live Demo"
          >
            {useRealWebcam ? (
              <Video className="h-3.5 w-3.5 text-[#DB5492]" strokeWidth={1.9} />
            ) : (
              <Camera className="h-3.5 w-3.5 text-[#EC72A8]" strokeWidth={1.9} />
            )}
            <span>
              {phoneConnected && phonePreviewUrl
                ? 'Phone Live'
                : useRealWebcam
                ? 'Webcam thật'
                : 'Bật Webcam'}
            </span>
          </button>

          <button
            onClick={() => setShowGrid((v) => !v)}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              showGrid
                ? 'bg-[#FFF1F7] text-[#D64E8B] border-[#EC72A8]/25'
                : 'bg-white text-[#9E798D] border-[#EC72A8]/14 hover:bg-[#FFF6FA]'
            }`}
            title="Lưới căn khung 3x3"
          >
            <Grid3X3 className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            onClick={() => setMirrored((v) => !v)}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              mirrored
                ? 'bg-[#FFF1F7] text-[#D64E8B] border-[#EC72A8]/25'
                : 'bg-white text-[#9E798D] border-[#EC72A8]/14 hover:bg-[#FFF6FA]'
            }`}
            title="Lật gương (Mirror)"
          >
            <FlipHorizontal2 className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            onClick={onToggleLiveView}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              isLiveView
                ? 'bg-white text-[#D64E8B] border-[#EC72A8]/15 hover:bg-[#FFF6FA]'
                : 'bg-[#FFF0F6] text-[#D44888] border-[#F48BB8]/30'
            }`}
            title={isLiveView ? 'Tạm dừng Live View' : 'Bật Live View'}
          >
            {isLiveView ? (
              <Video className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <VideoOff className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Main Live Camera Viewport with Illuminated Pastel Gradient Bezel */}
      <div className="relative w-full p-[3px] rounded-[26px] bg-gradient-to-br from-[#FCCEE3] via-[#FCE0EE] to-[#FAB8D6] shadow-[0_18px_44px_-18px_rgba(124,94,224,0.34)] flex justify-center">
        <div
          className={`relative overflow-hidden rounded-[23px] bg-[#F4EFFC] transition-all duration-300 ${
            aspectRatio === '1:1'
              ? 'aspect-square h-[460px] max-w-full'
              : aspectRatio === '3:4'
              ? 'aspect-[3/4] h-[490px] max-w-full'
              : aspectRatio === '9:16'
              ? 'aspect-[9/16] h-[500px] max-w-full'
              : aspectRatio === '16:9'
              ? 'w-full aspect-[16/9] max-h-[465px]'
              : 'w-full aspect-[4/3] max-h-[500px]'
          }`}
        >
          {/* Real Webcam Video Feed (kept mounted so MediaPipe can segment it even when virtual bg canvas is shown on top) */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              filter: combinedFilter,
              transform: `${mirrored ? 'scaleX(-1) ' : ''}scale(${Math.max(1, cameraZoom)})`,
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-200 ${
              useRealWebcam && isLiveView && !isVirtualBgActive
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Real-Time AI Virtual Background Composited Canvas */}
          <canvas
            ref={virtualBgCanvasRef}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
              useRealWebcam && isLiveView && isVirtualBgActive
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Live Phone Camera Relay Feed (auto-activates when phone opens camera) */}
          {phonePreviewUrl && isLiveView && !useRealWebcam && (
            <img
              src={phonePreviewUrl}
              alt="Camera Điện thoại Live"
              style={{
                filter: combinedFilter,
                transform: mirrored ? 'scaleX(-1)' : 'none',
              }}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200"
            />
          )}

          {/* Fallback subtle glow ONLY when MediaPipe AI Face-Only Canvas is not active (e.g. HTTP fallback phone preview) */}
          {liveBeauty.enabled && isLiveView && !isVirtualBgActive && Boolean(phonePreviewUrl) && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-200"
              style={{
                background: `radial-gradient(circle at 50% 42%, rgba(255, 244, 250, ${(
                  liveBeauty.skinSmooth * 0.22
                ).toFixed(3)}) 0%, transparent 62%)`,
                mixBlendMode: 'soft-light',
              }}
            />
          )}

          {/* Bespoke Celestial Korean Photobooth Studio Room (Demo Mode) */}
          {!useRealWebcam && !phonePreviewUrl && isLiveView && (
            <div
              className="absolute inset-0 transition-all duration-300"
              style={{ filter: combinedFilter }}
            >
              <img
                src="/studio-bunny-stage.jpg"
                alt="LumiBooth Pastel Photobooth Studio"
                className="absolute inset-0 h-full w-full object-cover scale-[1.01]"
              />

              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 50% 44%, rgba(255,255,255,0.06) 0%, rgba(176,150,248,0.14) 70%, rgba(246,174,210,0.22) 100%)',
                }}
              />

              {/* Cute Neon-Pastel Studio Sign & Floating Sparkles */}
              <div className="hidden sm:block absolute left-7 top-1/4 -rotate-6 select-none pointer-events-none">
                <div className="font-script text-[28px] lg:text-[34px] leading-tight text-white drop-shadow-[0_2px_14px_rgba(138,105,232,0.75)]">
                  Lumi Studio
                </div>
                <div className="font-script text-[21px] lg:text-[25px] leading-none text-[#FFF0F8] pl-3 drop-shadow-[0_2px_12px_rgba(232,121,176,0.75)] flex items-center gap-1.5">
                  <span>Dreamy Booth</span>
                  <Heart className="h-4 w-4 fill-[#FFC8E2] text-white" />
                </div>
              </div>

              {/* Cute Chibi Subject standing naturally inside the glowing cream arch */}
              <div
                className="absolute inset-x-0 bottom-4 sm:bottom-5 flex justify-center pointer-events-none select-none"
                style={{ transform: mirrored ? 'scaleX(-1)' : 'none' }}
              >
                <img
                  src="/mascot-girl-camera.png"
                  alt="Studio Model Preview"
                  className="h-[195px] sm:h-[235px] lg:h-[255px] w-auto object-contain drop-shadow-[0_14px_24px_rgba(116,88,220,0.22)] animate-float-slow"
                />
              </div>

              <Sparkles
                className="absolute top-12 right-[25%] h-5 w-5 text-white drop-shadow-xs animate-twinkle pointer-events-none"
                strokeWidth={1.8}
              />
              <Sparkles
                className="absolute bottom-24 left-[26%] h-4 w-4 text-[#FFF4FA] animate-float-slow pointer-events-none"
                strokeWidth={1.8}
              />
            </div>
          )}

          {/* Style Ambient Overlay */}
          {isLiveView && (
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-300"
              style={{ background: activeStyle.overlayGradient }}
            />
          )}

          {/* Top-Center Interactive Cute Pose Prompt Pill */}
          {isLiveView && (
            <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-10">
              <button
                onClick={() => setPoseIdx((i) => (i + 1) % POSE_HINTS.length)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/85 hover:bg-white backdrop-blur-md border border-white px-3.5 py-1 text-[11.5px] font-semibold text-[#C94280] shadow-sm transition-all cursor-pointer"
                title="Nhấn để đổi gợi ý tạo dáng"
              >
                <Sparkles className="h-3 w-3 text-[#EC7EB2]" strokeWidth={2} />
                <span className="whitespace-nowrap">{POSE_HINTS[poseIdx]}</span>
              </button>
            </div>
          )}

          {/* Paused State */}
          {!isLiveView && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FFF3F8]/92 text-center p-6">
              <div className="h-14 w-14 rounded-2xl bg-white shadow-sm border border-[#EC72A8]/15 flex items-center justify-center mb-3">
                <VideoOff className="h-6 w-6 text-[#EC72A8]" strokeWidth={1.75} />
              </div>
              <p className="font-display text-[15px] font-bold text-[#3D2232]">
                Live View đang tạm dừng
              </p>
              <p className="text-[12.5px] text-[#916C80] mt-1 max-w-xs">
                Bật lại Live View để xem khung hình trực tiếp từ {activeDevice.name}.
              </p>
              <button
                onClick={onToggleLiveView}
                className="mt-4 rounded-xl lavender-gradient px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm cursor-pointer"
              >
                Bật Live View
              </button>
            </div>
          )}

          {/* Rule of Thirds Grid Overlay */}
          {showGrid && isLiveView && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/45" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/45" />
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/45" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/45" />
            </div>
          )}

          {/* Delicate Cute Corner Viewfinder Brackets */}
          {isLiveView && (
            <div className="absolute inset-4 pointer-events-none">
              <span className="absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 border-white/85 rounded-tl-lg" />
              <span className="absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 border-white/85 rounded-tr-lg" />
              <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-white/85 rounded-bl-lg" />
              <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-white/85 rounded-br-lg" />
            </div>
          )}

          {/* Minimal Bottom-Right Countdown Pill Only (Keep Viewfinder Clean & Unobstructed) */}
          {isLiveView && (
            <div className="absolute bottom-3 right-3 pointer-events-none">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/88 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-[#C94280] shadow-xs border border-white/90">
                <Zap className="h-3 w-3 text-[#F08BB8] fill-[#F08BB8]" />
                <span>
                  {countdownSeconds === 0 ? 'Chụp ngay' : `Đếm ngược ${countdownSeconds}s`}
                </span>
              </div>
            </div>
          )}

          {/* Webcam Error Toast */}
          {webcamError && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 rounded-xl bg-[#3D2232]/85 text-white px-3.5 py-2 text-[12px] font-medium backdrop-blur-md shadow-lg">
              {webcamError}
            </div>
          )}

          {/* Non-blocking Corner Countdown HUD (never blurs or covers the person's face!) */}
          {countdownValue !== null && (
            <>
              {/* Subtle glowing top progress bar */}
              <div className="absolute inset-x-0 top-0 z-20 h-1.5 bg-white/30 pointer-events-none overflow-hidden">
                <div
                  key={`bar-${countdownValue}`}
                  className="h-full lavender-gradient transition-all duration-700"
                  style={{
                    width: `${Math.max(
                      12,
                      Math.round((countdownValue / Math.max(1, countdownSeconds)) * 100)
                    )}%`,
                  }}
                />
              </div>

              {/* Sleek Floating Top-Right Countdown Badge */}
              <div className="absolute top-4 right-4 z-20 flex items-center gap-3 rounded-3xl bg-white/88 backdrop-blur-md border-2 border-[#FCD7E8] pl-3.5 pr-4 py-2 shadow-xl shadow-[#C94280]/20 pointer-events-none">
                <div
                  key={countdownValue}
                  className="animate-countdown flex h-12 w-12 items-center justify-center rounded-2xl lavender-gradient text-white shadow-md"
                >
                  <span className="font-display text-3xl font-extrabold leading-none">
                    {countdownValue}
                  </span>
                </div>
                <div className="text-left leading-tight">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#EC72A8]">
                    {retakingSlotIndex !== null
                      ? `Chụp lại #${retakingSlotIndex + 1}`
                      : `Ảnh ${currentShotIndex}/${totalShotsPlanned}`}
                  </div>
                  <div className="text-[13px] font-extrabold text-[#3D2232] mt-0.5">
                    Tạo dáng ngay!
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Camera Flash Burst */}
          {flashActive && flashEnabled && (
            <div className="animate-flash absolute inset-0 z-30 bg-white pointer-events-none" />
          )}
        </div>
      </div>

      {/* Sleek External Pastel Zoom & Camera Info Strip (Outside Viewport — Zero Obstruction) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-2 text-[11.5px] font-medium text-[#916C80]">
          <span className="font-semibold text-[#C94280]">
            {phoneConnected && phonePreviewUrl
              ? 'Phone Live Camera'
              : useRealWebcam
              ? 'Camera đang kết nối'
              : 'Chưa kết nối thiết bị'}
          </span>
          <span className="opacity-40">•</span>
          <span>{activeTemplate.name}</span>
          <span className="hidden sm:inline opacity-40">•</span>
          <span className="hidden sm:inline">Zoom {cameraZoom.toFixed(1)}x</span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#EC72A8]/18 px-2 py-1 shadow-2xs">
          <button
            onClick={() => onChangeCameraZoom(cameraZoom <= 1 ? 0.5 : cameraZoom - 0.2)}
            disabled={cameraZoom <= 0.5}
            className="p-1 rounded-full text-[#D64E8B] hover:bg-[#FFEBF4] disabled:opacity-35 cursor-pointer transition-colors"
            title="Thu nhỏ camera"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          {[0.5, 1, 1.5, 2, 3].map((preset) => (
            <button
              key={preset}
              onClick={() => onChangeCameraZoom(preset)}
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold transition-all cursor-pointer ${
                Math.abs(cameraZoom - preset) < 0.1
                  ? 'lavender-pill-active text-white shadow-2xs'
                  : 'text-[#855F73] hover:bg-[#FFF1F7] hover:text-[#3D2232]'
              }`}
            >
              {preset}x
            </button>
          ))}
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.1}
            value={cameraZoom}
            onChange={(e) => onChangeCameraZoom(Number(e.target.value))}
            className="hidden sm:block w-16 accent-[#EC72A8] cursor-pointer mx-1"
            aria-label="Mức phóng to camera"
          />
          <button
            onClick={() => onChangeCameraZoom(cameraZoom < 1 ? 1 : cameraZoom + 0.2)}
            disabled={cameraZoom >= 3}
            className="p-1 rounded-full text-[#D64E8B] hover:bg-[#FFEBF4] disabled:opacity-35 cursor-pointer transition-colors"
            title="Phóng to camera"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Plush Kawaii Bunny-Cloud Capture Console Dock */}
      <div className="relative rounded-[28px] bg-gradient-to-br from-[#FFF4F9] via-[#FFF9FC] to-[#FFEAF3] border-[1.5px] border-[#FCD7E8] p-3.5 sm:px-5 sm:py-4 cute-dots-bg shadow-[0_14px_34px_-18px_rgba(236,101,169,0.3),inset_0_1px_0_rgba(255,255,255,0.95)]">
        {/* Decorative Floating Sparkles & Hearts flanking the Shutter Button */}
        <Sparkles
          className="pointer-events-none hidden xl:block absolute left-[41%] top-3.5 h-4 w-4 text-[#F6A8CB] animate-twinkle"
          strokeWidth={1.8}
        />
        <Heart
          className="pointer-events-none hidden xl:block absolute left-[42.5%] bottom-3.5 h-3.5 w-3.5 text-[#F296C0] fill-[#FBD5E6]"
          strokeWidth={1.8}
        />
        <Moon
          className="pointer-events-none hidden xl:block absolute right-[42.5%] top-3.5 h-3.5 w-3.5 text-[#F49AC2] fill-[#FCE0EE]"
          strokeWidth={1.8}
        />
        <Sparkles
          className="pointer-events-none hidden xl:block absolute right-[41%] bottom-3.5 h-4 w-4 text-[#F08BB8] animate-twinkle"
          strokeWidth={1.8}
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-3.5">
          {/* Left Column: 2 Symmetric Kawaii Cloud Pods (Số ảnh chụp + Tỷ lệ khung) */}
          <div className="flex flex-col gap-2">
            {/* Pod 1: Số ảnh chụp */}
            <div className="flex items-center justify-between gap-2.5 rounded-[20px] bg-white/95 border border-[#FCDCEB] px-3.5 py-2 shadow-[0_8px_18px_-12px_rgba(236,101,169,0.28)]">
              <div className="flex items-center gap-2 shrink-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE8F2] to-[#FCE0EE] text-[#DB5492]">
                  <Layers className="h-3.5 w-3.5" strokeWidth={2.1} />
                </span>
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9E758A]">
                  Số ảnh
                </span>
              </div>
              <div className="flex items-center gap-1">
                {PHOTO_COUNTS.map((count) => {
                  const active = photoCount === count;
                  return (
                    <button
                      key={count}
                      disabled={isCapturing}
                      onClick={() => onChangePhotoCount(count)}
                      className={`h-7 w-7 rounded-full text-[11.5px] font-extrabold transition-all cursor-pointer ${
                        active
                          ? 'lavender-pill-active text-white scale-105 shadow-xs'
                          : 'bg-[#FFF3F8] text-[#835D71] hover:bg-[#FFE3F0] hover:text-[#C94280]'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pod 2: Tỷ lệ khung */}
            <div className="flex items-center justify-between gap-2 rounded-[20px] bg-white/95 border border-[#FCDCEB] px-3.5 py-2 shadow-[0_8px_18px_-12px_rgba(236,101,169,0.28)]">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9E758A] shrink-0">
                Tỷ lệ
              </span>
              <div className="flex flex-wrap items-center justify-end gap-1">
                {(['1:1', '3:4', '4:3', '16:9', '9:16'] as AspectRatio[]).map((ratio) => {
                  const active = aspectRatio === ratio;
                  const iconSize =
                    ratio === '1:1'
                      ? 'w-2.5 h-2.5'
                      : ratio === '3:4'
                      ? 'w-2 h-3'
                      : ratio === '9:16'
                      ? 'w-1.5 h-3'
                      : ratio === '16:9'
                      ? 'w-3.5 h-2'
                      : 'w-3 h-2';
                  return (
                    <button
                      key={ratio}
                      disabled={isCapturing}
                      onClick={() => onChangeAspectRatio(ratio)}
                      className={`inline-flex items-center gap-1 h-7 rounded-full px-2 text-[10.5px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#FFE5F1] to-[#FCE0EE] text-[#C94280] ring-1.5 ring-[#EC65A9]/50 shadow-2xs'
                          : 'bg-[#FFF5FA] text-[#835D71] hover:bg-[#FFE8F2]'
                      }`}
                    >
                      <span
                        className={`inline-block rounded-[2px] border-[1.5px] ${iconSize} ${
                          active ? 'border-[#DB5492] bg-[#FCD7E8]' : 'border-[#C4A6B6]'
                        }`}
                      />
                      {ratio}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Center: Jewel-like Sculpted Bunny-Ear & Star Shutter Button */}
          <div className="flex flex-col items-center justify-center px-3">
            <div className="relative pt-2.5">
              <svg
                viewBox="0 0 88 30"
                className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-[72px] h-auto drop-shadow-xs"
                aria-hidden="true"
              >
                <ellipse
                  cx="26"
                  cy="16"
                  rx="8.5"
                  ry="14"
                  transform="rotate(-18 26 16)"
                  fill="#F6A8CB"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
                <ellipse
                  cx="26"
                  cy="17"
                  rx="4"
                  ry="8"
                  transform="rotate(-18 26 17)"
                  fill="#FFE6F2"
                />
                <ellipse
                  cx="62"
                  cy="16"
                  rx="8.5"
                  ry="14"
                  transform="rotate(18 62 16)"
                  fill="#F28FBE"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
                <ellipse
                  cx="62"
                  cy="17"
                  rx="4"
                  ry="8"
                  transform="rotate(18 62 17)"
                  fill="#FFF0F7"
                />
              </svg>

              <button
                onClick={onStartCapture}
                disabled={isCapturing || !isLiveView}
                className="bunny-shutter-btn relative flex h-[70px] w-[70px] items-center justify-center rounded-full text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                aria-label="Chụp ảnh ngay"
              >
                <span className="flex h-[56px] w-[56px] items-center justify-center rounded-full border-2 border-white/90 bg-white/18 backdrop-blur-xs">
                  <Camera className="h-6.5 w-6.5 text-white" strokeWidth={2.1} />
                </span>
                <Heart
                  className="absolute -bottom-0.5 -right-1 h-4.5 w-4.5 text-white fill-[#FFE0EE] drop-shadow-xs animate-twinkle"
                  strokeWidth={2}
                />
              </button>
            </div>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#FCD7E8] px-3.5 py-0.5 text-[11.5px] font-extrabold text-[#C94280] shadow-2xs">
              <Sparkles className="h-3 w-3 text-[#F48BB8]" />
              <span>
                {isCapturing
                  ? retakingSlotIndex !== null
                    ? `Đang chụp lại #${retakingSlotIndex + 1}`
                    : `Đang chụp ${currentShotIndex}/${totalShotsPlanned}`
                  : `Chụp ngay • ${photoCount} ảnh`}
              </span>
            </span>
          </div>

          {/* Right Column: 2 Symmetric Kawaii Cloud Pods (Đếm ngược + Đèn Flash) */}
          <div className="flex flex-col gap-2">
            {/* Pod 3: Đếm ngược */}
            <div className="flex items-center justify-between gap-2.5 rounded-[20px] bg-white/95 border border-[#FCDCEB] px-3.5 py-2 shadow-[0_8px_18px_-12px_rgba(236,101,169,0.28)]">
              <div className="flex items-center gap-2 shrink-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE8F2] to-[#FCE0EE] text-[#DB5492]">
                  <Timer className="h-3.5 w-3.5" strokeWidth={2.1} />
                </span>
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9E758A]">
                  Đếm ngược
                </span>
              </div>
              <div className="flex items-center gap-1">
                {COUNTDOWNS.map((sec) => {
                  const active = countdownSeconds === sec;
                  return (
                    <button
                      key={sec}
                      disabled={isCapturing}
                      onClick={() => onChangeCountdown(sec)}
                      className={`h-7 rounded-full px-2.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                        active
                          ? 'lavender-pill-active text-white scale-105 shadow-xs'
                          : 'bg-[#FFF3F8] text-[#835D71] hover:bg-[#FFE3F0] hover:text-[#C94280]'
                      }`}
                    >
                      {sec === 0 ? 'Tắt' : `${sec}s`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pod 4: Đèn Flash Studio (Matching symmetric pill width!) */}
            <button
              onClick={() => setFlashEnabled((v) => !v)}
              className={`flex items-center justify-between gap-2.5 rounded-[20px] border px-3.5 py-2 transition-all cursor-pointer shadow-[0_8px_18px_-12px_rgba(236,101,169,0.28)] ${
                flashEnabled
                  ? 'bg-gradient-to-r from-white via-[#FFF7FB] to-[#FFEBF4] border-[#F8B8D6]'
                  : 'bg-white/90 border-[#FCDCEB]'
              }`}
              title="Bật/tắt đèn Flash khi chụp"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    flashEnabled
                      ? 'lavender-gradient text-white shadow-xs'
                      : 'bg-[#FFF0F6] text-[#B894A7]'
                  }`}
                >
                  <Zap className={`h-3.5 w-3.5 ${flashEnabled ? 'fill-white' : ''}`} strokeWidth={2.1} />
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9E758A]">
                    Đèn Flash
                  </span>
                  <span
                    className={`text-[11px] font-extrabold ${
                      flashEnabled ? 'text-[#C94280]' : 'text-[#A37F93]'
                    }`}
                  >
                    • {flashEnabled ? 'Đang bật' : 'Đã tắt'}
                  </span>
                </div>
              </div>

              {/* Cute Mini Pastel Switch */}
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  flashEnabled
                    ? 'bg-gradient-to-r from-[#EC65A9] to-[#F698C7]'
                    : 'bg-[#E9D7E1]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    flashEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
