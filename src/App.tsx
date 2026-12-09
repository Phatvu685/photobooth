import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { CameraPreview } from './components/CameraPreview';
import { PhotoGallery } from './components/PhotoGallery';
import { FramePickerCard, RightPanel } from './components/RightPanel';
import { StudioAiWidget } from './components/StudioAiWidget';
import { LiveFramePreview } from './components/LiveFramePreview';
import { PhotostripModal } from './components/modals/PhotostripModal';
import { QrShareModal } from './components/modals/QrShareModal';
import { CameraBridgeModal, type VideoQualityPreset } from './components/modals/CameraBridgeModal';
import { AuthModal, type StudioUser } from './components/modals/AuthModal';
import { SecondaryViews } from './components/SecondaryViews';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { PhoneCameraPage } from './components/PhoneCameraPage';
import { ShareDownloadPage } from './components/ShareDownloadPage';
import { BookingModal } from './components/home/BookingModal';
import {
  CAMERA_DEVICES,
  createSampleStudioPhoto,
  FRAME_TEMPLATES,
  STUDIO_SESSIONS,
  STYLE_PRESETS,
} from './data/studioData';
import type {
  AspectRatio,
  CapturedPhoto,
  CaptureMode,
  CountdownSeconds,
  FrameTemplate,
  NavItemId,
  PhotoCount,
  PhotostripLayout,
  StylePresetId,
} from './types/studio';
import { renderPhotostripDataUrl, triggerDownload } from './utils/photostrip';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { saveFrameTemplateCloud } from './services/backend';
import {
  buildLiveBeautyCssFilter,
  LIVE_BEAUTY_PRESETS,
  type LiveBeautyConfig,
} from './utils/aiPhotoFx';
import {
  createLiveBgScratch,
  getSelfieSegmenter,
  renderVirtualBgFrame,
  VIRTUAL_BG_THEMES,
  type VirtualBgId,
} from './utils/liveVirtualBg';
import {
  applyAiFaceOnlyBeautyOnCanvas,
  createFaceBeautyScratch,
  detectFacesForVideo,
  drawArFaceFiltersOnCanvas,
  getFaceLandmarker,
  type ArFaceFilterId,
} from './utils/liveArFaceFilter';
import { loadAiConfig } from './data/aiConfigStore';
import {
  loadUserVault,
  saveUserVault,
  type SavedPhotostrip,
} from './data/userVaultStore';
import {
  boostSdpBitrate,
  connectPhoneRoom,
  RTC_CONFIG,
  type PhoneBridgeSignal,
  type PhoneRoomConnection,
} from './services/phoneRealtime';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getTemplateSlotAspectRatio(tpl: FrameTemplate | undefined): AspectRatio {
  if (!tpl) return '4:3';
  const slot = tpl.slots?.[0];
  let frameW = 600;
  let frameH = 1800;
  if (tpl.dimensions) {
    const m = /(\d+)\s*[×xX]\s*(\d+)/.exec(tpl.dimensions);
    if (m) {
      frameW = Number(m[1]) || frameW;
      frameH = Number(m[2]) || frameH;
    }
  } else if (tpl.aspectRatioLabel) {
    const m = /(\d+)\s*:\s*(\d+)/.exec(tpl.aspectRatioLabel);
    if (m) {
      frameW = Number(m[1]) || 1;
      frameH = Number(m[2]) || 3;
    }
  }
  const slotW = (slot?.w || 0.85) * frameW;
  const slotH = (slot?.h || 0.22) * frameH;
  const ratio = slotW / Math.max(1, slotH);
  if (ratio < 0.66) return '9:16';
  if (ratio < 0.88) return '3:4';
  if (ratio < 1.16) return '1:1';
  if (ratio < 1.55) return '4:3';
  return '16:9';
}

