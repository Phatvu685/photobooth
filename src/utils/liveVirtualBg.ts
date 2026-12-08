import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

export type VirtualBgId = 'off' | 'noel' | 'tet' | 'pastel' | 'seoul' | 'party' | 'beach' | (string & {});

export interface VirtualBgTheme {
  id: string;
  label: string;
  emoji: string;
  imageUrl?: string;
  ambientColor: string;
  ambientAlpha: number;
  bgBlurPx: number;
}

export const VIRTUAL_BG_THEMES: VirtualBgTheme[] = [
  {
    id: 'off',
    label: 'Phông thật',
    emoji: '📷',
    ambientColor: '#FFFFFF',
    ambientAlpha: 0,
    bgBlurPx: 0,
  },
  {
    id: 'noel',
    label: 'Giáng Sinh Noel',
    emoji: '🎄',
    imageUrl: '/backgrounds/bg-noel.jpg',
    ambientColor: '#FFDCA8',
    ambientAlpha: 0.14,
    bgBlurPx: 1.5,
  },
  {
    id: 'tet',
    label: 'Tết Nguyên Đán',
    emoji: '🧧',
    imageUrl: '/backgrounds/bg-tet.jpg',
    ambientColor: '#FFE0B5',
    ambientAlpha: 0.14,
    bgBlurPx: 1.5,
  },
  {
    id: 'pastel',
    label: 'Phòng Pastel',
    emoji: '🌸',
    imageUrl: '/backgrounds/bg-pastel.jpg',
    ambientColor: '#FFE2F0',
    ambientAlpha: 0.11,
    bgBlurPx: 1,
  },
  {
    id: 'seoul',
    label: 'Cafe Seoul',
    emoji: '☕',
    imageUrl: '/backgrounds/bg-seoul.jpg',
    ambientColor: '#FCECD6',
    ambientAlpha: 0.12,
    bgBlurPx: 1.2,
  },
  {
    id: 'party',
    label: 'Tiệc & Sinh nhật',
    emoji: '🎂',
    imageUrl: '/backgrounds/bg-party.jpg',
    ambientColor: '#FCE0F2',
    ambientAlpha: 0.12,
    bgBlurPx: 1.2,
  },
  {
    id: 'beach',
    label: 'Biển Hoàng Hôn',
    emoji: '🌅',
    imageUrl: '/backgrounds/bg-beach.jpg',
    ambientColor: '#FFD9B8',
    ambientAlpha: 0.15,
    bgBlurPx: 1.6,
  },
];

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;

export function getSelfieSegmenter(): Promise<ImageSegmenter | null> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        const modelAssetPath =
          'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
        try {
          return await ImageSegmenter.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'GPU' },
            runningMode: 'VIDEO',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          });
        } catch {
          return await ImageSegmenter.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            runningMode: 'VIDEO',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          });
        }
      } catch {
        segmenterPromise = null;
        return null;
      }
    })();
  }
  return segmenterPromise;
}

const bgImageCache = new Map<string, HTMLImageElement>();

export function getCachedBgImage(url: string): HTMLImageElement | null {
  const cached = bgImageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  if (!cached) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    bgImageCache.set(url, img);
  }
  return null;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface LiveBgScratch {
  maskCanvas: HTMLCanvasElement;
  personCanvas: HTMLCanvasElement;
  maskImgData?: ImageData;
}

export function createLiveBgScratch(): LiveBgScratch {
  return {
    maskCanvas: document.createElement('canvas'),
    personCanvas: document.createElement('canvas'),
  };
}

/**
 * Draw cover-cropped image onto canvas
 */
