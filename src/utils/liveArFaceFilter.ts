import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { LiveBeautyConfig } from './aiPhotoFx';

export type FaceLandmarkPoint = { x: number; y: number; z?: number };

// MediaPipe FaceMesh exact face silhouette & feature protection contours
const FACE_OVAL_IDX = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
const LEFT_EYE_IDX = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const RIGHT_EYE_IDX = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const LIPS_IDX = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];

export interface FaceBeautyScratch {
  maskCanvas: HTMLCanvasElement;
  fxCanvas: HTMLCanvasElement;
}

export function createFaceBeautyScratch(): FaceBeautyScratch {
  return {
    maskCanvas: document.createElement('canvas'),
    fxCanvas: document.createElement('canvas'),
  };
}

export function detectFacesForVideo(
  landmarker: FaceLandmarker | null,
  video: HTMLVideoElement,
  timestampMs: number
): FaceLandmarkPoint[][] {
  if (!landmarker || video.videoWidth === 0 || video.videoHeight === 0) return [];
  try {
    const res = landmarker.detectForVideo(video, timestampMs);
    return res?.faceLandmarks || [];
  } catch {
    return [];
  }
}

function traceContour(
  ctx: CanvasRenderingContext2D,
  indices: number[],
  pt: (idx: number) => { x: number; y: number }
) {
  if (indices.length === 0) return;
  ctx.beginPath();
  const first = pt(indices[0]);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < indices.length; i++) {
    const p = pt(indices[i]);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

const LEFT_UNDER_EYE_IDX = [33, 7, 163, 144, 145, 153, 154, 155, 133];
const RIGHT_UNDER_EYE_IDX = [263, 249, 390, 373, 374, 380, 381, 382, 362];

/**
 * Fast localized V-line face slimming warp (inverse radial pinch on jaw/cheek contour ONLY).
 * Operates strictly on a tight cropped face bounding box (< 2ms/frame) so background stays untouched.
 */
function applyLocalJawSlimWarp(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  pt: (idx: number) => { x: number; y: number },
  strength: number
) {
  const pLeftEye = pt(33);
  const pRightEye = pt(263);
  const eyeDist = Math.hypot(pRightEye.x - pLeftEye.x, pRightEye.y - pLeftEye.y);
  if (eyeDist < 18) return;

  const nose = pt(1);
  const chin = pt(152);
  const midX = nose.x * 0.45 + chin.x * 0.55;
  const midY = nose.y * 0.4 + chin.y * 0.6;

  // 4 jaw/lower-cheek anchor points pulled gently inward toward facial midline
  const anchors = [
    { p: pt(234), w: 0.55 }, // left cheek edge
    { p: pt(172), w: 1.0 },  // left jaw angle
    { p: pt(150), w: 0.72 }, // left lower chin
    { p: pt(454), w: 0.55 }, // right cheek edge
    { p: pt(397), w: 1.0 },  // right jaw angle
    { p: pt(379), w: 0.72 }, // right lower chin
  ];

  const radius = eyeDist * 0.62;
  const r2 = radius * radius;
  const maxPull = Math.min(0.22, strength * 0.2);

  // Compute tight bounding box covering all warp circles
  let minX = outW;
  let minY = outH;
  let maxX = 0;
  let maxY = 0;
  for (const a of anchors) {
    if (a.p.x - radius < minX) minX = a.p.x - radius;
    if (a.p.y - radius < minY) minY = a.p.y - radius;
    if (a.p.x + radius > maxX) maxX = a.p.x + radius;
    if (a.p.y + radius > maxY) maxY = a.p.y + radius;
  }

  const bx = Math.max(0, Math.floor(minX));
  const by = Math.max(0, Math.floor(minY));
  const bw = Math.min(outW - bx, Math.ceil(maxX) - bx);
  const bh = Math.min(outH - by, Math.ceil(maxY) - by);
  if (bw < 16 || bh < 16) return;

  // Precompute local anchor vectors
  const warps = anchors.map((a) => {
    const cx = a.p.x - bx;
    const cy = a.p.y - by;
    const vx = (midX - a.p.x) * maxPull * a.w;
    const vy = (midY - a.p.y) * maxPull * a.w * 0.45;
    return { cx, cy, vx, vy };
  });

  const srcImg = ctx.getImageData(bx, by, bw, bh);
  const src = srcImg.data;
  const dstImg = ctx.createImageData(bw, bh);
  const dst = dstImg.data;

  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let sx = x;
      let sy = y;

      for (let k = 0; k < warps.length; k++) {
        const w = warps[k];
        const dx = x - w.cx;
        const dy = y - w.cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const f = 1 - d2 / r2;
          const falloff = f * f;
          // Inverse mapping: pull inward => sample outward
          sx -= w.vx * falloff;
          sy -= w.vy * falloff;
        }
      }

      // Clamp & fast bilinear sample
      const x0 = sx < 0 ? 0 : sx >= bw - 1 ? bw - 2 : sx | 0;
      const y0 = sy < 0 ? 0 : sy >= bh - 1 ? bh - 2 : sy | 0;
      const fx = sx < 0 ? 0 : sx >= bw - 1 ? 1 : sx - x0;
      const fy = sy < 0 ? 0 : sy >= bh - 1 ? 1 : sy - y0;

      const i00 = (y0 * bw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + bw * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const outIdx = (y * bw + x) * 4;
      dst[outIdx] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
      dst[outIdx + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
      dst[outIdx + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
      dst[outIdx + 3] = 255;
    }
  }

  ctx.putImageData(dstImg, bx, by);
}

/**
 * AI Face-Only Beauty: V-line face slimming + blemish/dark-circle concealer + skin smooth + brightening + cheek blush
 * STRICTLY inside the detected human face(s) while keeping eyes, lips, hair & background 100% sharp & untouched!
 */
export function applyAiFaceOnlyBeautyOnCanvas(params: {
  outCanvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  faces: FaceLandmarkPoint[][];
  beauty: LiveBeautyConfig;
  scratch: FaceBeautyScratch;
  mirrored: boolean;
  zoom: number;
}): void {
  const { outCanvas, video, faces, beauty, scratch, mirrored, zoom } = params;
  if (!beauty.enabled || beauty.preset === 'off' || faces.length === 0) return;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw === 0 || vh === 0) return;

  const outW = outCanvas.width;
  const outH = outCanvas.height;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const faceSlim = beauty.faceSlim ?? 0;
  const blemishConceal = beauty.blemishConceal ?? 0;

  // 0. Localized V-line Face Slimming (applied first so skin mask aligns naturally)
  if (faceSlim > 0.02) {
    for (const lm of faces) {
      const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);
      applyLocalJawSlimWarp(ctx, outW, outH, pt, faceSlim);
    }
  }

  // Ensure scratch canvases match output resolution
  if (scratch.maskCanvas.width !== outW || scratch.maskCanvas.height !== outH) {
    scratch.maskCanvas.width = outW;
    scratch.maskCanvas.height = outH;
    scratch.fxCanvas.width = outW;
    scratch.fxCanvas.height = outH;
  }

  const mCtx = scratch.maskCanvas.getContext('2d');
  const fCtx = scratch.fxCanvas.getContext('2d');
  if (!mCtx || !fCtx) return;

  const hasSmooth = beauty.skinSmooth > 0.01;
  const hasBright = Math.abs(beauty.brightness - 1) > 0.01 || Math.abs(beauty.saturate - 1) > 0.01;
  const hasConceal = blemishConceal > 0.01;

  if (hasSmooth || hasBright || hasConceal) {
    // 1. Build feathered face-skin mask (all detected faces, excluding eyes & lips so they stay sharp!)
    mCtx.save();
    mCtx.clearRect(0, 0, outW, outH);
    const featherPx = Math.max(8, Math.round(Math.min(outW, outH) * 0.014));
    mCtx.filter = `blur(${featherPx}px)`;
    mCtx.fillStyle = '#FFFFFF';
    for (const lm of faces) {
      const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);
      traceContour(mCtx, FACE_OVAL_IDX, pt);
      mCtx.fill();
    }

    // Protect eyes & lips from smoothing/concealing blur (keep eyes crisp & sparkling!)
    mCtx.globalCompositeOperation = 'destination-out';
    mCtx.filter = `blur(${Math.max(3, Math.round(featherPx * 0.45))}px)`;
    for (const lm of faces) {
      const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);
      traceContour(mCtx, LEFT_EYE_IDX, pt);
      mCtx.fill();
      traceContour(mCtx, RIGHT_EYE_IDX, pt);
      mCtx.fill();
      traceContour(mCtx, LIPS_IDX, pt);
      mCtx.fill();
    }
    mCtx.restore();

    // 2. AI Blemish Concealer Pass (selectively lifts dark blemishes, acne marks & pores using 'lighten' blend!)
    if (hasConceal) {
      fCtx.save();
      fCtx.clearRect(0, 0, outW, outH);
      const concealBlur = Math.max(6, Math.round(blemishConceal * 15));
      fCtx.filter = `blur(${concealBlur}px) brightness(1.04)`;
      fCtx.drawImage(outCanvas, 0, 0);
      fCtx.filter = 'none';
      fCtx.globalCompositeOperation = 'destination-in';
      fCtx.drawImage(scratch.maskCanvas, 0, 0);
      fCtx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = Math.min(0.68, blemishConceal * 0.72);
      ctx.drawImage(scratch.fxCanvas, 0, 0);
      ctx.restore();

      // Under-eye dark-circle brightening crescents
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const underAlpha = Math.min(0.24, blemishConceal * 0.24);
      for (const lm of faces) {
        const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);
        const eyeDist = Math.hypot(pt(263).x - pt(33).x, pt(263).y - pt(33).y);
        const dropY = eyeDist * 0.13;
        const thickness = Math.max(4, eyeDist * 0.12);
        for (const arcIdx of [LEFT_UNDER_EYE_IDX, RIGHT_UNDER_EYE_IDX]) {
          ctx.beginPath();
          const p0 = pt(arcIdx[0]);
          ctx.moveTo(p0.x, p0.y + dropY);
          for (let i = 1; i < arcIdx.length; i++) {
            const pi = pt(arcIdx[i]);
            ctx.lineTo(pi.x, pi.y + dropY);
          }
          ctx.strokeStyle = `rgba(255, 240, 232, ${underAlpha.toFixed(3)})`;
          ctx.lineWidth = thickness;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.filter = `blur(${Math.max(4, Math.round(thickness * 0.75))}px)`;
          ctx.stroke();
        }
      }
      ctx.filter = 'none';
      ctx.restore();
    }

    // 3. Skin Smooth + Studio Brightening ONLY inside feathered face skin mask
    if (hasSmooth || hasBright) {
      fCtx.save();
      fCtx.clearRect(0, 0, outW, outH);
      const blurPx = hasSmooth ? Math.max(1.2, beauty.skinSmooth * 10.5) : 0;
      const parts: string[] = [];
      if (blurPx > 0) parts.push(`blur(${blurPx.toFixed(1)}px)`);
      if (hasBright) {
        parts.push(`brightness(${beauty.brightness.toFixed(2)})`);
        parts.push(`contrast(${beauty.contrast.toFixed(2)})`);
        parts.push(`saturate(${beauty.saturate.toFixed(2)})`);
      }
      fCtx.filter = parts.join(' ') || 'none';
      fCtx.drawImage(outCanvas, 0, 0);
      fCtx.filter = 'none';

      fCtx.globalCompositeOperation = 'destination-in';
      fCtx.drawImage(scratch.maskCanvas, 0, 0);
      fCtx.restore();

      ctx.save();
      const blendAlpha = hasSmooth
        ? Math.min(0.82, 0.35 + beauty.skinSmooth * 0.78)
        : Math.min(0.88, 0.45 + Math.abs(beauty.brightness - 1) * 2.2);
      ctx.globalAlpha = blendAlpha;
      ctx.drawImage(scratch.fxCanvas, 0, 0);
      ctx.restore();
    }
  }

  // 4. Natural cheek blush & gentle rosy lip/cheek warmth ONLY on the face landmarks!
  if (beauty.warmth > 0.005) {
    const blushAlpha = Math.min(0.42, beauty.warmth * 1.9);
    for (const lm of faces) {
      const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);
      const pLeftEye = pt(33);
      const pRightEye = pt(263);
      const eyeDist = Math.hypot(pRightEye.x - pLeftEye.x, pRightEye.y - pLeftEye.y);
      const cheekL = pt(116);
      const cheekR = pt(345);
      const nose = pt(1);
      const cLx = cheekL.x + (nose.x - cheekL.x) * 0.28;
      const cLy = cheekL.y + eyeDist * 0.08;
      const cRx = cheekR.x + (nose.x - cheekR.x) * 0.28;
      const cRy = cheekR.y + eyeDist * 0.08;

      drawSoftBlush(ctx, cLx, cLy, eyeDist * 0.29, blushAlpha);
      drawSoftBlush(ctx, cRx, cRy, eyeDist * 0.29, blushAlpha);
    }
  }
}