export function App() {
  // Dedicated Mobile Phone Camera Route (/phone-camera?room=XXX)
  const isPhoneCameraRoute = window.location.pathname.startsWith('/phone-camera');
  const phoneRouteRoomId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || 'LB-STUDIO';
  }, []);

  // Dedicated QR Auto-Download Album Route (/?share=LB-XXXXX)
  const shareAlbumId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('share') || '').trim();
  }, []);

  // Standalone Admin Portal Route (/admin) & Auth State
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    window.location.pathname.startsWith('/admin')
  );
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('lumibooth_admin_auth') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPopState = () => {
      setIsAdminRoute(window.location.pathname.startsWith('/admin'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToAdmin = useCallback(() => {
    if (!window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/admin');
    }
    setIsAdminRoute(true);
  }, []);

  const navigateToStudio = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
    setActiveNav('studio');
  }, []);

  const handleAdminLoginSuccess = useCallback(() => {
    try {
      sessionStorage.setItem('lumibooth_admin_auth', '1');
    } catch {
      // ignore storage errors
    }
    setIsAdminAuthenticated(true);
  }, []);

  const handleAdminLogout = useCallback(() => {
    try {
      sessionStorage.removeItem('lumibooth_admin_auth');
    } catch {
      // ignore
    }
    setIsAdminAuthenticated(false);
  }, []);

  // Navigation & UI chrome (starts on Redesigned Commercial Homepage)
  const [activeNav, setActiveNav] = useState<NavItemId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [sessionName, setSessionName] = useState('Phiên chụp mới • LumiBooth');

  // Device & Live View state
  const [activeDeviceId, setActiveDeviceId] = useState(CAMERA_DEVICES[0].id);
  const [isLiveView, setIsLiveView] = useState(true);
  const [useRealWebcam, setUseRealWebcam] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [activeWebcamStream, setActiveWebcamStream] = useState<MediaStream | null>(null);
  const [virtualBgId, setVirtualBgId] = useState<VirtualBgId>('off');
  const [virtualBgLoading, setVirtualBgLoading] = useState(false);
  const [arFilterId, setArFilterId] = useState<ArFaceFilterId>('off');
  const [arFilterLoading, setArFilterLoading] = useState(false);
  const [arUserScale, setArUserScale] = useState(1);
  const [arUserOffsetY, setArUserOffsetY] = useState(0);
  const arUserTuneRef = useRef({ scale: 1, offsetY: 0 });
  arUserTuneRef.current = { scale: arUserScale, offsetY: arUserOffsetY };
  const virtualBgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [virtualBgStream, setVirtualBgStream] = useState<MediaStream | null>(null);

  // Method 1: Real USB / Virtual Camera (Camo Studio, Iriun, DroidCam, Laptop Webcam)
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState<string>('');
  const [videoQuality, setVideoQuality] = useState<VideoQualityPreset>('4k');
  const [cameraZoom, setCameraZoom] = useState<number>(1);
  const [liveBeauty, setLiveBeauty] = useState<LiveBeautyConfig>(LIVE_BEAUTY_PRESETS.korean);

  // Method 2: Direct Phone Camera via QR + WebRTC (persist roomId in sessionStorage so refresh keeps pairing)
  const [phoneRoomId] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem('lumibooth_phone_room');
      if (saved) return saved;
      const next = `LB-${Math.floor(1000 + Math.random() * 9000)}`;
      sessionStorage.setItem('lumibooth_phone_room', next);
      return next;
    } catch {
      return `LB-${Math.floor(1000 + Math.random() * 9000)}`;
    }
  });
  const [phoneConnected, setPhoneConnected] = useState(false);
  const [phoneLastConnectedAt, setPhoneLastConnectedAt] = useState(0);
  const [phoneDeviceLabel, setPhoneDeviceLabel] = useState('Camera Điện thoại');
  const [usePhoneCamera, setUsePhoneCamera] = useState(false);
  const [phonePreviewUrl, setPhonePreviewUrl] = useState<string | null>(null);
  const phonePreviewUrlRef = useRef<string | null>(null);
  const phoneStreamRef = useRef<MediaStream | null>(null);
  const phonePcRef = useRef<RTCPeerConnection | null>(null);
  const phoneRoomConnRef = useRef<PhoneRoomConnection | null>(null);

  // Method 3: Universal Hot Folder (D:\LumiBooth_Inbox) for iPhone & Android (Any Camera App)
  const [hotFolderEnabled, setHotFolderEnabled] = useState(true);
  const [hotFolderPath, setHotFolderPath] = useState('D:\\LumiBooth_Inbox');
  const [hotFolderImportedCount, setHotFolderImportedCount] = useState(0);

  // Studio Settings state (persists custom saved templates in localStorage)
  const [templates, setTemplates] = useState<FrameTemplate[]>(() => {
    try {
      const saved = localStorage.getItem('lumibooth_custom_templates');
      if (saved) {
        const parsed = JSON.parse(saved) as FrameTemplate[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return [...parsed, ...FRAME_TEMPLATES];
        }
      }
    } catch {
      // ignore storage errors
    }
    return FRAME_TEMPLATES;
  });

  useEffect(() => {
    try {
      const customOnly = templates.filter((t) => t.isCustom);
      localStorage.setItem('lumibooth_custom_templates', JSON.stringify(customOnly));
    } catch {
      // ignore storage quota errors
    }
  }, [templates]);

  // Keep built-in FRAME_TEMPLATES synced on HMR without losing custom templates
  useEffect(() => {
    setTemplates((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const missingBuiltIns = FRAME_TEMPLATES.filter((t) => !existingIds.has(t.id));
      if (missingBuiltIns.length === 0) return prev;
      const customOnly = prev.filter((t) => t.isCustom);
      return [...customOnly, ...FRAME_TEMPLATES];
    });
  }, []);
  const [selectedLayout, setSelectedLayout] = useState<PhotostripLayout>('4-cut');
  const [activeTemplateId, setActiveTemplateId] = useState(FRAME_TEMPLATES[0].id);
  const [activeStyleId, setActiveStyleId] = useState<StylePresetId>('modern-luxury');
  const [photoCount, setPhotoCount] = useState<PhotoCount>(4);
  const [countdownSeconds, setCountdownSeconds] = useState<CountdownSeconds>(3);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(() =>
    getTemplateSlotAspectRatio(FRAME_TEMPLATES[0])
  );
  const [captureMode] = useState<CaptureMode>('auto');

  // Capture sequence state (starts empty — only real captured/imported photos)
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [currentShotIndex, setCurrentShotIndex] = useState(0);
  const [totalShotsPlanned, setTotalShotsPlanned] = useState(4);
  const [retakingSlotIndex, setRetakingSlotIndex] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const sampleVariantCounter = useRef(4);

  // Modals
  const [stripModalOpen, setStripModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [bridgeModalOpen, setBridgeModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [pendingStudioRedirect, setPendingStudioRedirect] = useState(false);
  const [currentUser, setCurrentUser] = useState<StudioUser | null>(() => {
    try {
      const saved = localStorage.getItem('lumibooth_studio_user');
      if (saved) return JSON.parse(saved) as StudioUser;
    } catch {
      // ignore
    }
    return null;
  });

  // Per-Account Personal Vault:
  // - userGallery: raw unframed photos captured by THIS account (Thư viện)
  // - userCollections: composed Photostrips saved by THIS account (Bộ sưu tập)
  const [userGallery, setUserGallery] = useState<CapturedPhoto[]>([]);
  const [userCollections, setUserCollections] = useState<SavedPhotostrip[]>([]);
  const [vaultOwnerEmail, setVaultOwnerEmail] = useState<string>('');

  useEffect(() => {
    const email = currentUser?.email?.trim().toLowerCase() || '';
    if (!email) {
      setVaultOwnerEmail('');
      setUserGallery([]);
      setUserCollections([]);
      setPhotos([]);
      return;
    }
    let cancelled = false;
    loadUserVault(email).then((vault) => {
      if (cancelled) return;
      setUserGallery(vault.gallery);
      setUserCollections(vault.collections);
      setVaultOwnerEmail(email);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.email]);

  useEffect(() => {
    const email = currentUser?.email?.trim().toLowerCase() || '';
    if (!email || vaultOwnerEmail !== email) return;
    void saveUserVault(email, userGallery, userCollections);
  }, [currentUser?.email, vaultOwnerEmail, userGallery, userCollections]);

  const appendToUserGallery = useCallback((newShots: CapturedPhoto[]) => {
    if (newShots.length === 0) return;
    setUserGallery((prev) => {
      const existing = new Set(prev.map((p) => p.id));
      const fresh = newShots.filter((s) => !existing.has(s.id));
      if (fresh.length === 0) return prev;
      return [...fresh, ...prev].slice(0, 80);
    });
  }, []);

  const handleAuthSuccess = useCallback(
    (user: StudioUser) => {
      setCurrentUser(user);
      setAuthNotice(null);
      try {
        localStorage.setItem('lumibooth_studio_user', JSON.stringify(user));
      } catch {
        // ignore
      }
      if (pendingStudioRedirect) {
        setPendingStudioRedirect(false);
        setActiveNav('studio');
      }
    },
    [pendingStudioRedirect]
  );

  const handleLogoutUser = useCallback(() => {
    setCurrentUser(null);
    setPendingStudioRedirect(false);
    setActiveNav((prev) => (prev === 'studio' ? 'home' : prev));
    try {
      localStorage.removeItem('lumibooth_studio_user');
    } catch {
      // ignore
    }
    if (supabase && isSupabaseConfigured) {
      supabase.auth.signOut().catch(() => {});
    }
  }, []);

  // Sync Supabase Auth session (including Google OAuth redirects)
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) return;
      const email = session.user.email || '';
      const fullName =
        (session.user.user_metadata?.full_name as string) ||
        (session.user.user_metadata?.name as string) ||
        email.split('@')[0] ||
        'Thành viên LumiBooth';
      const parts = fullName.trim().split(/\s+/).filter(Boolean);
      const initials =
        parts.length >= 2
          ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
          : fullName.slice(0, 2).toUpperCase();
      const userObj: StudioUser = {
        name: fullName,
        email,
        studioName:
          session.user.app_metadata?.provider === 'google'
            ? 'Tài khoản Google'
            : (session.user.user_metadata?.studio_name as string) || 'Thành viên LumiBooth',
        initials,
        provider: session.user.app_metadata?.provider === 'google' ? 'google' : 'email',
      };
      setCurrentUser(userObj);
      try {
        localStorage.setItem('lumibooth_studio_user', JSON.stringify(userObj));
      } catch {
        // ignore
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Gate Studio access behind Login / Register / Google Sign-In
  const handleEnterStudio = useCallback(() => {
    if (!currentUser) {
      setPendingStudioRedirect(true);
      setAuthNotice('Vui lòng đăng nhập, đăng ký hoặc dùng tài khoản Google để vào phòng chụp Studio!');
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    setActiveNav('studio');
  }, [currentUser]);

  const handleSelectNav = useCallback(
    (nav: NavItemId) => {
      if (nav === 'studio') {
        handleEnterStudio();
        return;
      }
      setActiveNav(nav);
    },
    [handleEnterStudio]
  );

  const activeDevice = useMemo(
    () => CAMERA_DEVICES.find((d) => d.id === activeDeviceId) ?? CAMERA_DEVICES[0],
    [activeDeviceId]
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) ?? templates[0],
    [templates, activeTemplateId]
  );

  const saveStripToUserCollection = useCallback(
    (stripUrl: string, captionOverride?: string) => {
      if (!stripUrl) return;
      const sig = `${activeTemplate.id}|${photos.map((p) => p.id).join(',')}|${captionOverride || ''}`;
      const now = new Date();
      const createdAt = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')} • ${now.toLocaleDateString('vi-VN')}`;

      setUserCollections((prev) => {
        if (prev[0]?.signature === sig) {
          return prev;
        }
        const entry: SavedPhotostrip = {
          id: `strip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dataUrl: stripUrl,
          templateId: activeTemplate.id,
          templateName: activeTemplate.name,
          layout: activeTemplate.layout,
          photoCount: photos.length,
          caption: captionOverride || activeTemplate.subtitle || sessionName,
          createdAt,
          signature: sig,
        };
        return [entry, ...prev].slice(0, 60);
      });
    },
    [activeTemplate, photos, sessionName]
  );

  // Auto-sync Camera Live aspect ratio to the active Frame's exact slot aspect ratio
  // so Camera Live, Right Frame Slot, and Captured Photostrip have 100% identical framing!
  useEffect(() => {
    setAspectRatio(getTemplateSlotAspectRatio(activeTemplate));
  }, [activeTemplate.id]);

  // Keep connected Phone Camera's safe-frame guide AND live AI effects synced with Studio!
  useEffect(() => {
    if (!phoneRoomConnRef.current) return;
    const aiCfg = loadAiConfig();
    const bgTheme =
      virtualBgId !== 'off'
        ? aiCfg.virtualBgs.find((t) => t.id === virtualBgId) ||
          VIRTUAL_BG_THEMES.find((t) => t.id === virtualBgId) ||
          null
        : null;
    const arRec =
      arFilterId !== 'off' ? aiCfg.arFilters.find((f) => f.id === arFilterId) || null : null;

    phoneRoomConnRef.current
      .send('studio-meta', {
        aspectRatio,
        liveBeauty,
        virtualBgId,
        virtualBgTheme: bgTheme
          ? {
              id: bgTheme.id,
              label: bgTheme.label,
              emoji: bgTheme.emoji,
              imageUrl: bgTheme.imageUrl,
              ambientColor: bgTheme.ambientColor,
              ambientAlpha: bgTheme.ambientAlpha,
              bgBlurPx: bgTheme.bgBlurPx,
            }
          : null,
        arFilterId,
        arFilterLabel: arRec?.label || '',
        arUserScale,
        arUserOffsetY,
        arCustomSticker: arRec?.customImageUrl
          ? {
              imageUrl: arRec.customImageUrl,
              anchor: arRec.customAnchor,
              scale: arRec.customScale,
            }
          : null,
      })
      .catch(() => {});
  }, [aspectRatio, liveBeauty, virtualBgId, arFilterId, arUserScale, arUserOffsetY, phoneConnected]);

  const activeStyle = useMemo(
    () => STYLE_PRESETS.find((s) => s.id === activeStyleId) ?? STYLE_PRESETS[0],
    [activeStyleId]
  );

  // Sync layout -> default template of that layout + sync photoCount to template's slot count
  const handleSelectTemplateById = useCallback(
    (templateId: string) => {
      setActiveTemplateId(templateId);
      const match = templates.find((t) => t.id === templateId);
      if (match) {
        const slotCount = match.slots && match.slots.length > 0 ? match.slots.length : match.cuts;
        const clamped = Math.min(6, Math.max(1, slotCount)) as PhotoCount;
        setPhotoCount(clamped);
      }
    },
    [templates]
  );

  const handleSelectLayout = useCallback(
    (layout: PhotostripLayout) => {
      setSelectedLayout(layout);
      const firstMatch = templates.find((t) => t.layout === layout);
      if (firstMatch) handleSelectTemplateById(firstMatch.id);
    },
    [templates, handleSelectTemplateById]
  );

  const handleUploadCustomFrame = useCallback((newTpl: FrameTemplate) => {
    setTemplates((prev) => [newTpl, ...prev]);
    setSelectedLayout(newTpl.layout);
    setActiveTemplateId(newTpl.id);
    const slotCount = newTpl.slots && newTpl.slots.length > 0 ? newTpl.slots.length : newTpl.cuts;
    setPhotoCount(Math.min(6, Math.max(1, slotCount)) as PhotoCount);
    void saveFrameTemplateCloud(newTpl);
  }, []);

  const handleUpdateFrame = useCallback((updatedTpl: FrameTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === updatedTpl.id ? updatedTpl : t)));
    if (activeTemplateId === updatedTpl.id) {
      setSelectedLayout(updatedTpl.layout);
      const slotCount =
        updatedTpl.slots && updatedTpl.slots.length > 0 ? updatedTpl.slots.length : updatedTpl.cuts;
      setPhotoCount(Math.min(6, Math.max(1, slotCount)) as PhotoCount);
    }
    void saveFrameTemplateCloud(updatedTpl);
  }, [activeTemplateId]);

  const handleDeleteFrame = useCallback(
    (id: string) => {
      setTemplates((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((t) => t.id !== id);
        if (activeTemplateId === id && next.length > 0) {
          setActiveTemplateId(next[0].id);
          setSelectedLayout(next[0].layout);
        }
        return next;
      });
    },
    [activeTemplateId]
  );

  const handleResetDefaultFrames = useCallback(() => {
    setTemplates(FRAME_TEMPLATES);
    setSelectedLayout(FRAME_TEMPLATES[0].layout);
    setActiveTemplateId(FRAME_TEMPLATES[0].id);
  }, []);

  // Enumerate real browser video input devices (Camo, Iriun, DroidCam, USB, Webcam)
  const enumerateRealVideoDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const list = await navigator.mediaDevices.enumerateDevices();
    const cams = list.filter((d) => d.kind === 'videoinput');
    setVideoDevices(cams);
    setSelectedVideoDeviceId((prev) => {
      if (prev && cams.some((c) => c.deviceId === prev)) return prev;
      return cams[0]?.deviceId || '';
    });
    return cams;
  }, []);

  const handleRefreshVideoDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    let cams = await enumerateRealVideoDevices();
    const hasLabels = cams.some((c) => c.label && c.label.trim().length > 0);
    if (!hasLabels && navigator.mediaDevices.getUserMedia) {
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        tempStream.getTracks().forEach((t) => t.stop());
        cams = await enumerateRealVideoDevices();
      } catch {
        // user declined permission
      }
    }
    return;
  }, [enumerateRealVideoDevices]);

  useEffect(() => {
    if (isPhoneCameraRoute) return;
    enumerateRealVideoDevices();
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const onChange = () => {
      enumerateRealVideoDevices();
    };
    md.addEventListener('devicechange', onChange);
    return () => md.removeEventListener('devicechange', onChange);
  }, [enumerateRealVideoDevices, isPhoneCameraRoute]);

  const handleSelectRealCamera = useCallback((deviceId: string) => {
    setSelectedVideoDeviceId(deviceId);
    setUsePhoneCamera(false);
    setUseRealWebcam(true);
    setIsLiveView(true);
  }, []);

  const handleChangeCameraZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.round(Math.min(3, Math.max(0.5, nextZoom)) * 10) / 10;
      setCameraZoom(clamped);

      // Apply hardware zoom if local webcam supports it
      const track = streamRef.current?.getVideoTracks()?.[0];
      if (track && typeof track.getCapabilities === 'function') {
        try {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            zoom?: { min: number; max: number };
          };
          if (caps.zoom) {
            const hwZoom = Math.min(caps.zoom.max, Math.max(caps.zoom.min, clamped));
            track
              .applyConstraints({ advanced: [{ zoom: hwZoom } as MediaTrackConstraintSet] })
              .catch(() => {
                // fallback to digital zoom
              });
          }
        } catch {
          // ignore
        }
      }

      // Also sync zoom level to connected Phone Camera
      if (phoneConnected) {
        fetch(`/api/phone-bridge/signal?room=${encodeURIComponent(phoneRoomId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'host', type: 'set-zoom', payload: { zoom: clamped } }),
        }).catch(() => {
          // ignore
        });
      }
    },
    [phoneConnected, phoneRoomId]
  );

  const postHostSignal = useCallback(
    async (type: PhoneBridgeSignal['type'], payload: unknown = null) => {
      if (phoneRoomConnRef.current) {
        await phoneRoomConnRef.current.send(type, payload);
      }
    },
    []
  );

  const handleDisconnectPhone = useCallback(() => {
    if (phonePcRef.current) {
      phonePcRef.current.close();
      phonePcRef.current = null;
    }
    if (phoneStreamRef.current) {
      phoneStreamRef.current.getTracks().forEach((t) => t.stop());
      phoneStreamRef.current = null;
    }
    setPhoneConnected(false);
    setUsePhoneCamera(false);
    if (phonePreviewUrlRef.current) {
      URL.revokeObjectURL(phonePreviewUrlRef.current);
      phonePreviewUrlRef.current = null;
    }
    setPhonePreviewUrl(null);
  }, []);

  // Load Hot Folder initial config from server
  useEffect(() => {
    if (isPhoneCameraRoute) return;
    fetch('/api/hotfolder/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { folderPath?: string } | null) => {
        if (data?.folderPath) setHotFolderPath(data.folderPath);
      })
      .catch(() => {
        // ignore
      });
  }, [isPhoneCameraRoute]);

  const handleChangeHotFolderPath = useCallback(async (nextPath: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/hotfolder/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderPath: nextPath }),
      });
      const data = (await res.json()) as { ok?: boolean; folderPath?: string };
      if (res.ok && data.ok && data.folderPath) {
        setHotFolderPath(data.folderPath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  // Poll Hot Folder (D:\LumiBooth_Inbox) for newly synced photos from iPhone / Android
  useEffect(() => {
    if (isPhoneCameraRoute || !hotFolderEnabled) return;

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch('/api/hotfolder/poll');
        if (!res.ok) return;
        const data = (await res.json()) as {
          newFiles?: { name: string; url: string; mtimeMs: number }[];
        };
        const incoming = data.newFiles || [];
        if (incoming.length === 0) return;

        const now = new Date();
        const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;

        const newPhotos: CapturedPhoto[] = incoming.map((file, idx) => ({
          id: `hf-${Math.floor(file.mtimeMs)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          dataUrl: file.url,
          timestamp,
          styleId: activeStyleId,
          aspectRatio,
          label: 'Hot Folder',
        }));

        setFlashActive(true);
        setTimeout(() => setFlashActive(false), 320);
        setHotFolderImportedCount((c) => c + newPhotos.length);
        setPhotos((prev) => [...newPhotos.reverse(), ...prev].slice(0, Math.max(photoCount, 6)));
        appendToUserGallery(newPhotos);
      } catch {
        // ignore transient poll errors
      }
    }, 1200);

    return () => window.clearInterval(timer);
  }, [isPhoneCameraRoute, hotFolderEnabled, activeStyleId, aspectRatio, photoCount]);

  // Keep latest studio metadata in a ref so changing aspectRatio / photoCount / style NEVER disconnects Phone Realtime!
  const studioMetaRef = useRef({ activeStyleId, aspectRatio, photoCount });
  studioMetaRef.current = { activeStyleId, aspectRatio, photoCount };
  const captureSingleFrameRef = useRef<(() => CapturedPhoto) | null>(null);

  // Subscribe to Supabase Realtime + WebRTC signaling & captured photos from Phone Camera (/phone-camera?room=XXX)
  // Works on BOTH localhost AND Vercel production with zero PC/Phone app installation!
  useEffect(() => {
    if (isPhoneCameraRoute) return;

    const conn = connectPhoneRoom(phoneRoomId, 'host', async (msg) => {
      if (msg.type === 'hello' && msg.payload) {
        setPhoneConnected(true);
        setPhoneLastConnectedAt(Date.now());
        const p = msg.payload as { deviceLabel?: string };
        if (p.deviceLabel) setPhoneDeviceLabel(p.deviceLabel);
      } else if (msg.type === 'preview-frame' && msg.payload) {
        const p = msg.payload as { dataUrl?: string; deviceLabel?: string };
        if (p.dataUrl) {
          setPhoneConnected((prev) => {
            if (!prev) setPhoneLastConnectedAt(Date.now());
            return true;
          });
          setPhonePreviewUrl(p.dataUrl);
          if (p.deviceLabel) setPhoneDeviceLabel(p.deviceLabel);
        }
      } else if (msg.type === 'offer' && msg.payload) {
        setPhoneConnected(true);
        setPhoneLastConnectedAt(Date.now());
        const offerPayload = msg.payload as {
          sdp: RTCSessionDescriptionInit;
          deviceLabel?: string;
        };
        if (phonePcRef.current) {
          phonePcRef.current.close();
        }
        const pc = new RTCPeerConnection(RTC_CONFIG);
        phonePcRef.current = pc;

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            void conn.send('ice', ev.candidate.toJSON());
          }
        };

        pc.ontrack = (ev) => {
          const remoteStream = ev.streams[0];
          if (remoteStream) {
            phoneStreamRef.current = remoteStream;
            setActiveWebcamStream(remoteStream);
            setPhoneConnected(true);
            setPhoneLastConnectedAt(Date.now());
            setUsePhoneCamera(true);
            setUseRealWebcam(true);
            setIsLiveView(true);
            if (videoRef.current) {
              videoRef.current.srcObject = remoteStream;
              videoRef.current.play().catch(() => {});
            }
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') {
            setUsePhoneCamera(false);
          }
        };

        if (offerPayload.deviceLabel) {
          setPhoneDeviceLabel(offerPayload.deviceLabel);
        }

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offerPayload.sdp));
          const answer = await pc.createAnswer();
          const boostedAnswer: RTCSessionDescriptionInit = {
            type: answer.type,
            sdp: answer.sdp ? boostSdpBitrate(answer.sdp, 8000) : answer.sdp,
          };
          await pc.setLocalDescription(boostedAnswer);
          await conn.send('answer', boostedAnswer);
        } catch {
          // ignore race condition
        }
      } else if (msg.type === 'ice' && phonePcRef.current && msg.payload) {
        try {
          await phonePcRef.current.addIceCandidate(
            new RTCIceCandidate(msg.payload as RTCIceCandidateInit)
          );
        } catch {
          // ignore stale ice
        }
      } else if (msg.type === 'photo-captured' && msg.payload) {
        setPhoneConnected(true);
        const photoPayload = msg.payload as {
          shotUid?: string;
          photoUrl?: string;
          dataUrl?: string;
          triggerHostSnap?: boolean;
        };
        const { activeStyleId: curStyle, aspectRatio: curRatio, photoCount: curCount } =
          studioMetaRef.current;

        const appendIncomingShot = (shot: CapturedPhoto) => {
          setFlashActive(true);
          setTimeout(() => setFlashActive(false), 380);
          setPhotos((prev) => {
            if (prev.length >= curCount) {
              return [shot];
            }
            return [...prev, shot];
          });
          appendToUserGallery([shot]);
        };

        // 1. If Studio has live AI overlays on a live WebRTC feed, capture directly from Full HD+ AI Canvas
        if (
          photoPayload.triggerHostSnap &&
          captureSingleFrameRef.current &&
          videoRef.current &&
          videoRef.current.readyState >= 2 &&
          videoRef.current.videoWidth > 0
        ) {
          const snapped = captureSingleFrameRef.current();
          if (snapped?.dataUrl) {
            appendIncomingShot({
              ...snapped,
              id: photoPayload.shotUid || snapped.id,
            });
            return;
          }
        }

        // 2. Otherwise immediately show the instant snapshot (or 2K photoUrl) directly from Phone!
        const finalUrl = photoPayload.photoUrl || photoPayload.dataUrl;
        if (finalUrl) {
          const now = new Date();
          const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
            now.getMinutes()
          ).padStart(2, '0')}`;
          const incoming: CapturedPhoto = {
            id: photoPayload.shotUid || `phone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: finalUrl,
            timestamp,
            styleId: curStyle,
            aspectRatio: curRatio,
            label: photoPayload.photoUrl ? 'Ảnh Điện thoại 2K HD' : 'Ảnh Điện thoại',
          };
          appendIncomingShot(incoming);
        }
      } else if (msg.type === 'photo-upgrade' && msg.payload) {
        // Silent background upgrade from instant preview snapshot -> crisp 2K HD cloud photo!
        const up = msg.payload as { shotUid?: string; photoUrl?: string };
        if (up.shotUid && up.photoUrl) {
          setPhotos((prev) =>
            prev.map((p) => (p.id === up.shotUid ? { ...p, dataUrl: up.photoUrl!, label: 'Ảnh Điện thoại 2K HD' } : p))
          );
          setUserGallery((prev) =>
            prev.map((p) => (p.id === up.shotUid ? { ...p, dataUrl: up.photoUrl!, label: 'Ảnh Điện thoại 2K HD' } : p))
          );
        }
      }
    });

    phoneRoomConnRef.current = conn;
    // Ping room so an already-open phone immediately re-sends its WebRTC offer
    void conn.send('hello', { hostReady: true });

    return () => {
      conn.close();
      if (phoneRoomConnRef.current === conn) phoneRoomConnRef.current = null;
    };
  }, [isPhoneCameraRoute, phoneRoomId]);

  // Attach Phone WebRTC stream to videoRef whenever Phone Camera mode is active or aspectRatio changes
  useEffect(() => {
    if (usePhoneCamera && phoneConnected && isLiveView && phoneStreamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== phoneStreamRef.current) {
        videoRef.current.srcObject = phoneStreamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [usePhoneCamera, phoneConnected, isLiveView, aspectRatio]);

  // Poll Phone Live Preview frames so Desktop Studio ALWAYS shows live phone camera feed
  // immediately when the phone turns on its camera (even over 4G or isolated Wi-Fi).
  useEffect(() => {
    if (isPhoneCameraRoute || !isLiveView) return;

    let cancelled = false;
    let timerId: number | null = null;
    let lastFrameTs = '';

    const fetchPreview = async () => {
      if (cancelled) return;
      // If WebRTC video stream is already live and playing, skip HTTP preview polling
      const webrtcLive =
        usePhoneCamera &&
        phoneStreamRef.current &&
        videoRef.current &&
        videoRef.current.readyState >= 2;

      if (webrtcLive) {
        if (phonePreviewUrlRef.current) {
          URL.revokeObjectURL(phonePreviewUrlRef.current);
          phonePreviewUrlRef.current = null;
          setPhonePreviewUrl(null);
        }
        timerId = window.setTimeout(fetchPreview, 800);
        return;
      }

      let nextDelay = 900;
      try {
        const res = await fetch(
          `/api/phone-bridge/preview?room=${encodeURIComponent(phoneRoomId)}&t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (cancelled) return;
        if (res.status === 200) {
          const ts = res.headers.get('X-Frame-Ts') || '';
          setPhoneConnected(true);
          if (ts !== lastFrameTs) {
            lastFrameTs = ts;
            const blob = await res.blob();
            if (!cancelled && blob.size > 100) {
              const objUrl = URL.createObjectURL(blob);
              if (phonePreviewUrlRef.current) {
                URL.revokeObjectURL(phonePreviewUrlRef.current);
              }
              phonePreviewUrlRef.current = objUrl;
              setPhonePreviewUrl(objUrl);
            }
          }
          nextDelay = 200;
        } else {
          if (phonePreviewUrlRef.current) {
            URL.revokeObjectURL(phonePreviewUrlRef.current);
            phonePreviewUrlRef.current = null;
            setPhonePreviewUrl(null);
          }
          nextDelay = 950;
        }
      } catch {
        nextDelay = 1200;
      }

      if (!cancelled) {
        timerId = window.setTimeout(fetchPreview, nextDelay);
      }
    };

    fetchPreview();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isPhoneCameraRoute, isLiveView, phoneRoomId, usePhoneCamera]);

  // Manage real webcam / USB / Virtual Camera stream (Method 1)
  useEffect(() => {
    if (isPhoneCameraRoute || !useRealWebcam || usePhoneCamera || !isLiveView) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    setWebcamError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Trình duyệt không hỗ trợ Webcam, đang dùng Studio Live Demo.');
      setUseRealWebcam(false);
      return;
    }

    const resMap: Record<VideoQualityPreset, { width: number; height: number }> = {
      '720p': { width: 1280, height: 720 },
      '1080p': { width: 1920, height: 1080 },
      '4k': { width: 3840, height: 2160 },
    };
    const targetRes = resMap[videoQuality];
    const videoConstraint: MediaTrackConstraints = {
      width: { ideal: targetRes.width },
      height: { ideal: targetRes.height },
      ...(selectedVideoDeviceId ? { deviceId: { exact: selectedVideoDeviceId } } : {}),
    };

    navigator.mediaDevices
      .getUserMedia({ video: videoConstraint, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setActiveWebcamStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        enumerateRealVideoDevices();
      })
      .catch(() => {
        if (!cancelled) {
          setWebcamError('Chưa cấp quyền Webcam hoặc thiết bị đang bận — đang giữ chế độ Studio Live Demo.');
          setUseRealWebcam(false);
          setActiveWebcamStream(null);
          setTimeout(() => setWebcamError(null), 4000);
        }
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setActiveWebcamStream(null);
    };
  }, [
    isPhoneCameraRoute,
    useRealWebcam,
    usePhoneCamera,
    isLiveView,
    selectedVideoDeviceId,
    videoQuality,
    enumerateRealVideoDevices,
  ]);

  // Keep liveBeauty in a ref so dragging sliders updates Face-Only Beauty at 60fps without restarting the AI canvas loop
  const liveBeautyRef = useRef<LiveBeautyConfig>(liveBeauty);
  useEffect(() => {
    liveBeautyRef.current = liveBeauty;
  }, [liveBeauty]);

  // Unified Real-Time MediaPipe AI Canvas Loop (Face-Only Beauty + Virtual Background + TikTok AR Face Filters!)
  const isLiveAiCanvasActive =
    useRealWebcam &&
    isLiveView &&
    (virtualBgId !== 'off' || arFilterId !== 'off' || liveBeauty.enabled);

  useEffect(() => {
    if (!isLiveAiCanvasActive) {
      setVirtualBgStream(null);
      setVirtualBgLoading(false);
      setArFilterLoading(false);
      return;
    }

    const aiCfg = loadAiConfig();
    const theme =
      aiCfg.virtualBgs.find((t) => t.id === virtualBgId) ||
      VIRTUAL_BG_THEMES.find((t) => t.id === virtualBgId) ||
      VIRTUAL_BG_THEMES[0];
    const customArRec = aiCfg.arFilters.find((f) => f.id === arFilterId && f.customImageUrl);
    const customSticker = customArRec?.customImageUrl
      ? {
          imageUrl: customArRec.customImageUrl,
          anchor: customArRec.customAnchor,
          scale: customArRec.customScale,
        }
      : undefined;
    const scratch = createLiveBgScratch();
    const beautyScratch = createFaceBeautyScratch();
    let cancelled = false;
    let rafId = 0;
    let segmenter: Awaited<ReturnType<typeof getSelfieSegmenter>> = null;
    let landmarker: Awaited<ReturnType<typeof getFaceLandmarker>> = null;
    let lastTs = -1;

    if (virtualBgId !== 'off') {
      setVirtualBgLoading(true);
      getSelfieSegmenter().then((seg) => {
        if (cancelled) return;
        segmenter = seg;
        setVirtualBgLoading(false);
      });
    } else {
      setVirtualBgLoading(false);
    }

    const needsFaceLandmarker = arFilterId !== 'off' || liveBeauty.enabled;
    if (needsFaceLandmarker) {
      if (arFilterId !== 'off') setArFilterLoading(true);
      getFaceLandmarker().then((lm) => {
        if (cancelled) return;
        landmarker = lm;
        setArFilterLoading(false);
      });
    } else {
      setArFilterLoading(false);
    }

    const outCanvas = virtualBgCanvasRef.current;
    if (outCanvas) {
      const ratioMap: Record<AspectRatio, [number, number]> = {
        '1:1': [1440, 1440],
        '3:4': [1440, 1920],
        '4:3': [1920, 1440],
        '16:9': [1920, 1080],
        '9:16': [1080, 1920],
      };
      const [cw, ch] = ratioMap[aspectRatio];
      outCanvas.width = cw;
      outCanvas.height = ch;
      try {
        const stream = outCanvas.captureStream(30);
        setVirtualBgStream(stream);
      } catch {
        setVirtualBgStream(null);
      }
    }

    // Only apply studio color style to full frame — Beauty is applied STRICTLY to detected face(s)!
    const styleCssOnly = activeStyle.cssFilter.trim();

    const tick = (now: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = virtualBgCanvasRef.current;
      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        const ts = now > lastTs ? now : lastTs + 1;
        lastTs = ts;
        const mirrored = !usePhoneCamera;

        if (virtualBgId !== 'off') {
          renderVirtualBgFrame({
            outCanvas: canvas,
            video,
            segmenter,
            theme,
            scratch,
            mirrored,
            zoom: cameraZoom,
            beautyFilterCss: styleCssOnly,
            timestampMs: ts,
          });
        } else {
          // Draw real webcam feed cleanly (background stays 100% original!)
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const outW = canvas.width;
            const outH = canvas.height;
            const sRatio = vw / vh;
            const dRatio = outW / outH;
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
            if (cameraZoom > 1) {
              const zW = sw / cameraZoom;
              const zH = sh / cameraZoom;
              sx += (sw - zW) / 2;
              sy += (sh - zH) / 2;
              sw = zW;
              sh = zH;
            }
            ctx.save();
            ctx.clearRect(0, 0, outW, outH);
            if (mirrored) {
              ctx.translate(outW, 0);
              ctx.scale(-1, 1);
            }
            ctx.filter = styleCssOnly || 'none';
            ctx.drawImage(video, sx, sy, sw, sh, 0, 0, outW, outH);
            ctx.restore();
          }
        }

        const curBeauty = liveBeautyRef.current;
        if (landmarker && (curBeauty.enabled || arFilterId !== 'off')) {
          const faces = detectFacesForVideo(landmarker, video, ts);
          if (faces.length > 0) {
            if (curBeauty.enabled) {
              applyAiFaceOnlyBeautyOnCanvas({
                outCanvas: canvas,
                video,
                faces,
                beauty: curBeauty,
                scratch: beautyScratch,
                mirrored,
                zoom: cameraZoom,
              });
            }
            if (arFilterId !== 'off') {
              drawArFaceFiltersOnCanvas({
                outCanvas: canvas,
                video,
                landmarker,
                filterId: arFilterId,
                customSticker,
                userScale: arUserTuneRef.current.scale,
                userOffsetY: arUserTuneRef.current.offsetY,
                mirrored,
                zoom: cameraZoom,
                timestampMs: ts,
                preDetectedFaces: faces,
              });
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    isLiveAiCanvasActive,
    virtualBgId,
    arFilterId,
    liveBeauty.enabled,
    aspectRatio,
    activeStyle.cssFilter,
    cameraZoom,
    usePhoneCamera,
  ]);

  // Capture a single frame from either real webcam (with live AI Face-Only Beauty / virtual bg / AR filter) or demo studio generator
  const captureSingleFrame = useCallback((): CapturedPhoto => {
    let dataUrl = '';

    // If Live AI Canvas (Face-Only Beauty, Virtual Background, or AR Face Filter) is active, capture directly from composited canvas!
    if (
      useRealWebcam &&
      (virtualBgId !== 'off' || arFilterId !== 'off' || liveBeauty.enabled) &&
      virtualBgCanvasRef.current &&
      virtualBgCanvasRef.current.width > 0
    ) {
      dataUrl = virtualBgCanvasRef.current.toDataURL('image/png');
    }

    if (!dataUrl && useRealWebcam && videoRef.current && videoRef.current.readyState >= 2) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const maxDim = Math.min(3840, Math.max(1280, video.videoWidth || 1920));
      const ratioMap: Record<AspectRatio, [number, number]> = {
        '1:1': [1, 1],
        '3:4': [3, 4],
        '4:3': [4, 3],
        '16:9': [16, 9],
        '9:16': [9, 16],
      };
      const [rw, rh] = ratioMap[aspectRatio];
      if (rw >= rh) {
        canvas.width = maxDim;
        canvas.height = Math.round((maxDim * rh) / rw);
      } else {
        canvas.height = maxDim;
        canvas.width = Math.round((maxDim * rw) / rh);
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const beautyFilter = buildLiveBeautyCssFilter(liveBeauty);
        ctx.filter = `${activeStyle.cssFilter}${beautyFilter ? ` ${beautyFilter}` : ''}`;
        // Center-crop video to target ratio + apply cameraZoom
        const vRatio = video.videoWidth / video.videoHeight;
        const cRatio = canvas.width / canvas.height;
        let sx = 0;
        let sy = 0;
        let sw = video.videoWidth;
        let sh = video.videoHeight;
        if (vRatio > cRatio) {
          sw = video.videoHeight * cRatio;
          sx = (video.videoWidth - sw) / 2;
        } else {
          sh = video.videoWidth / cRatio;
          sy = (video.videoHeight - sh) / 2;
        }
        if (cameraZoom > 1) {
          const zW = sw / cameraZoom;
          const zH = sh / cameraZoom;
          sx += (sw - zW) / 2;
          sy += (sh - zH) / 2;
          sw = zW;
          sh = zH;
        }
        ctx.save();
        if (!usePhoneCamera) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        // Bake real-time Korean skin-smoothing & rosy glow directly into the captured photo
        if (liveBeauty.enabled && liveBeauty.skinSmooth > 0) {
          const blurCanvas = document.createElement('canvas');
          blurCanvas.width = canvas.width;
          blurCanvas.height = canvas.height;
          const bCtx = blurCanvas.getContext('2d');
          if (bCtx) {
            bCtx.filter = `blur(${Math.max(4, Math.round(canvas.width * 0.007))}px) brightness(1.05)`;
            bCtx.drawImage(canvas, 0, 0);
            ctx.save();
            ctx.filter = 'none';
            ctx.globalAlpha = Math.min(0.42, liveBeauty.skinSmooth * 0.72);
            ctx.globalCompositeOperation = 'screen';
            ctx.drawImage(blurCanvas, 0, 0);
            ctx.restore();
          }
        }
        if (liveBeauty.enabled && liveBeauty.warmth > 0) {
          ctx.save();
          ctx.filter = 'none';
          ctx.globalCompositeOperation = 'soft-light';
          ctx.globalAlpha = Math.min(0.35, liveBeauty.warmth * 2.2);
          const grad = ctx.createRadialGradient(
            canvas.width * 0.5,
            canvas.height * 0.4,
            canvas.width * 0.1,
            canvas.width * 0.5,
            canvas.height * 0.5,
            canvas.width * 0.75
          );
          grad.addColorStop(0, '#FFF1F7');
          grad.addColorStop(1, '#FFD5E8');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }
        dataUrl = canvas.toDataURL('image/png');
      }
    }

    if (!dataUrl) {
      const variant = sampleVariantCounter.current++;
      dataUrl = createSampleStudioPhoto(variant);
    }

    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    return {
      id: `shot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      timestamp,
      styleId: activeStyleId,
      aspectRatio,
      label: usePhoneCamera ? 'Ảnh Điện thoại' : `Ảnh Studio`,
    };
  }, [
    useRealWebcam,
    usePhoneCamera,
    cameraZoom,
    aspectRatio,
    activeStyle.cssFilter,
    activeStyleId,
    liveBeauty,
    virtualBgId,
    arFilterId,
  ]);

  const captureLiveSnapshotForAi = useCallback((): string | null => {
    if (useRealWebcam && videoRef.current && videoRef.current.videoWidth > 0) {
      const v = videoRef.current;
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = Math.round((480 * v.videoHeight) / v.videoWidth);
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.8);
      }
    }
    return phonePreviewUrl || null;
  }, [useRealWebcam, phonePreviewUrl]);

  captureSingleFrameRef.current = captureSingleFrame;

  const triggerShutterFlash = useCallback(() => {
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 430);
  }, []);

  const runCountdown = useCallback(async (seconds: number) => {
    if (seconds <= 0) return;
    for (let s = seconds; s >= 1; s--) {
      setCountdownValue(s);
      await sleep(850);
    }
    setCountdownValue(null);
  }, []);

  // Main Capture Flow (requires logged-in user account so photos save privately to that account!)
  const handleStartCapture = useCallback(async () => {
    if (!currentUser) {
      setAuthNotice(
        'Vui lòng đăng nhập hoặc đăng ký tài khoản riêng trước khi chụp để lưu ảnh vào Thư viện & Bộ sưu tập của bạn!'
      );
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (isCapturing || !isLiveView) return;
    setIsCapturing(true);
    setRetakingSlotIndex(null);

    const shotsToTake = captureMode === 'manual' ? 1 : photoCount;
    setTotalShotsPlanned(shotsToTake);

    const capturedBatch: CapturedPhoto[] = [];

    for (let i = 0; i < shotsToTake; i++) {
      setCurrentShotIndex(i + 1);
      const waitSec = captureMode === 'burst' ? Math.min(1, countdownSeconds) : countdownSeconds;
      await runCountdown(waitSec);
      triggerShutterFlash();
      if (phonePreviewUrl && !useRealWebcam) {
        // Trigger full-HD capture directly on the connected phone
        await postHostSignal('capture-request', { shot: i + 1 });
        await sleep(600);
        continue;
      }
      const shot = captureSingleFrame();
      capturedBatch.push(shot);
      appendToUserGallery([shot]);

      if (captureMode === 'manual') {
        setPhotos((prev) => [shot, ...prev].slice(0, photoCount));
      } else {
        setPhotos([...capturedBatch]);
      }

      if (i < shotsToTake - 1) {
        await sleep(captureMode === 'burst' ? 350 : 650);
      }
    }

    setIsCapturing(false);
    setCurrentShotIndex(0);
  }, [
    currentUser,
    isCapturing,
    isLiveView,
    captureMode,
    photoCount,
    countdownSeconds,
    runCountdown,
    triggerShutterFlash,
    captureSingleFrame,
    phonePreviewUrl,
    useRealWebcam,
    postHostSignal,
    appendToUserGallery,
  ]);

  // Retake a specific slot
  const handleRetakePhoto = useCallback(
    async (slotIndex: number) => {
      if (!currentUser) {
        setAuthNotice('Vui lòng đăng nhập hoặc đăng ký tài khoản riêng trước khi chụp lại!');
        setAuthModalMode('login');
        setAuthModalOpen(true);
        return;
      }
      if (isCapturing || !isLiveView) return;
      setIsCapturing(true);
      setRetakingSlotIndex(slotIndex);
      setTotalShotsPlanned(1);
      setCurrentShotIndex(1);

      await runCountdown(countdownSeconds);
      triggerShutterFlash();
      const newShot = captureSingleFrame();
      appendToUserGallery([newShot]);

      setPhotos((prev) => prev.map((item, idx) => (idx === slotIndex ? newShot : item)));

      setIsCapturing(false);
      setRetakingSlotIndex(null);
      setCurrentShotIndex(0);
    },
    [
      currentUser,
      isCapturing,
      isLiveView,
      countdownSeconds,
      runCountdown,
      triggerShutterFlash,
      captureSingleFrame,
      appendToUserGallery,
    ]
  );

  const handleDeletePhoto = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleDownloadLatest = useCallback(async () => {
    if (photos.length === 0) return;
    const stripUrl = await renderPhotostripDataUrl({
      photos,
      template: activeTemplate,
      style: activeStyle,
    });
    saveStripToUserCollection(stripUrl);
    triggerDownload(stripUrl, `LumiBooth-${activeTemplate.layout}-${Date.now()}.png`);
  }, [photos, activeTemplate, activeStyle, saveStripToUserCollection]);

  const handleSaveAndClearFrame = useCallback(async () => {
    if (photos.length === 0) return;
    const stripUrl = await renderPhotostripDataUrl({
      photos,
      template: activeTemplate,
      style: activeStyle,
    });
    if (stripUrl) {
      saveStripToUserCollection(stripUrl);
    }
    setPhotos([]);
  }, [photos, activeTemplate, activeStyle, saveStripToUserCollection]);

  // Dedicated QR Auto-Download Album Page (/?share=LB-XXXXX)
  if (shareAlbumId) {
    return <ShareDownloadPage shareId={shareAlbumId} />;
  }

  // Dedicated Mobile Phone Camera Page (/phone-camera?room=XXX)
  if (isPhoneCameraRoute) {
    return <PhoneCameraPage roomId={phoneRouteRoomId} />;
  }

  // Standalone Admin Portal (separate Dashboard behind Password Login Gate)
  if (isAdminRoute) {
    if (!isAdminAuthenticated) {
      return (
        <AdminLogin
          onSuccess={handleAdminLoginSuccess}
          onBackToStudio={navigateToStudio}
        />
      );
    }

    return (
      <>
        <AdminDashboard
          templates={templates}
          samplePhotos={photos}
          activeStyle={activeStyle}
          onUploadCustomFrame={handleUploadCustomFrame}
          onUpdateFrame={handleUpdateFrame}
          onDeleteFrame={handleDeleteFrame}
          onResetDefaultFrames={handleResetDefaultFrames}
          onPreviewFrame={(tpl) => {
            setSelectedLayout(tpl.layout);
            setActiveTemplateId(tpl.id);
            setStripModalOpen(true);
          }}
          onOpenQrModal={() => setQrModalOpen(true)}
          onGoStudio={navigateToStudio}
          onLogout={handleAdminLogout}
        />

        <PhotostripModal
          open={stripModalOpen}
          onClose={() => setStripModalOpen(false)}
          photos={photos}
          templates={templates}
          activeTemplate={activeTemplate}
          onSelectTemplate={setActiveTemplateId}
          selectedLayout={selectedLayout}
          onSelectLayout={handleSelectLayout}
          activeStyle={activeStyle}
          onOpenQrShare={() => setQrModalOpen(true)}
        />

        <QrShareModal
          open={qrModalOpen}
          onClose={() => setQrModalOpen(false)}
          sessionName={sessionName}
          photoCount={photos.length}
          photos={photos}
          activeTemplate={activeTemplate}
          activeStyle={activeStyle}
        />
      </>
    );
  }

  return (
    <div className="relative min-h-screen flex text-[#3D2232]">
      {/* Subtle Decorative Pastel Cloud Silhouettes along bottom edge */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-28 overflow-hidden z-0 opacity-70">
        <div className="absolute -bottom-14 left-6 h-32 w-64 rounded-full bg-white/80 blur-md" />
        <div className="absolute -bottom-16 left-44 h-28 w-52 rounded-full bg-[#FFF6FA]/85 blur-md" />
        <div className="absolute -bottom-14 right-12 h-32 w-72 rounded-full bg-white/80 blur-md" />
        <div className="absolute -bottom-16 right-56 h-28 w-48 rounded-full bg-[#FFF2F8]/85 blur-md" />
      </div>

      {/* Left Sidebar */}
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        capturedCount={photos.length}
      />

      {/* Right Main Shell */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <Header
          sessionName={sessionName}
          onChangeSessionName={setSessionName}
          activeDevice={activeDevice}
          isLive={isLiveView}
          onOpenBridgeModal={() => setBridgeModalOpen(true)}
          onOpenAdminPortal={navigateToAdmin}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenBookingModal={() => setBookingModalOpen(true)}
          currentUser={currentUser}
          onOpenAuthModal={(mode) => {
            setPendingStudioRedirect(false);
            setAuthNotice(null);
            setAuthModalMode(mode);
            setAuthModalOpen(true);
          }}
          onLogoutUser={handleLogoutUser}
        />

        <main className="flex-1 px-3 lg:px-4 pb-6 pt-2 max-w-[1880px] w-full mx-auto">
          {activeNav === 'studio' ? (
            <div className="flex flex-col xl:flex-row items-start gap-4">
              {/* Left Studio Column: AI Magic Lab + Live Auto-Fill Frame Preview */}
              <div className="w-full xl:w-[296px] 2xl:w-[312px] shrink-0 space-y-4 order-2 xl:order-1">
                <StudioAiWidget
                  photos={photos}
                  activeFrameName={activeTemplate.name}
                  liveBeauty={liveBeauty}
                  onChangeLiveBeauty={setLiveBeauty}
                  virtualBgId={virtualBgId}
                  onChangeVirtualBg={setVirtualBgId}
                  virtualBgLoading={virtualBgLoading}
                  arFilterId={arFilterId}
                  onChangeArFilter={(id) => {
                    setArFilterId(id);
                    setArUserScale(1);
                    setArUserOffsetY(0);
                  }}
                  arFilterLoading={arFilterLoading}
                  arUserScale={arUserScale}
                  arUserOffsetY={arUserOffsetY}
                  onChangeArUserScale={setArUserScale}
                  onChangeArUserOffsetY={setArUserOffsetY}
                  onCaptureLiveFrameForAi={captureLiveSnapshotForAi}
                  onUpdatePhoto={(id, nextDataUrl) =>
                    setPhotos((prev) =>
                      prev.map((p) => (p.id === id ? { ...p, dataUrl: nextDataUrl } : p))
                    )
                  }
                />

                <FramePickerCard
                  templates={templates}
                  selectedLayout={selectedLayout}
                  onSelectLayout={handleSelectLayout}
                  activeTemplateId={activeTemplateId}
                  onSelectTemplate={handleSelectTemplateById}
                  onViewAllFrames={() => setActiveNav('frames')}
                />
              </div>

              {/* Center Studio Area: Camera Live Preview + Photo Gallery */}
              <div className="flex-1 min-w-0 w-full space-y-4 order-1 xl:order-2">
                <CameraPreview
                  activeDevice={activeDevice}
                  isLiveView={isLiveView}
                  onToggleLiveView={() => setIsLiveView((v) => !v)}
                  aspectRatio={aspectRatio}
                  onChangeAspectRatio={setAspectRatio}
                  photoCount={photoCount}
                  onChangePhotoCount={setPhotoCount}
                  countdownSeconds={countdownSeconds}
                  onChangeCountdown={setCountdownSeconds}
                  styles={STYLE_PRESETS}
                  activeStyle={activeStyle}
                  onSelectStyle={setActiveStyleId}
                  activeTemplate={activeTemplate}
                  isCapturing={isCapturing}
                  countdownValue={countdownValue}
                  currentShotIndex={currentShotIndex}
                  totalShotsPlanned={totalShotsPlanned}
                  retakingSlotIndex={retakingSlotIndex}
                  flashActive={flashActive}
                  onStartCapture={handleStartCapture}
                  videoRef={videoRef}
                  useRealWebcam={useRealWebcam}
                  onToggleRealWebcam={() => setUseRealWebcam((v) => !v)}
                  webcamError={webcamError}
                  phonePreviewUrl={phonePreviewUrl}
                  phoneConnected={phoneConnected}
                  cameraZoom={cameraZoom}
                  onChangeCameraZoom={handleChangeCameraZoom}
                  liveBeauty={liveBeauty}
                  onToggleLiveBeauty={() =>
                    setLiveBeauty((prev) =>
                      prev.enabled ? LIVE_BEAUTY_PRESETS.off : LIVE_BEAUTY_PRESETS.korean
                    )
                  }
                  virtualBgCanvasRef={virtualBgCanvasRef}
                  isVirtualBgActive={isLiveAiCanvasActive}
                />

                <PhotoGallery
                  photos={photos}
                  targetCount={photoCount}
                  isCapturing={isCapturing}
                  onDeletePhoto={handleDeletePhoto}
                  onRetakePhoto={handleRetakePhoto}
                  onQuickAddShot={handleStartCapture}
                  onComposeStrip={() => setStripModalOpen(true)}
                  onDownloadLatest={handleDownloadLatest}
                  onOpenQrShare={() => setQrModalOpen(true)}
                />
              </div>

              {/* Right Panel: Studio Settings */}
              <div className="w-full xl:w-auto shrink-0 order-3">
              <RightPanel
                  devices={CAMERA_DEVICES}
                  activeDevice={activeDevice}
                  onSelectDevice={setActiveDeviceId}
                  isLiveView={isLiveView}
                  onToggleLiveView={() => setIsLiveView((v) => !v)}
                  onOpenBridgeModal={() => setBridgeModalOpen(true)}
                  useRealWebcam={useRealWebcam}
                  realCameraName={
                    videoDevices.find((d) => d.deviceId === selectedVideoDeviceId)?.label ||
                    videoDevices[0]?.label ||
                    'Camera thiết bị'
                  }
                  videoQualityLabel={videoQuality.toUpperCase()}
                  phoneConnected={phoneConnected}
                  phoneDeviceLabel={phoneDeviceLabel}
                  phoneRoomId={phoneRoomId}
                  templates={templates}
                  selectedLayout={selectedLayout}
                  onSelectLayout={handleSelectLayout}
                  activeTemplateId={activeTemplateId}
                  onSelectTemplate={handleSelectTemplateById}
                  onViewAllFrames={() => setActiveNav('frames')}
                  styles={STYLE_PRESETS}
                  activeStyleId={activeStyleId}
                  onSelectStyle={setActiveStyleId}
                  bottomSlot={
                    <LiveFramePreview
                      template={activeTemplate}
                      photos={photos}
                      activeStyle={activeStyle}
                      isCapturing={isCapturing}
                      retakingSlotIndex={retakingSlotIndex}
                      liveStream={
                        useRealWebcam
                          ? isLiveAiCanvasActive && virtualBgStream
                            ? virtualBgStream
                            : activeWebcamStream
                          : null
                      }
                      phonePreviewUrl={phonePreviewUrl}
                      isLiveView={isLiveView}
                      cameraZoom={cameraZoom}
                      liveBeauty={liveBeauty}
                      isVirtualBgActive={isLiveAiCanvasActive}
                      onRetakePhoto={handleRetakePhoto}
                      onOpenStripModal={() => setStripModalOpen(true)}
                      onDownloadLatest={handleDownloadLatest}
                      onOpenQrShare={() => setQrModalOpen(true)}
                      onClearPhotos={() => setPhotos([])}
                      onSaveAndClearFrame={handleSaveAndClearFrame}
                    />
                  }
              />
              </div>
            </div>
          ) : (
            <SecondaryViews
              activeNav={activeNav}
              onGoStudio={handleEnterStudio}
              onNavigate={handleSelectNav}
              onOpenBooking={() => setBookingModalOpen(true)}
              devices={CAMERA_DEVICES}
              activeDevice={activeDevice}
              onSelectDevice={setActiveDeviceId}
              onOpenBridgeModal={() => setBridgeModalOpen(true)}
              sessions={STUDIO_SESSIONS}
              onLoadSession={setSessionName}
              templates={templates}
              activeTemplateId={activeTemplateId}
              onApplyTemplate={(tpl: FrameTemplate) => {
                setSelectedLayout(tpl.layout);
                setActiveTemplateId(tpl.id);
              }}
              onUploadCustomFrame={handleUploadCustomFrame}
              styles={STYLE_PRESETS}
              activeStyleId={activeStyleId}
              onApplyStyle={setActiveStyleId}
              photos={photos}
              currentUser={currentUser}
              userGallery={userGallery}
              userCollections={userCollections}
              onOpenAuth={(mode = 'login') => {
                setAuthNotice(null);
                setAuthModalMode(mode);
                setAuthModalOpen(true);
              }}
              onDeleteGalleryPhoto={(id) =>
                setUserGallery((prev) => prev.filter((p) => p.id !== id))
              }
              onUseGalleryPhotoInStudio={(photo) => {
                setPhotos((prev) => [photo, ...prev.filter((p) => p.id !== photo.id)].slice(0, Math.max(photoCount, 6)));
                setActiveNav('studio');
              }}
              onDeleteCollectionStrip={(id) =>
                setUserCollections((prev) => prev.filter((s) => s.id !== id))
              }
              onOpenStripModal={() => setStripModalOpen(true)}
              onOpenQrModal={() => setQrModalOpen(true)}
              onDownloadPhoto={(p) => triggerDownload(p.dataUrl, `LumiBooth-${p.id}.png`)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <PhotostripModal
        open={stripModalOpen}
        onClose={() => setStripModalOpen(false)}
        photos={photos}
        templates={templates}
        activeTemplate={activeTemplate}
        onSelectTemplate={setActiveTemplateId}
        selectedLayout={selectedLayout}
        onSelectLayout={handleSelectLayout}
        activeStyle={activeStyle}
        onOpenQrShare={() => setQrModalOpen(true)}
        onSaveStripToCollection={(stripUrl, cap) => saveStripToUserCollection(stripUrl, cap)}
      />

      <QrShareModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        sessionName={sessionName}
        photoCount={photos.length}
        photos={photos}
        activeTemplate={activeTemplate}
        activeStyle={activeStyle}
        onStripGenerated={(stripUrl) => saveStripToUserCollection(stripUrl)}
      />

      <CameraBridgeModal
        open={bridgeModalOpen}
        onClose={() => setBridgeModalOpen(false)}
        devices={CAMERA_DEVICES}
        activeDevice={activeDevice}
        onSelectDevice={setActiveDeviceId}
        onTestCapture={handleStartCapture}
        videoDevices={videoDevices}
        selectedVideoDeviceId={selectedVideoDeviceId}
        videoQuality={videoQuality}
        useRealWebcam={useRealWebcam}
        onSelectRealCamera={handleSelectRealCamera}
        onChangeVideoQuality={setVideoQuality}
        onRefreshVideoDevices={handleRefreshVideoDevices}
        phoneRoomId={phoneRoomId}
        phoneConnected={phoneConnected}
        phoneLastConnectedAt={phoneLastConnectedAt}
        phoneDeviceLabel={phoneDeviceLabel}
        usePhoneCamera={usePhoneCamera}
        onActivatePhoneCamera={() => {
          setUsePhoneCamera(true);
          setUseRealWebcam(true);
          setIsLiveView(true);
        }}
        onDisconnectPhone={handleDisconnectPhone}
        hotFolderEnabled={hotFolderEnabled}
        onToggleHotFolder={setHotFolderEnabled}
        hotFolderPath={hotFolderPath}
        onChangeHotFolderPath={handleChangeHotFolderPath}
        hotFolderImportedCount={hotFolderImportedCount}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        notice={authNotice}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthNotice(null);
          setPendingStudioRedirect(false);
        }}
        onAuthSuccess={handleAuthSuccess}
      />

      <BookingModal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onGoStudio={handleEnterStudio}
      />
    </div>
  );
}

export default App;