function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  zoom = 1
) {
  const sRatio = srcW / srcH;
  const dRatio = dstW / dstH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (sRatio > dRatio) {
    sw = srcH * dRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dRatio;
    sy = (srcH - sh) / 2;
  }
  if (zoom > 1) {
    const zW = sw / zoom;
    const zH = sh / zoom;
    sx += (sw - zW) / 2;
    sy += (sh - zH) / 2;
    sw = zW;
    sh = zH;
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
}

/**
 * Composites 1 real-time frame:
 *  1. Soft DSLR-blurred themed background (Noel, Tet, Pastel, Seoul, Party, Beach)
 *  2. Smooth feathered AI-segmented person (hair-friendly smoothstep alpha + feather blur)
 *  3. Ambient lighting harmonization so skin & hair blend naturally into the scene
 */
export function renderVirtualBgFrame(params: {
  outCanvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  segmenter: ImageSegmenter | null;
  theme: VirtualBgTheme;
  scratch: LiveBgScratch;
  mirrored: boolean;
  zoom: number;
  beautyFilterCss: string;
  timestampMs: number;
}): void {
  const {
    outCanvas,
    video,
    segmenter,
    theme,
    scratch,
    mirrored,
    zoom,
    beautyFilterCss,
    timestampMs,
  } = params;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw === 0 || vh === 0) return;

  const outW = outCanvas.width;
  const outH = outCanvas.height;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return;

  const bgImg = theme.imageUrl ? getCachedBgImage(theme.imageUrl) : null;

  // 1. Draw Background with subtle optical bokeh blur
  ctx.save();
  ctx.clearRect(0, 0, outW, outH);
  if (bgImg) {
    ctx.filter = theme.bgBlurPx > 0 ? `blur(${theme.bgBlurPx}px)` : 'none';
    drawCover(ctx, bgImg, bgImg.naturalWidth, bgImg.naturalHeight, outW, outH, 1.03);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = '#FFEAF3';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.restore();

  // 2. Run MediaPipe Selfie Segmentation (smooth confidence mask 0..1)
  if (segmenter) {
    try {
      const result = segmenter.segmentForVideo(video, timestampMs);
      const mask = result.confidenceMasks?.[0];
      if (mask) {
        const mw = mask.width;
        const mh = mask.height;
        const floatData = mask.getAsFloat32Array();

        if (scratch.maskCanvas.width !== mw || scratch.maskCanvas.height !== mh) {
          scratch.maskCanvas.width = mw;
          scratch.maskCanvas.height = mh;
          scratch.maskImgData = undefined;
        }
        const mCtx = scratch.maskCanvas.getContext('2d');
        if (mCtx) {
          if (!scratch.maskImgData) {
            scratch.maskImgData = mCtx.createImageData(mw, mh);
          }
          const pixels = scratch.maskImgData.data;
          // MediaPipe selfie_segmenter confidence: index 0 is background OR foreground depending on version.
          // Check center pixel vs corner pixels to auto-detect polarity reliably!
          const centerVal = floatData[Math.floor(mh * 0.55) * mw + Math.floor(mw * 0.5)];
          const cornerAvg =
            (floatData[0] + floatData[mw - 1] + floatData[(mh - 1) * mw]) / 3;
          const personIsHigh = centerVal >= cornerAvg;

          for (let i = 0; i < floatData.length; i++) {
            const raw = personIsHigh ? floatData[i] : 1 - floatData[i];
            // Smoothstep for natural hair & shoulder feathering (no hard jagged cutout!)
            const alpha = Math.round(smoothstep(0.28, 0.72, raw) * 255);
            const p = i * 4;
            pixels[p] = 255;
            pixels[p + 1] = 255;
            pixels[p + 2] = 255;
            pixels[p + 3] = alpha;
          }
          mCtx.putImageData(scratch.maskImgData, 0, 0);
        }
        result.close();

        // 3. Draw person onto offscreen canvas, mask with feathered alpha, and harmonize lighting
        if (scratch.personCanvas.width !== outW || scratch.personCanvas.height !== outH) {
          scratch.personCanvas.width = outW;
          scratch.personCanvas.height = outH;
        }
        const pCtx = scratch.personCanvas.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, outW, outH);
          pCtx.save();
          if (mirrored) {
            pCtx.translate(outW, 0);
            pCtx.scale(-1, 1);
          }
          pCtx.filter = beautyFilterCss || 'none';
          drawCover(pCtx, video, vw, vh, outW, outH, zoom);
          pCtx.filter = 'none';

          // Apply soft feathered mask in matching mirror/crop space
          pCtx.globalCompositeOperation = 'destination-in';
          pCtx.filter = 'blur(2.5px)';
          drawCover(pCtx, scratch.maskCanvas as unknown as HTMLImageElement, mw, mh, outW, outH, zoom);
          pCtx.filter = 'none';
          pCtx.restore();

          // Subtle ambient color harmonization so person blends into Noel/Tet/Pastel/Beach scene
          if (theme.ambientAlpha > 0) {
            pCtx.save();
            pCtx.globalCompositeOperation = 'source-atop';
            pCtx.globalAlpha = theme.ambientAlpha;
            pCtx.fillStyle = theme.ambientColor;
            pCtx.fillRect(0, 0, outW, outH);
            pCtx.restore();
          }

          // Composite harmonized person onto the themed background
          ctx.drawImage(scratch.personCanvas, 0, 0);
          return;
        }
      }
      result.close();
    } catch {
      // Fallback below if frame skipped
    }
  }

  // Graceful fallback while MediaPipe WASM model is loading (~1-2s first time)
  ctx.save();
  if (mirrored) {
    ctx.translate(outW, 0);
    ctx.scale(-1, 1);
  }
  ctx.filter = beautyFilterCss || 'none';
  drawCover(ctx, video, vw, vh, outW, outH, zoom);
  ctx.restore();
}
