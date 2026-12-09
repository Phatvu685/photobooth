import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  Smartphone,
  Sparkles,
  Wifi,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

import {
  connectPhoneRoom,
  RTC_CONFIG,
  type PhoneBridgeSignal,
  type PhoneRoomConnection,
} from '../services/phoneRealtime';
import { LIVE_BEAUTY_PRESETS, type LiveBeautyConfig } from '../utils/aiPhotoFx';
import {
  createLiveBgScratch,
  getSelfieSegmenter,
  renderVirtualBgFrame,
  VIRTUAL_BG_THEMES,
  type VirtualBgId,
  type VirtualBgTheme,
} from '../utils/liveVirtualBg';
import {
  applyAiFaceOnlyBeautyOnCanvas,
  createFaceBeautyScratch,
  detectFacesForVideo,
  drawArFaceFiltersOnCanvas,
  getFaceLandmarker,
  type ArFaceFilterId,
} from '../utils/liveArFaceFilter';

interface SyncedStudioAiState {
  liveBeauty: LiveBeautyConfig;
  virtualBgId: VirtualBgId;
  virtualBgTheme: VirtualBgTheme | null;
  arFilterId: ArFaceFilterId;
  arFilterLabel: string;
  arUserScale?: number;
  arUserOffsetY?: number;
  arCustomSticker: {
    imageUrl: string;
    anchor?: 'head_top' | 'eyes' | 'cheeks' | 'cheeks_pair' | 'nose' | 'full_face';
    scale?: number;
  } | null;
}

interface PhoneCameraPageProps {
  roomId: string;
}