export type ArFaceFilterId =
  | 'off'
  | 'bunny'
  | 'cat'
  | 'glasses'
  | 'bow'
  | 'crown'
  | 'blush'
  | 'santa'
  | 'bear'
  | (string & {});

export interface ArFaceFilterItem {
  id: ArFaceFilterId;
  label: string;
  emoji: string;
  desc: string;
}

export const AR_FACE_FILTERS: ArFaceFilterItem[] = [
  { id: 'off', label: 'Tắt Filter', emoji: '🚫', desc: 'Không gắn phụ kiện AR' },
  { id: 'bunny', label: 'Tai thỏ hồng', emoji: '🐰', desc: 'Tai thỏ + mũi & má hồng' },
  { id: 'glasses', label: 'Mắt kính xinh', emoji: '🕶️', desc: 'Kính mắt thời trang Hàn' },
  { id: 'bow', label: 'Nơ công chúa', emoji: '🎀', desc: 'Nơ ruy băng hồng pastel' },
  { id: 'cat', label: 'Tai mèo & ria', emoji: '🐱', desc: 'Tai mèo + ria dễ thương' },
  { id: 'crown', label: 'Vương miện', emoji: '👑', desc: 'Vương miện vàng lấp lánh' },
  { id: 'blush', label: 'Má hồng tim', emoji: '💖', desc: 'Má hồng tim & sao lấp lánh' },
  { id: 'santa', label: 'Mũ Noel', emoji: '🎅', desc: 'Mũ Giáng Sinh bông trắng' },
  { id: 'bear', label: 'Tai gấu bông', emoji: '🧸', desc: 'Tai gấu tròn siêu cưng' },
];

