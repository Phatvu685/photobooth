export type NavItemId =
  | 'home'
  | 'studio'
  | 'devices'
  | 'collections'
  | 'frames'
  | 'filters'
  | 'gallery'
  | 'settings';

export type AspectRatio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16';
export type PhotoCount = 1 | 2 | 3 | 4 | 5 | 6;
export type CountdownSeconds = 0 | 3 | 5 | 10;
export type PhotostripLayout = '2-cut' | '3-cut' | '4-cut' | 'custom';
export type CaptureMode = 'auto' | 'manual' | 'burst';
export type StylePresetId = 'modern-luxury' | 'cute-pastel' | 'korean-studio' | 'dark-editorial';
export type ConnectionType = 'USB-C Tether' | 'Wi-Fi Direct' | 'Webcam nội bộ';

export interface CameraDevice {
  id: string;
  name: string;
  brand: string;
  connectionType: ConnectionType;
  status: 'ready' | 'live' | 'standby';
  battery: number;
  resolution: string;
  fps: number;
  bridgeVersion: string;
  latencyMs: number;
  wifiSignal: number;
}

export interface FrameSlotRect {
  id?: string;
  x: number; // normalized 0..1 relative to original canvas width
  y: number; // normalized 0..1 relative to original canvas height
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  rotation?: number; // degrees, e.g. -6 or +7
  order?: number; // 1-based shot order
  points?: { x: number; y: number }[]; // optional custom free-bent polygon vertices (normalized 0..1)
  confidence?: 'high' | 'suspected';
  seedPoint?: { x: number; y: number }; // normalized 0..1 seed for precision transparency flood-fill
}

export interface FrameTemplate {
  id: string;
  name: string;
  layout: PhotostripLayout;
  cuts: number;
  bgColor: string;
  accentColor: string;
  textColor: string;
  borderColor: string;
  badge: string;
  decorType: 'sparkle' | 'heart' | 'minimal' | 'ribbon' | 'editorial';
  subtitle: string;
  frameImageUrl?: string;
  originalImageUrl?: string;
  processedImageUrl?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  processedStatus?: 'unprocessed' | 'processed';
  slots?: FrameSlotRect[];
  aspectRatioLabel?: string;
  dimensions?: string;
  isCustom?: boolean;
}

export interface StylePreset {
  id: StylePresetId;
  name: string;
  description: string;
  tag: string;
  cssFilter: string;
  overlayGradient: string;
  swatches: [string, string, string];
  badgeBg: string;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  timestamp: string;
  styleId: StylePresetId;
  aspectRatio: AspectRatio;
  label: string;
}

export interface StudioSession {
  id: string;
  name: string;
  client: string;
  date: string;
  photoCount: number;
  stripCount: number;
  status: 'active' | 'completed';
}