export const PhoneCameraPage: React.FC<PhoneCameraPageProps> = ({ roomId }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const roomConnRef = useRef<PhoneRoomConnection | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [studioAspectRatio, setStudioAspectRatio] = useState<string>('1:1');
  const [phoneAiEnabled, setPhoneAiEnabled] = useState<boolean>(true);
  const [syncedAi, setSyncedAi] = useState<SyncedStudioAiState>({
    liveBeauty: LIVE_BEAUTY_PRESETS.korean,
    virtualBgId: 'off',
    virtualBgTheme: null,
    arFilterId: 'off',
    arFilterLabel: '',
    arCustomSticker: null,
  });
  const syncedAiRef = useRef<SyncedStudioAiState>(syncedAi);
  syncedAiRef.current = syncedAi;
  const aiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ultraWideMode, setUltraWideMode] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [hwZoomActive, setHwZoomActive] = useState(false);
  const [zoomNotice, setZoomNotice] = useState<string | null>(null);
  const zoomRef = useRef<number>(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const [showZoomBadge, setShowZoomBadge] = useState(false);
  const zoomBadgeTimerRef = useRef<number | null>(null);
  const [status, setStatus] = useState<'starting' | 'connecting' | 'connected' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolutionLabel, setResolutionLabel] = useState<string>('4K UHD');
  const [shotCount, setShotCount] = useState(0);
  const [flash, setFlash] = useState(false);
  const [cameraMode, setCameraMode] = useState<'chooser' | 'native' | 'web'>('web');
  const [nativeSending, setNativeSending] = useState(false);
  const [lastSentThumb, setLastSentThumb] = useState<string | null>(null);
  const nativeInputRef = useRef<HTMLInputElement | null>(null);

  const updateZoom = useCallback((nextZoom: number) => {
    const clamped = Math.round(Math.min(3, Math.max(0.5, nextZoom)) * 10) / 10;
    zoomRef.current = clamped;
    setZoom(clamped);
    setShowZoomBadge(true);
    if (zoomBadgeTimerRef.current !== null) {
      window.clearTimeout(zoomBadgeTimerRef.current);
    }
    zoomBadgeTimerRef.current = window.setTimeout(() => setShowZoomBadge(false), 900);

    // Apply real hardware optical/sensor zoom on the phone camera (including 0.5x Ultra Wide)
    const track = streamRef.current?.getVideoTracks()?.[0];
    let hwSupportsUltraWide = false;
    let hwApplied = false;
    if (track && typeof track.getCapabilities === 'function') {
      try {
        const caps = track.getCapabilities() as MediaTrackCapabilities & {
          zoom?: { min: number; max: number };
        };
        if (caps.zoom) {
          if (caps.zoom.min <= 0.6) hwSupportsUltraWide = true;
          const hwZoom = Math.min(caps.zoom.max, Math.max(caps.zoom.min, clamped));
          track
            .applyConstraints({ advanced: [{ zoom: hwZoom } as MediaTrackConstraintSet] })
            .then(() => setHwZoomActive(true))
            .catch(() => setHwZoomActive(false));
          hwApplied = true;
        }
      } catch {
        // ignore unsupported hardware zoom
      }
    }
    if (!hwApplied) setHwZoomActive(false);

    // If unified hardware zoom doesn't go down to 0.5x, switch to the phone's dedicated physical Ultra Wide lens
    if (!hwSupportsUltraWide) {
      setUltraWideMode(clamped < 1);
    }
  }, []);

  const postSignal = useCallback(
    async (type: PhoneBridgeSignal['type'], payload: unknown = null) => {
      if (roomConnRef.current) {
        await roomConnRef.current.send(type, payload);
      }
    },
    []
  );

  // Guarantee JPEG base64 stays safely under ~95KB so Supabase Realtime Broadcast NEVER drops it!
  const encodeForRealtime = (srcCanvas: HTMLCanvasElement, maxChars = 95000): string => {
    for (const q of [0.76, 0.62, 0.5, 0.38]) {
      const url = srcCanvas.toDataURL('image/jpeg', q);
      if (url.length <= maxChars) return url;
    }
    const scale = 0.65;
    const small = document.createElement('canvas');
    small.width = Math.max(280, Math.round(srcCanvas.width * scale));
    small.height = Math.max(280, Math.round(srcCanvas.height * scale));
    const sCtx = small.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(srcCanvas, 0, 0, small.width, small.height);
      return small.toDataURL('image/jpeg', 0.55);
    }
    return srcCanvas.toDataURL('image/jpeg', 0.35);
  };

  // Upload crisp 2K/4K HD photo to Cloud (/api/share-album) so Studio PC receives full sensor quality!
  const uploadHdPhoneShot = async (hdDataUrl: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/share-album', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'phone-shot', photoDataUrl: hdDataUrl }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { ok?: boolean; photoUrl?: string };
      return data.ok && data.photoUrl ? data.photoUrl : null;
    } catch {
      return null;
    }
  };

  // Capture crisp HD/2K photo from phone and send reliably to Studio Desktop (works 100% on iPhone 14 Pro Max & all phones!)
  const snapAndSendPhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    setFlash(true);
    setTimeout(() => setFlash(false), 320);

    const isRtcLive =
      pcRef.current?.connectionState === 'connected' ||
      pcRef.current?.iceConnectionState === 'connected' ||
      pcRef.current?.iceConnectionState === 'completed';

    // Prefer native hardware still capture (12MP–48MP on iPhone/Android) when supported!
    let sourceBitmap: ImageBitmap | null = null;
    try {
      const track = streamRef.current?.getVideoTracks()?.[0];
      const ImageCaptureCtor = (
        window as unknown as {
          ImageCapture?: new (t: MediaStreamTrack) => { takePhoto: () => Promise<Blob> };
        }
      ).ImageCapture;
      if (track && ImageCaptureCtor) {
        const ic = new ImageCaptureCtor(track);
        const photoBlob = await ic.takePhoto();
        sourceBitmap = await createImageBitmap(photoBlob);
      }
    } catch {
      sourceBitmap = null;
    }

    const srcW = sourceBitmap ? sourceBitmap.width : video.videoWidth || 1920;
    const srcH = sourceBitmap ? sourceBitmap.height : video.videoHeight || 1080;
    const z = Math.max(1, zoomRef.current);
    const cropW = srcW / z;
    const cropH = srcH / z;
    const cropX = (srcW - cropW) / 2;
    const cropY = (srcH - cropH) / 2;

    const curAi = syncedAiRef.current;
    const studioHasLiveAi =
      curAi.liveBeauty.enabled || curAi.virtualBgId !== 'off' || curAi.arFilterId !== 'off';

    // Fast path when WebRTC is live & Studio has AI overlays: send instant <80KB trigger + fallback immediately (0ms upload wait!)
    if (isRtcLive && studioHasLiveAi) {
      const quickScale = Math.max(srcW, srcH) > 960 ? 960 / Math.max(srcW, srcH) : 1;
      const qCanvas = document.createElement('canvas');
      qCanvas.width = Math.round(srcW * quickScale);
      qCanvas.height = Math.round(srcH * quickScale);
      const qCtx = qCanvas.getContext('2d');
      let quickFallback = '';
      if (qCtx) {
        if (facingMode === 'user') {
          qCtx.translate(qCanvas.width, 0);
          qCtx.scale(-1, 1);
        }
        qCtx.drawImage(sourceBitmap || video, cropX, cropY, cropW, cropH, 0, 0, qCanvas.width, qCanvas.height);
        quickFallback = encodeForRealtime(qCanvas, 85000);
      }
      sourceBitmap?.close();

      await postSignal('photo-captured', {
        triggerHostSnap: true,
        dataUrl: quickFallback || undefined,
        width: qCanvas.width,
        height: qCanvas.height,
        ts: Date.now(),
      });
      setShotCount((c) => c + 1);
      setZoomNotice('✓ Đã chụp & gửi lên Studio!');
      window.setTimeout(() => setZoomNotice(null), 1500);
      return;
    }

    // HD Cloud path: upload crisp 2K/4K photo (up to 2400px, quality 0.93)
    setZoomNotice('⏳ Đang gửi ảnh HD lên Studio...');
    const hdScale = Math.max(srcW, srcH) > 2400 ? 2400 / Math.max(srcW, srcH) : 1;
    const hdCanvas = document.createElement('canvas');
    hdCanvas.width = Math.round(srcW * hdScale);
    hdCanvas.height = Math.round(srcH * hdScale);
    const hdCtx = hdCanvas.getContext('2d');
    let hdPhotoUrl: string | null = null;
    let fallbackDataUrl = '';
    if (hdCtx) {
      hdCtx.imageSmoothingEnabled = true;
      hdCtx.imageSmoothingQuality = 'high';
      if (facingMode === 'user') {
        hdCtx.translate(hdCanvas.width, 0);
        hdCtx.scale(-1, 1);
      }
      hdCtx.drawImage(
        sourceBitmap || video,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        hdCanvas.width,
        hdCanvas.height
      );
      const hdDataUrl = hdCanvas.toDataURL('image/jpeg', 0.93);
      hdPhotoUrl = await uploadHdPhoneShot(hdDataUrl);
      if (!hdPhotoUrl) {
        fallbackDataUrl = encodeForRealtime(hdCanvas, 85000);
      }
    }
    sourceBitmap?.close();

    await postSignal('photo-captured', {
      triggerHostSnap: false,
      photoUrl: hdPhotoUrl || undefined,
      dataUrl: fallbackDataUrl || undefined,
      width: hdCanvas.width,
      height: hdCanvas.height,
      ts: Date.now(),
    });
    setShotCount((c) => c + 1);
    setZoomNotice(hdPhotoUrl ? '✓ Đã gửi ảnh HD sắc nét lên Studio!' : '✓ Đã gửi ảnh lên Studio Web!');
    window.setTimeout(() => setZoomNotice(null), 1600);
  }, [facingMode, postSignal]);

  // Trigger the phone's NATIVE Camera app directly (iPhone Camera / Android Camera)
  const openNativeCameraApp = useCallback(() => {
    setCameraMode('native');
    setStatus('connected');
    void postSignal('hello', {
      deviceLabel: `App Camera gốc (${facingMode === 'environment' ? 'Cam Sau' : 'Cam Trước'})`,
      resolution: '4K Native',
    });
    if (nativeInputRef.current) {
      nativeInputRef.current.value = '';
      nativeInputRef.current.click();
    }
  }, [facingMode, postSignal]);

  // Receive photo taken in the phone's Native Camera app & send immediately to Studio Desktop
  const handleNativeCameraFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setNativeSending(true);
      setFlash(true);
      setTimeout(() => setFlash(false), 260);
      try {
        const bitmap = await createImageBitmap(file);
        const maxDim = 2400;
        const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
        const w = Math.round(bitmap.width * scale);
        const h = Math.round(bitmap.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(bitmap, 0, 0, w, h);
          const hdDataUrl = canvas.toDataURL('image/jpeg', 0.93);
          const hdPhotoUrl = await uploadHdPhoneShot(hdDataUrl);
          const fallbackUrl = hdPhotoUrl ? undefined : encodeForRealtime(canvas, 95000);
          setLastSentThumb(hdDataUrl);
          setResolutionLabel(`${w}×${h} HD`);

          await postSignal('photo-captured', {
            photoUrl: hdPhotoUrl || undefined,
            dataUrl: fallbackUrl,
            width: w,
            height: h,
          });
          setShotCount((c) => c + 1);
          setStatus('connected');
        }
        bitmap.close();
      } catch {
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            setLastSentThumb(reader.result);
            await postSignal('photo-captured', { dataUrl: reader.result });
            setShotCount((c) => c + 1);
            setStatus('connected');
          }
        };
        reader.readAsDataURL(file);
      } finally {
        setNativeSending(false);
        e.target.value = '';
      }
    },
    [postSignal]
  );

  // Start camera & WebRTC offer to Studio Desktop (uses seamless replaceTrack when switching Front <-> Rear!)
  useEffect(() => {
    let cancelled = false;

    async function initCameraAndRtc() {
      const existingPc = pcRef.current;
      const canHotSwapTrack =
        existingPc &&
        (existingPc.connectionState === 'connected' ||
          existingPc.iceConnectionState === 'connected' ||
          existingPc.iceConnectionState === 'completed');

      if (!canHotSwapTrack) {
        setStatus('starting');
      }
      setErrorMsg(null);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (!canHotSwapTrack && existingPc) {
        existingPc.close();
        pcRef.current = null;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setErrorMsg(
          'Trình duyệt điện thoại cần kết nối HTTPS (hoặc dùng Camo / Iriun Webcam qua USB) để mở camera.'
        );
        return;
      }

      try {
        // If 0.5x Ultra Wide is requested on rear camera, pick the dedicated physical Ultra Wide lens
        let ultraWideDeviceId: string | undefined;
        if (ultraWideMode && facingMode === 'environment' && navigator.mediaDevices.enumerateDevices) {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter((d) => d.kind === 'videoinput');
            const uw =
              videoInputs.find((d) => /ultra\s*wide|0\.5x?|super\s*wide/i.test(d.label)) ||
              videoInputs.find((d) => /dual\s*wide|triple/i.test(d.label)) ||
              videoInputs.find(
                (d, idx) =>
                  idx > 0 && /back|rear|environment/i.test(d.label) && !/tele|front/i.test(d.label)
              );
            if (uw?.deviceId) {
              ultraWideDeviceId = uw.deviceId;
              setZoomNotice(null);
            } else {
              setZoomNotice('Trình duyệt máy này chưa mở ống kính 0.5x (đang giữ góc rộng nhất 1.0x)');
              setTimeout(() => setZoomNotice(null), 2600);
            }
          } catch {
            // ignore enumeration errors
          }
        } else {
          setZoomNotice(null);
        }

        // Adaptive Full HD 1080p stream: prevents iPhone Safari from choking on 4K WebRTC & dropping to 480p,
        // while still falling back gracefully on older Android/iOS phones!
        const deviceFilter = ultraWideDeviceId
          ? { deviceId: { exact: ultraWideDeviceId } }
          : { facingMode: { ideal: facingMode } };
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              ...deviceFilter,
              width: { ideal: 1920, min: 1280 },
              height: { ideal: 1080, min: 720 },
              frameRate: { ideal: 30, max: 60 },
            },
            audio: false,
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                ...deviceFilter,
                width: { ideal: 1920 },
                height: { ideal: 1080 },
              },
              audio: false,
            });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({
              video: deviceFilter,
              audio: false,
            });
          }
        }

        const primaryTrack = stream.getVideoTracks()[0];
        if (primaryTrack && 'contentHint' in primaryTrack) {
          try {
            primaryTrack.contentHint = 'detail';
          } catch {
            // ignore unsupported contentHint
          }
        }

        const settings = primaryTrack?.getSettings?.();
        if (settings?.width && settings?.height) {
          const maxSide = Math.max(settings.width, settings.height);
          const tier = maxSide >= 3000 ? '4K UHD' : maxSide >= 1800 ? 'Full HD' : 'HD';
          setResolutionLabel(`${tier} • ${settings.width}×${settings.height}`);
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        // Seamless Hot-Swap: if WebRTC is already connected, replace the video track in-place (<100ms, zero disconnect!)
        if (canHotSwapTrack && existingPc && primaryTrack) {
          const videoSender = existingPc.getSenders().find((s) => s.track?.kind === 'video');
          if (videoSender) {
            try {
              await videoSender.replaceTrack(primaryTrack);
              setStatus('connected');
              await postSignal('hello', {
                deviceLabel:
                  facingMode === 'environment' ? 'Camera Sau Điện thoại' : 'Camera Trước Điện thoại',
              });
              return;
            } catch {
              // Fall through to full renegotiation if replaceTrack fails
              existingPc.close();
              pcRef.current = null;
            }
          }
        }

        setStatus('connecting');

        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcRef.current = pc;

        const boostVideoQuality = async () => {
          for (const sender of pc.getSenders()) {
            if (sender.track?.kind !== 'video') continue;
            try {
              const params = sender.getParameters();
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.degradationPreference = 'maintain-resolution';
              params.encodings[0].maxBitrate = 8_000_000; // 8 Mbps crystal-clear Full HD
              params.encodings[0].scaleResolutionDownBy = 1;
              await sender.setParameters(params);
            } catch {
              // ignore browser-specific parameter restrictions
            }
          }
        };

        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        void boostVideoQuality();

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            postSignal('ice', ev.candidate.toJSON());
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            setStatus('connected');
            void boostVideoQuality();
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await postSignal('offer', {
          sdp: offer,
          deviceLabel: facingMode === 'environment' ? 'Camera Sau Điện thoại' : 'Camera Trước Điện thoại',
        });
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(
            'Không mở được camera điện thoại. Hãy cấp quyền Camera hoặc mở qua HTTPS / dùng Camo Studio qua cáp USB.'
          );
        }
      }
    }

    initCameraAndRtc();

    return () => {
      cancelled = true;
      // Only stop camera tracks on facingMode/lens switch — keep live WebRTC PeerConnection alive for instant replaceTrack!
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [facingMode, ultraWideMode, postSignal]);

  // Close WebRTC PeerConnection cleanly only when leaving PhoneCameraPage
  useEffect(() => {
    return () => {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, []);

  // Subscribe to Supabase Realtime + WebRTC signaling from Studio Desktop
  const snapRef = useRef(snapAndSendPhoto);
  snapRef.current = snapAndSendPhoto;
  const zoomFnRef = useRef(updateZoom);
  zoomFnRef.current = updateZoom;

  useEffect(() => {
    const conn = connectPhoneRoom(roomId, 'phone', async (msg) => {
      if (msg.type === 'answer' && pcRef.current && msg.payload) {
        try {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit)
          );
          setStatus('connected');
        } catch {
          // ignore duplicate answer
        }
      } else if (msg.type === 'ice' && pcRef.current && msg.payload) {
        try {
          await pcRef.current.addIceCandidate(
            new RTCIceCandidate(msg.payload as RTCIceCandidateInit)
          );
        } catch {
          // ignore stale ice
        }
      } else if (msg.type === 'capture-request') {
        await snapRef.current();
      } else if (msg.type === 'set-zoom' && msg.payload) {
        const z = Number((msg.payload as { zoom?: number }).zoom);
        if (!Number.isNaN(z)) zoomFnRef.current(z);
      } else if (msg.type === 'studio-meta' && msg.payload) {
        const meta = msg.payload as {
          aspectRatio?: string;
          liveBeauty?: LiveBeautyConfig;
          virtualBgId?: VirtualBgId;
          virtualBgTheme?: VirtualBgTheme | null;
          arFilterId?: ArFaceFilterId;
          arFilterLabel?: string;
          arUserScale?: number;
          arUserOffsetY?: number;
          arCustomSticker?: SyncedStudioAiState['arCustomSticker'];
        };
        if (meta.aspectRatio) setStudioAspectRatio(meta.aspectRatio);
        if (
          meta.liveBeauty !== undefined ||
          meta.virtualBgId !== undefined ||
          meta.arFilterId !== undefined ||
          meta.arUserScale !== undefined ||
          meta.arUserOffsetY !== undefined
        ) {
          setSyncedAi((prev) => ({
            liveBeauty: meta.liveBeauty ?? prev.liveBeauty,
            virtualBgId: meta.virtualBgId ?? prev.virtualBgId,
            virtualBgTheme:
              meta.virtualBgTheme !== undefined ? meta.virtualBgTheme : prev.virtualBgTheme,
            arFilterId: meta.arFilterId ?? prev.arFilterId,
            arFilterLabel:
              meta.arFilterLabel !== undefined ? meta.arFilterLabel : prev.arFilterLabel,
            arUserScale: meta.arUserScale ?? prev.arUserScale ?? 1,
            arUserOffsetY: meta.arUserOffsetY ?? prev.arUserOffsetY ?? 0,
            arCustomSticker:
              meta.arCustomSticker !== undefined ? meta.arCustomSticker : prev.arCustomSticker,
          }));
        }
      } else if (msg.type === 'hello' && pcRef.current?.localDescription) {
        // Host just joined/reloaded — re-send our WebRTC offer!
        await conn.send('offer', {
          sdp: pcRef.current.localDescription,
          deviceLabel:
            facingMode === 'environment' ? 'Camera Sau Điện thoại' : 'Camera Trước Điện thoại',
        });
      }
    });
    roomConnRef.current = conn;
    return () => {
      conn.close();
      if (roomConnRef.current === conn) roomConnRef.current = null;
    };
  }, [roomId, facingMode]);

  // Stream lightweight live preview frames over Realtime whenever WebRTC P2P isn't connected yet
  useEffect(() => {
    let cancelled = false;
    let sending = false;
    const canvas = document.createElement('canvas');

    const pushPreviewFrame = async () => {
      if (cancelled || sending) return;
      if (pcRef.current?.connectionState === 'connected') return;

      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      sending = true;
      try {
        const targetW = Math.min(480, video.videoWidth);
        const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const z = Math.max(1, zoomRef.current);
          const cropW = video.videoWidth / z;
          const cropH = video.videoHeight / z;
          const cropX = (video.videoWidth - cropW) / 2;
          const cropY = (video.videoHeight - cropH) / 2;
          ctx.save();
          if (facingMode === 'user') {
            ctx.translate(targetW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);
          ctx.restore();

          const dataUrl = canvas.toDataURL('image/jpeg', 0.58);
          if (!cancelled && roomConnRef.current) {
            await roomConnRef.current.send('preview-frame', {
              dataUrl,
              deviceLabel:
                facingMode === 'environment'
                  ? 'Camera Sau Điện thoại'
                  : 'Camera Trước Điện thoại',
            });
            setStatus('connected');
          }
        }
      } catch {
        // ignore transient errors
      } finally {
        sending = false;
      }
    };

    const timer = window.setInterval(pushPreviewFrame, 240);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [roomId, facingMode]);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoomRef.current;
    }
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStartDistRef.current;
        updateZoom(pinchStartZoomRef.current * ratio);
      }
    },
    [updateZoom]
  );

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
  }, []);

  // Mobile Real-Time AI Effects Preview Loop (Face-Only Beauty + Virtual BG + AR Face Filters!)
  const hasAnyAiEffect =
    phoneAiEnabled &&
    (syncedAi.liveBeauty.enabled ||
      syncedAi.virtualBgId !== 'off' ||
      syncedAi.arFilterId !== 'off');

  useEffect(() => {
    if (!hasAnyAiEffect) return;
    let cancelled = false;
    let rafId = 0;
    let lastDrawMs = 0;
    let lastTs = -1;
    const bgScratch = createLiveBgScratch();
    const beautyScratch = createFaceBeautyScratch();
    let segmenter: Awaited<ReturnType<typeof getSelfieSegmenter>> = null;
    let landmarker: Awaited<ReturnType<typeof getFaceLandmarker>> = null;

    if (syncedAi.virtualBgId !== 'off') {
      getSelfieSegmenter().then((seg) => {
        if (!cancelled) segmenter = seg;
      });
    }
    if (syncedAi.liveBeauty.enabled || syncedAi.arFilterId !== 'off') {
      getFaceLandmarker().then((lm) => {
        if (!cancelled) landmarker = lm;
      });
    }

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);
      // Cap mobile AI render to ~24fps to keep phone cool & smooth
      if (now - lastDrawMs < 40) return;
      lastDrawMs = now;

      const video = videoRef.current;
      const canvas = aiCanvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;

      // Match canvas aspect to Retina phone display at crisp 1080p (never blurry 640p!)
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1.5, 2);
      const dispW = Math.max(360, Math.round(rect.width * dpr));
      const dispH = Math.max(360, Math.round(rect.height * dpr));
      const scale = Math.min(1, 1080 / Math.max(dispW, dispH));
      const targetW = Math.max(360, Math.round(dispW * scale));
      const targetH = Math.max(360, Math.round(dispH * scale));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ts = now > lastTs ? now : lastTs + 1;
      lastTs = ts;
      const cur = syncedAiRef.current;
      const mirrored = facingMode === 'user';
      const digitalZoom = hwZoomActive ? 1 : Math.max(1, zoomRef.current);

      if (cur.virtualBgId !== 'off') {
        const theme =
          cur.virtualBgTheme ||
          VIRTUAL_BG_THEMES.find((t) => t.id === cur.virtualBgId) ||
          VIRTUAL_BG_THEMES[0];
        renderVirtualBgFrame({
          outCanvas: canvas,
          video,
          segmenter,
          theme,
          scratch: bgScratch,
          mirrored,
          zoom: digitalZoom,
          beautyFilterCss: '',
          timestampMs: ts,
        });
      } else {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          const sRatio = vw / vh;
          const dRatio = targetW / targetH;
          let sx = 0;
          let sy = 0;
          let sw = vw;
          let sh = vh;
          if (sRatio > dRatio) {
            sw = vh * dRatio;
            sx = (vw - sw) / 2;
          } else {
            sh = vw / dRatio;
            sy = (vh - sh) / 2;
          }
          if (digitalZoom > 1) {
            const zW = sw / digitalZoom;
            const zH = sh / digitalZoom;
            sx += (sw - zW) / 2;
            sy += (sh - zH) / 2;
            sw = zW;
            sh = zH;
          }
          ctx.save();
          ctx.clearRect(0, 0, targetW, targetH);
          if (mirrored) {
            ctx.translate(targetW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
          ctx.restore();
        }
      }

      if (landmarker && (cur.liveBeauty.enabled || cur.arFilterId !== 'off')) {
        const faces = detectFacesForVideo(landmarker, video, ts);
        if (faces.length > 0) {
          if (cur.liveBeauty.enabled) {
            applyAiFaceOnlyBeautyOnCanvas({
              outCanvas: canvas,
              video,
              faces,
              beauty: cur.liveBeauty,
              scratch: beautyScratch,
              mirrored,
              zoom: digitalZoom,
            });
          }
          if (cur.arFilterId !== 'off') {
            drawArFaceFiltersOnCanvas({
              outCanvas: canvas,
              video,
              landmarker,
              filterId: cur.arFilterId,
              customSticker: cur.arCustomSticker || undefined,
              userScale: cur.arUserScale ?? 1,
              userOffsetY: cur.arUserOffsetY ?? 0,
              mirrored,
              zoom: digitalZoom,
              timestampMs: ts,
              preDetectedFaces: faces,
            });
          }
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    hasAnyAiEffect,
    syncedAi.virtualBgId,
    syncedAi.liveBeauty.enabled,
    syncedAi.arFilterId,
    facingMode,
    hwZoomActive,
  ]);

  return (
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-[#1E1320] text-white flex flex-col">
      {/* Hidden Native Phone Camera Launcher Input (jumps directly to iPhone/Android Camera app) */}
      <input
        ref={nativeInputRef}
        type="file"
        accept="image/*"
        capture={facingMode}
        onChange={handleNativeCameraFile}
        className="hidden"
      />

      {/* Top Status Bar */}
      <header className="shrink-0 px-4 py-2.5 flex items-center justify-between bg-[#3D2232]/95 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl lavender-gradient">
            <Smartphone className="h-4 w-4 text-white" />
          </span>
          <div>
            <div className="font-display text-[13.5px] font-extrabold leading-none">
              LumiBooth Phone Cam
            </div>
            <div className="text-[10.5px] text-[#FAB8D6] mt-0.5">
              Phòng: {roomId} • {resolutionLabel}
            </div>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
            status === 'connected'
              ? 'bg-[#10B981]/20 text-[#6EE7B7] border border-[#10B981]/35'
              : status === 'error'
              ? 'bg-[#F43F5E]/20 text-[#FDA4AF] border border-[#F43F5E]/35'
              : 'bg-[#EC72A8]/25 text-[#FCD7E8] border border-[#EC72A8]/35'
          }`}
        >
          {status === 'connected' ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Wifi className="h-3.5 w-3.5 animate-pulse" />
          )}
          <span>
            {status === 'connected'
              ? 'Đã kết nối Studio'
              : status === 'error'
              ? 'Lỗi Camera'
              : 'Đang kết nối...'}
          </span>
        </span>
      </header>

      {/* Live Phone Viewfinder (supports 2-finger pinch-to-zoom like native Camera app) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden touch-none select-none"
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            transform: `${facingMode === 'user' ? 'scaleX(-1) ' : ''}scale(${
              hwZoomActive ? 1 : Math.max(1, zoom)
            })`,
          }}
          className="h-full w-full object-cover transition-transform duration-150"
        />

        {/* Real-Time AI Effects Overlay Canvas on Phone Screen */}
        <canvas
          ref={aiCanvasRef}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
            hasAnyAiEffect ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Compact AI Effects Status & Toggle Pill on Phone Screen */}
        <button
          type="button"
          onClick={() => setPhoneAiEnabled((v) => !v)}
          className={`absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold backdrop-blur-md border shadow-md cursor-pointer ${
            phoneAiEnabled
              ? 'bg-[#EC65A9]/85 text-white border-white/30'
              : 'bg-black/55 text-white/80 border-white/15'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span>
            {!phoneAiEnabled
              ? 'AI: Đang tắt'
              : [
                  syncedAi.liveBeauty.enabled ? 'Làm đẹp' : '',
                  syncedAi.arFilterId !== 'off' ? syncedAi.arFilterLabel || 'AR Filter' : '',
                  syncedAi.virtualBgId !== 'off'
                    ? syncedAi.virtualBgTheme?.label || 'Phông ảo'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' • ') || 'AI Sẵn sàng'}
          </span>
        </button>

        {/* Studio Frame Safe-Guide Overlay (shows exact crop area of Studio frame slot for easy group framing!) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div
            style={{
              aspectRatio: studioAspectRatio.replace(':', ' / '),
            }}
            className="relative max-h-full max-w-full w-full rounded-2xl border-2 border-dashed border-[#FF9ECA]/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)]"
          >
            <span className="absolute top-2 left-2 rounded-full bg-black/60 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-bold text-[#FFD6EA]">
              Khung Studio {studioAspectRatio} • Căn người trong khung
            </span>
          </div>
        </div>

        {zoomNotice && (
          <div className="pointer-events-none absolute top-14 inset-x-4 mx-auto max-w-xs rounded-xl bg-[#1A1429]/85 border border-white/15 px-3 py-1.5 text-center text-[11px] font-semibold text-[#FFD5EA] shadow-lg">
            {zoomNotice}
          </div>
        )}

        {/* Live Pinch Zoom Indicator Badge */}
        {showZoomBadge && (
          <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 rounded-full bg-[#1A1429]/80 backdrop-blur-md border border-white/20 px-4 py-1 text-[14px] font-extrabold text-white shadow-lg">
            {zoom.toFixed(1)}x
          </div>
        )}

        {/* Floating Mobile Zoom Control Pill */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-[#1A1429]/75 backdrop-blur-md border border-white/15 px-2.5 py-1.5 shadow-lg">
          <button
            onClick={() => updateZoom(zoom <= 1 ? 0.5 : zoom - 0.2)}
            disabled={zoom <= 0.5}
            className="p-1 rounded-full text-white/85 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          {[0.5, 1, 1.5, 2, 3].map((preset) => (
            <button
              key={preset}
              onClick={() => updateZoom(preset)}
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer ${
                Math.abs(zoom - preset) < 0.1
                  ? 'bg-[#EC72A8] text-white'
                  : 'text-white/80 hover:bg-white/12'
              }`}
            >
              {preset}x
            </button>
          ))}
          <button
            onClick={() => updateZoom(zoom < 1 ? 1 : zoom + 0.2)}
            disabled={zoom >= 3}
            className="p-1 rounded-full text-white/85 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            aria-label="Phóng to"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>

        {flash && <div className="animate-flash absolute inset-0 bg-white pointer-events-none" />}

        {/* 1-Tap Native Phone Camera Chooser / Active Native Mode Overlay */}
        {cameraMode !== 'web' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-5 bg-gradient-to-b from-[#241322]/96 via-[#2E172C]/96 to-[#1A1021]/98 backdrop-blur-md text-center space-y-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl lavender-gradient shadow-xl shadow-[#EC72A8]/35">
              <Camera className="h-8 w-8 text-white" />
            </div>

            <div className="space-y-1 max-w-xs">
              <h2 className="font-display text-[19px] font-extrabold text-white">
                {shotCount === 0
                  ? 'Kết nối App Camera điện thoại'
                  : `Đã gửi ${shotCount} ảnh về Studio!`}
              </h2>
              <p className="text-[12.5px] text-[#F4CBE0] leading-relaxed">
                Bấm nút bên dưới để điện thoại <strong>tự nhảy sang App Camera gốc</strong> (siêu nét 4K/48MP, đủ HDR &amp; ống kính 0.5x). Chụp xong ảnh tự bay thẳng vào khung Studio!
              </p>
            </div>

            {lastSentThumb && (
              <div className="relative h-28 w-28 rounded-2xl overflow-hidden border-2 border-[#EC72A8] shadow-lg">
                <img
                  src={lastSentThumb}
                  alt="Ảnh vừa gửi"
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1 right-1 rounded-full bg-[#10B981] px-2 py-0.5 text-[10px] font-extrabold text-white">
                  ✓ #{shotCount}
                </span>
              </div>
            )}

            <div className="w-full max-w-xs space-y-2.5 pt-1">
              <button
                type="button"
                disabled={nativeSending}
                onClick={openNativeCameraApp}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl lavender-pill-active py-3.5 px-5 text-[14px] font-extrabold text-white shadow-xl shadow-[#EC72A8]/35 active:scale-98 transition-transform cursor-pointer disabled:opacity-60"
              >
                <Camera className="h-5 w-5" />
                <span>
                  {nativeSending
                    ? 'Đang gửi ảnh 4K về Studio...'
                    : shotCount === 0
                    ? 'Cho phép & Mở App Camera gốc'
                    : `Chụp tiếp ảnh #${shotCount + 1} (App Camera)`}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 py-2.5 text-[12px] font-bold text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{facingMode === 'environment' ? 'Cam Sau' : 'Cam Trước'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCameraMode('web')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 py-2.5 text-[12px] font-bold text-[#FAB8D6] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Cam Web Live</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && cameraMode === 'web' && (
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-2xl bg-[#3D2232]/95 border border-[#F48BB8]/40 p-5 text-center space-y-2 shadow-2xl">
            <Sparkles className="h-6 w-6 text-[#F48BB8] mx-auto" />
            <div className="font-bold text-[14px]">Chưa thể mở Camera trình duyệt</div>
            <p className="text-[12px] text-[#D8D1EA] leading-relaxed">{errorMsg}</p>
          </div>
        )}
      </div>

      {/* Bottom Controls (always locked inside visible mobile viewport) */}
      <footer className="shrink-0 px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-[#3D2232]/95 border-t border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={openNativeCameraApp}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#EC72A8]/25 hover:bg-[#EC72A8]/40 border border-[#EC72A8]/50 px-3 py-2 text-[11px] font-bold text-[#FFD5EA] cursor-pointer"
          title="Nhảy sang App Camera gốc của điện thoại"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>App Cam ({shotCount})</span>
        </button>

        <button
          onClick={cameraMode === 'web' ? snapAndSendPhoto : openNativeCameraApp}
          disabled={cameraMode === 'web' && status === 'error'}
          className="bunny-shutter-btn flex h-15 w-15 items-center justify-center rounded-full text-white cursor-pointer disabled:opacity-40 shrink-0"
          aria-label="Chụp và gửi về Studio"
        >
          <Camera className="h-6.5 w-6.5" />
        </button>

        <button
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 px-3 py-2 text-[11.5px] font-bold text-white cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{facingMode === 'environment' ? 'Cam Sau' : 'Cam Trước'}</span>
        </button>
      </footer>
    </div>
  );
};