let landmarkerPromise: Promise<FaceLandmarker | null> | null = null;

export function getFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        const modelAssetPath =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
        try {
          return await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numFaces: 4,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        } catch {
          return await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numFaces: 4,
          });
        }
      } catch {
        landmarkerPromise = null;
        return null;
      }
    })();
  }
  return landmarkerPromise;
}

/**
 * Map a normalized video landmark (0..1) into the cover-cropped & mirrored output canvas space
 */
function mapPoint(
  nx: number,
  ny: number,
  vw: number,
  vh: number,
  outW: number,
  outH: number,
  mirrored: boolean,
  zoom: number
): { x: number; y: number } {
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
  if (zoom > 1) {
    const zW = sw / zoom;
    const zH = sh / zoom;
    sx += (sw - zW) / 2;
    sy += (sh - zH) / 2;
    sw = zW;
    sh = zH;
  }

  const vx = nx * vw;
  const vy = ny * vh;
  let ox = ((vx - sx) / sw) * outW;
  const oy = ((vy - sy) / sh) * outH;
  if (mirrored) {
    ox = outW - ox;
  }
  return { x: ox, y: oy };
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.25, -size, size * 0.2, 0, size);
  ctx.bezierCurveTo(size, size * 0.2, size * 0.5, -size * 0.25, 0, size * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawSoftBlush(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255, 118, 174, ${alpha})`);
  g.addColorStop(1, 'rgba(255, 118, 174, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const arStickerImgCache = new Map<string, HTMLImageElement>();

function getCachedArImage(url: string): HTMLImageElement | null {
  const cached = arStickerImgCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  if (!cached) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    arStickerImgCache.set(url, img);
  }
  return null;
}

/**
 * Detect faces on video and draw real-time TikTok-style AR accessories (built-in OR custom Admin PNG) onto outCanvas
 */
export function drawArFaceFiltersOnCanvas(params: {
  outCanvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  landmarker: FaceLandmarker | null;
  filterId: string;
  customSticker?: {
    imageUrl: string;
    anchor?: 'head_top' | 'eyes' | 'cheeks' | 'cheeks_pair' | 'nose' | 'full_face';
    scale?: number;
  };
  mirrored: boolean;
  zoom: number;
  timestampMs: number;
  preDetectedFaces?: FaceLandmarkPoint[][];
}): void {
  const {
    outCanvas,
    video,
    landmarker,
    filterId,
    customSticker,
    mirrored,
    zoom,
    timestampMs,
    preDetectedFaces,
  } = params;
  if (filterId === 'off') return;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw === 0 || vh === 0) return;

  const ctx = outCanvas.getContext('2d');
  if (!ctx) return;

  let faces = preDetectedFaces;
  if (!faces) {
    if (!landmarker) return;
    faces = detectFacesForVideo(landmarker, video, timestampMs);
  }
  if (!faces || faces.length === 0) return;

  const outW = outCanvas.width;
  const outH = outCanvas.height;

  for (const lm of faces) {
    // Key MediaPipe FaceMesh landmarks:
    // 33 = left eye outer, 263 = right eye outer, 10 = forehead top, 152 = chin, 1 = nose tip, 168 = nose bridge
    // 234 = left cheek/ear edge, 454 = right cheek/ear edge
    const pt = (idx: number) => mapPoint(lm[idx].x, lm[idx].y, vw, vh, outW, outH, mirrored, zoom);

    const pLeftEye = pt(33);
    const pRightEye = pt(263);
    const pForehead = pt(10);
    const pChin = pt(152);
    const pNose = pt(1);
    const pBridge = pt(168);
    const pLeftCheek = pt(116);
    const pRightCheek = pt(345);

    // Ensure eye order is left-to-right in screen space after mirror
    const eyeL = pLeftEye.x < pRightEye.x ? pLeftEye : pRightEye;
    const eyeR = pLeftEye.x < pRightEye.x ? pRightEye : pLeftEye;
    const cheekL = pLeftCheek.x < pRightCheek.x ? pLeftCheek : pRightCheek;
    const cheekR = pLeftCheek.x < pRightCheek.x ? pRightCheek : pLeftCheek;

    const eyeDx = eyeR.x - eyeL.x;
    const eyeDy = eyeR.y - eyeL.y;
    const eyeDist = Math.hypot(eyeDx, eyeDy);
    const angle = Math.atan2(eyeDy, eyeDx);
    const faceH = Math.hypot(pChin.x - pForehead.x, pChin.y - pForehead.y);

    // Estimated top-of-head center above forehead
    const headTopX = pForehead.x + Math.sin(angle) * (faceH * 0.14);
    const headTopY = pForehead.y - Math.cos(angle) * (faceH * 0.14);

    ctx.save();

    if (customSticker?.imageUrl) {
      const img = getCachedArImage(customSticker.imageUrl);
      if (img) {
        const anchor = customSticker.anchor || 'head_top';
        const mult = customSticker.scale || 1.25;
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        if (anchor === 'eyes') {
          const cx = (eyeL.x + eyeR.x) / 2;
          const cy = (eyeL.y + eyeR.y) / 2;
          const drawW = eyeDist * 1.9 * mult;
          const drawH = drawW / aspect;
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        } else if (anchor === 'nose') {
          const drawW = eyeDist * 1.35 * mult;
          const drawH = drawW / aspect;
          ctx.translate(pNose.x, pNose.y);
          ctx.rotate(angle);
          ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        } else if (anchor === 'cheeks_pair') {
          const cx = (cheekL.x + cheekR.x) / 2;
          const cy = (cheekL.y + cheekR.y) / 2 + eyeDist * 0.05;
          const drawW = eyeDist * 1.85 * mult;
          const drawH = drawW / aspect;
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        } else if (anchor === 'full_face') {
          const cx = (eyeL.x + eyeR.x) / 2;
          const cy = (pForehead.y + pNose.y) / 2 - faceH * 0.1;
          const drawW = eyeDist * 2.15 * mult;
          const drawH = drawW / aspect;
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        } else if (anchor === 'cheeks') {
          const drawW = eyeDist * 0.55 * mult;
          const drawH = drawW / aspect;
          for (const ck of [cheekL, cheekR]) {
            ctx.save();
            ctx.translate(ck.x, ck.y);
            ctx.rotate(angle);
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          }
        } else {
          // head_top (ears / crown / bow / hat / sitting bunny)
          const drawW = eyeDist * 1.65 * mult;
          const drawH = drawW / aspect;
          ctx.translate(headTopX, headTopY);
          ctx.rotate(angle);
          ctx.drawImage(img, -drawW / 2, -drawH * 0.78, drawW, drawH);
        }
      }
    } else if (filterId === 'bunny') {
      // Soft pink blush on both cheeks
      drawSoftBlush(ctx, cheekL.x, cheekL.y, eyeDist * 0.28, 0.36);
      drawSoftBlush(ctx, cheekR.x, cheekR.y, eyeDist * 0.28, 0.36);

      // Cute pink bunny nose
      ctx.save();
      ctx.translate(pNose.x, pNose.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#FF7EB6';
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeDist * 0.11, eyeDist * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-eyeDist * 0.03, -eyeDist * 0.025, eyeDist * 0.035, eyeDist * 0.02, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Fluffy Pastel Bunny Ears on top of head
      ctx.save();
      ctx.translate(headTopX, headTopY);
      ctx.rotate(angle);
      const earW = eyeDist * 0.32;
      const earH = eyeDist * 0.92;

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * eyeDist * 0.36, -earH * 0.42);
        ctx.rotate(side * 0.22);
        // Outer white ear
        ctx.fillStyle = '#FFF9FC';
        ctx.strokeStyle = '#F7B4D6';
        ctx.lineWidth = Math.max(2, eyeDist * 0.035);
        ctx.beginPath();
        ctx.ellipse(0, 0, earW, earH * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Inner pastel pink ear
        ctx.fillStyle = '#FFA4CE';
        ctx.beginPath();
        ctx.ellipse(0, earH * 0.04, earW * 0.56, earH * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (filterId === 'cat') {
      drawSoftBlush(ctx, cheekL.x, cheekL.y, eyeDist * 0.24, 0.28);
      drawSoftBlush(ctx, cheekR.x, cheekR.y, eyeDist * 0.24, 0.28);

      // Cat nose + whiskers
      ctx.save();
      ctx.translate(pNose.x, pNose.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#FF6FA8';
      ctx.beginPath();
      ctx.moveTo(-eyeDist * 0.08, -eyeDist * 0.03);
      ctx.lineTo(eyeDist * 0.08, -eyeDist * 0.03);
      ctx.lineTo(0, eyeDist * 0.06);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(65, 34, 52, 0.72)';
      ctx.lineWidth = Math.max(2, eyeDist * 0.025);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const row of [-1, 0, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * eyeDist * 0.24, row * eyeDist * 0.08);
          ctx.lineTo(side * eyeDist * 0.62, row * eyeDist * 0.14 - eyeDist * 0.02);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Pointed Cat Ears
      ctx.save();
      ctx.translate(headTopX, headTopY);
      ctx.rotate(angle);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * eyeDist * 0.44, -eyeDist * 0.06);
        ctx.rotate(side * 0.18);
        ctx.fillStyle = '#FFF5FA';
        ctx.strokeStyle = '#EC72A8';
        ctx.lineWidth = Math.max(2, eyeDist * 0.035);
        ctx.beginPath();
        ctx.moveTo(-eyeDist * 0.26, eyeDist * 0.12);
        ctx.lineTo(0, -eyeDist * 0.44);
        ctx.lineTo(eyeDist * 0.26, eyeDist * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFA4CE';
        ctx.beginPath();
        ctx.moveTo(-eyeDist * 0.14, eyeDist * 0.06);
        ctx.lineTo(0, -eyeDist * 0.28);
        ctx.lineTo(eyeDist * 0.14, eyeDist * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (filterId === 'glasses') {
      // Stylish Korean Pastel Pink-Gold Round Sunglasses centered on nose bridge
      const cx = (eyeL.x + eyeR.x) / 2;
      const cy = (eyeL.y + eyeR.y) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const lensR = eyeDist * 0.34;
      const offsetX = eyeDist * 0.42;

      // Bridge
      ctx.strokeStyle = '#F5B841';
      ctx.lineWidth = Math.max(3, eyeDist * 0.045);
      ctx.beginPath();
      ctx.arc(0, -lensR * 0.05, offsetX - lensR * 0.85, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      // Temples
      ctx.beginPath();
      ctx.moveTo(-offsetX - lensR, -lensR * 0.1);
      ctx.lineTo(-offsetX - lensR * 1.45, -lensR * 0.25);
      ctx.moveTo(offsetX + lensR, -lensR * 0.1);
      ctx.lineTo(offsetX + lensR * 1.45, -lensR * 0.25);
      ctx.stroke();

      for (const side of [-1, 1]) {
        const lx = side * offsetX;
        const grad = ctx.createLinearGradient(lx - lensR, -lensR, lx + lensR, lensR);
        grad.addColorStop(0, 'rgba(255, 130, 188, 0.56)');
        grad.addColorStop(0.5, 'rgba(196, 152, 255, 0.44)');
        grad.addColorStop(1, 'rgba(255, 196, 224, 0.52)');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#F5B841';
        ctx.lineWidth = Math.max(3, eyeDist * 0.048);
        ctx.beginPath();
        ctx.arc(lx, 0, lensR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glossy white lens reflection
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = Math.max(2, eyeDist * 0.032);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(lx, 0, lensR * 0.72, Math.PI * 1.15, Math.PI * 1.45);
        ctx.stroke();
      }
      ctx.restore();
    } else if (filterId === 'bow') {
      // Big Kawaii Pastel Ribbon Bow on top of head + subtle cheek blush
      drawSoftBlush(ctx, cheekL.x, cheekL.y, eyeDist * 0.25, 0.3);
      drawSoftBlush(ctx, cheekR.x, cheekR.y, eyeDist * 0.25, 0.3);

      ctx.save();
      ctx.translate(headTopX, headTopY - eyeDist * 0.12);
      ctx.rotate(angle);
      const s = eyeDist * 0.56;

      // Trailing ribbon tails
      ctx.fillStyle = '#F46CB0';
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.08);
      ctx.lineTo(-s * 0.48, s * 0.65);
      ctx.lineTo(-s * 0.24, s * 0.52);
      ctx.lineTo(-s * 0.08, s * 0.68);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.08);
      ctx.lineTo(s * 0.48, s * 0.65);
      ctx.lineTo(s * 0.24, s * 0.52);
      ctx.lineTo(s * 0.08, s * 0.68);
      ctx.closePath();
      ctx.fill();

      // Left & right puffy bow loops
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#FF8AC6';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(2, eyeDist * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(side * s * 0.45, -s * 0.58, side * s * 1.05, -s * 0.32, side * s * 0.92, s * 0.12);
        ctx.bezierCurveTo(side * s * 0.8, s * 0.42, side * s * 0.35, s * 0.32, 0, s * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Center knot
      ctx.fillStyle = '#EC559F';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.04, s * 0.17, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSparkle(ctx, -s * 0.72, -s * 0.38, eyeDist * 0.1, '#FFFFFF');
      drawSparkle(ctx, s * 0.75, -s * 0.32, eyeDist * 0.08, '#FFF5C2');
      ctx.restore();
    } else if (filterId === 'crown') {
      // Princess Golden Crown with Pink Gems
      ctx.save();
      ctx.translate(headTopX, headTopY - eyeDist * 0.08);
      ctx.rotate(angle);
      const w = eyeDist * 0.95;
      const h = eyeDist * 0.54;

      const grad = ctx.createLinearGradient(0, -h, 0, 0);
      grad.addColorStop(0, '#FFF0A8');
      grad.addColorStop(0.5, '#F7C948');
      grad.addColorStop(1, '#E59F22');

      ctx.fillStyle = grad;
      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = Math.max(2, eyeDist * 0.028);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 0);
      ctx.lineTo(-w * 0.58, -h * 0.85);
      ctx.lineTo(-w * 0.22, -h * 0.42);
      ctx.lineTo(0, -h);
      ctx.lineTo(w * 0.22, -h * 0.42);
      ctx.lineTo(w * 0.58, -h * 0.85);
      ctx.lineTo(w * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pearl tips & center pink heart gem
      ctx.fillStyle = '#FFFFFF';
      for (const [px, py] of [[-w * 0.58, -h * 0.88], [0, -h * 1.04], [w * 0.58, -h * 0.88]]) {
        ctx.beginPath();
        ctx.arc(px, py, eyeDist * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      drawHeart(ctx, 0, -h * 0.46, eyeDist * 0.14, '#FF68AD');
      drawSparkle(ctx, -w * 0.72, -h * 0.65, eyeDist * 0.12, '#FFF9D6');
      drawSparkle(ctx, w * 0.72, -h * 0.55, eyeDist * 0.1, '#FFD4EC');
      ctx.restore();
    } else if (filterId === 'blush') {
      // Korean Heart Blush + Nose Bridge Sparkles
      drawSoftBlush(ctx, cheekL.x, cheekL.y, eyeDist * 0.34, 0.42);
      drawSoftBlush(ctx, cheekR.x, cheekR.y, eyeDist * 0.34, 0.42);
      drawHeart(ctx, cheekL.x, cheekL.y - eyeDist * 0.06, eyeDist * 0.13, '#FF6BA9');
      drawHeart(ctx, cheekR.x, cheekR.y - eyeDist * 0.06, eyeDist * 0.13, '#FF6BA9');
      drawSparkle(ctx, pBridge.x, pBridge.y, eyeDist * 0.09, '#FFFFFF');
      drawSparkle(ctx, cheekL.x - eyeDist * 0.18, cheekL.y - eyeDist * 0.1, eyeDist * 0.07, '#FFF7CC');
      drawSparkle(ctx, cheekR.x + eyeDist * 0.18, cheekR.y - eyeDist * 0.1, eyeDist * 0.07, '#FFF7CC');
    } else if (filterId === 'santa') {
      // Fluffy Christmas Santa Hat
      ctx.save();
      ctx.translate(headTopX, headTopY);
      ctx.rotate(angle);
      const w = eyeDist * 1.35;
      const h = eyeDist * 0.98;

      // Red hat body
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.moveTo(-w * 0.52, 0);
      ctx.bezierCurveTo(-w * 0.45, -h * 0.95, w * 0.15, -h * 1.15, w * 0.62, -h * 0.42);
      ctx.quadraticCurveTo(w * 0.3, -h * 0.35, w * 0.52, 0);
      ctx.closePath();
      ctx.fill();

      // White fluffy trim
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.roundRect(-w * 0.58, -h * 0.16, w * 1.16, h * 0.28, h * 0.14);
      ctx.fill();

      // White pom-pom
      ctx.beginPath();
      ctx.arc(w * 0.64, -h * 0.4, eyeDist * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (filterId === 'bear') {
      // Cute Teddy Bear Ears + Rosy Cheeks
      drawSoftBlush(ctx, cheekL.x, cheekL.y, eyeDist * 0.28, 0.34);
      drawSoftBlush(ctx, cheekR.x, cheekR.y, eyeDist * 0.28, 0.34);

      ctx.save();
      ctx.translate(headTopX, headTopY);
      ctx.rotate(angle);
      const r = eyeDist * 0.32;
      for (const side of [-1, 1]) {
        const ex = side * eyeDist * 0.54;
        const ey = -eyeDist * 0.12;
        ctx.fillStyle = '#C68B59';
        ctx.strokeStyle = '#FFF7EE';
        ctx.lineWidth = Math.max(2, eyeDist * 0.03);
        ctx.beginPath();
        ctx.arc(ex, ey, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F6D5B8';
        ctx.beginPath();
        ctx.arc(ex, ey + r * 0.08, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
