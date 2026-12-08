import type { FrameSlotRect, PhotostripLayout } from '../types/studio';
import { detectRatioLabel } from './frameDetect';

export interface VisionAnalysisResult {
  canvasWidth: number;
  canvasHeight: number;
  ratioLabel: string;
  ratioValue: number;
  suggestedLayout: PhotostripLayout;
  hasExistingTransparency: boolean;
  slots: FrameSlotRect[];
  confirmedCount: number;
  suspectedCount: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Estimates principal orientation angle (in degrees, clamped to [-25, 25])
 * and oriented bounding box (OBB) dimensions from a set of 2D pixel points
 * using 2nd central moments (PCA).
 */
function computeOrientedBox(
  pointsX: number[],
  pointsY: number[],
  sampleW: number,
  sampleH: number
): {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  rectangularity: number;
} {
  const n = pointsX.length;
  if (n === 0) {
    return { x: 0, y: 0, w: 0, h: 0, rotation: 0, rectangularity: 0 };
  }

  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i++) {
    meanX += pointsX[i];
    meanY += pointsY[i];
  }
  meanX /= n;
  meanY /= n;

  // Covariance matrix
  let mu20 = 0;
  let mu02 = 0;
  let mu11 = 0;
  for (let i = 0; i < n; i++) {
    const dx = pointsX[i] - meanX;
    const dy = pointsY[i] - meanY;
    mu20 += dx * dx;
    mu02 += dy * dy;
    mu11 += dx * dy;
  }

  // Principal axis angle in radians
  let theta = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);
  let deg = (theta * 180) / Math.PI;

  // Normalize angle to [-45, 45] relative to upright rectangle axes
  while (deg > 45) deg -= 90;
  while (deg < -45) deg += 90;

  // Snap near-zero angles (|deg| < 1.8) to 0 for crisp straight frames
  if (Math.abs(deg) < 1.8) deg = 0;
  deg = Math.max(-25, Math.min(25, Math.round(deg)));

  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(-rad);
  const sin = Math.sin(-rad);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < n; i++) {
    const dx = pointsX[i] - meanX;
    const dy = pointsY[i] - meanY;
    const u = dx * cos - dy * sin;
    const v = dx * sin + dy * cos;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const obbW = Math.max(1, maxU - minU + 1);
  const obbH = Math.max(1, maxV - minV + 1);
  const rectangularity = Math.min(1, n / (obbW * obbH));

  // Center in rotated coordinates mapped back to image coordinates
  const midU = (minU + maxU) / 2;
  const midV = (minV + maxV) / 2;
  const cosInv = Math.cos(rad);
  const sinInv = Math.sin(rad);
  const cx = meanX + midU * cosInv - midV * sinInv;
  const cy = meanY + midU * sinInv + midV * cosInv;

  return {
    x: Math.max(0, (cx - obbW / 2) / sampleW),
    y: Math.max(0, (cy - obbH / 2) / sampleH),
    w: Math.min(1, obbW / sampleW),
    h: Math.min(1, obbH / sampleH),
    rotation: deg,
    rectangularity,
  };
}

/**
 * Computes a Sobel edge magnitude array (0..255) on grayscale pixels.
 */
function computeSobelEdges(gray: Uint8Array, w: number, h: number): Uint8Array {
  const edges = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -gray[i - w - 1] +
        gray[i - w + 1] -
        2 * gray[i - 1] +
        2 * gray[i + 1] -
        gray[i + w - 1] +
        gray[i + w + 1];
      const gy =
        -gray[i - w - 1] -
        2 * gray[i - w] -
        gray[i - w + 1] +
        gray[i + w - 1] +
        2 * gray[i + w] +
        gray[i + w + 1];
      const mag = Math.min(255, Math.round(Math.hypot(gx, gy) / 4));
      edges[i] = mag;
    }
  }
  return edges;
}

/**
 * Multi-criteria Computer Vision auto-detector for Photobooth Photo Slots.
 * Combines:
 * 1. Existing PNG Alpha Connected-Component Analysis
 * 2. Sobel Edge Detection + Color-Tolerance Flood Fill + Rectangularity (PCA OBB) + Color Uniformity
 * Does NOT blindly treat all white areas as photo slots, and flags uncertain candidates as 'suspected'.
 */
export async function autoDetectPhotoSlots(
  imageUrl: string,
  options: { tolerance?: number } = {}
): Promise<VisionAnalysisResult> {
  const tolerance = options.tolerance ?? 18;
  const img = await loadImage(imageUrl);
  const canvasWidth = img.naturalWidth || img.width;
  const canvasHeight = img.naturalHeight || img.height;
  const ratioValue = canvasWidth / canvasHeight;
  const ratioLabel = detectRatioLabel(canvasWidth, canvasHeight);

  // Downsample for fast, crisp CV analysis (~480px max dimension keeps checkerboard tiles sharp)
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(canvasWidth, canvasHeight));
  const sw = Math.max(64, Math.round(canvasWidth * scale));
  const sh = Math.max(64, Math.round(canvasHeight * scale));
  const total = sw * sh;

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      canvasWidth,
      canvasHeight,
      ratioLabel,
      ratioValue,
      suggestedLayout: '4-cut',
      hasExistingTransparency: false,
      slots: [],
      confirmedCount: 0,
      suspectedCount: 0,
    };
  }

  ctx.drawImage(img, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  // Step 1: Check existing PNG alpha transparency holes
  let transCount = 0;
  const alphaMask = new Uint8Array(total);
  const gray = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (data[o + 3] < 180) {
      alphaMask[i] = 1;
      transCount++;
    }
    gray[i] = Math.round(0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]);
  }

  // Guard against completely blank/empty transparent images (e.g. 300x150 empty canvas PNG)
  const isAllTransparent = transCount / total >= 0.98;
  if (isAllTransparent) {
    return {
      canvasWidth,
      canvasHeight,
      ratioLabel,
      ratioValue,
      suggestedLayout: 'custom',
      hasExistingTransparency: true,
      slots: [],
      confirmedCount: 0,
      suspectedCount: 0,
    };
  }

  const hasExistingTransparency = transCount / total >= 0.03;
  const slots: FrameSlotRect[] = [];

  if (hasExistingTransparency) {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);

    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const start = y * sw + x;
        if (alphaMask[start] === 1 && visited[start] === 0) {
          let head = 0;
          let tail = 0;
          queue[tail++] = start;
          visited[start] = 1;

          let minX = x;
          let maxX = x;
          let minY = y;
          let maxY = y;
          let pixelCount = 0;
          let touchesBorder = false;

          while (head < tail) {
            const p = queue[head++];
            const px = p % sw;
            const py = (p - px) / sw;
            pixelCount++;
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
            if (px === 0 || py === 0 || px === sw - 1 || py === sh - 1) {
              touchesBorder = true;
            }
            const neighbors = [p - 1, p + 1, p - sw, p + sw];
            for (const np of neighbors) {
              if (np < 0 || np >= total) continue;
              const npx = np % sw;
              if (Math.abs(npx - px) > 1) continue;
              if (alphaMask[np] === 1 && visited[np] === 0) {
                visited[np] = 1;
                queue[tail++] = np;
              }
            }
          }

          // Recognize ANY interior transparent shape (circle, heart, oval, star, skewed, irregular) >= 0.8% area
          const areaRatio = pixelCount / total;
          if (!touchesBorder && areaRatio >= 0.008 && areaRatio <= 0.88) {
            const pad = 0.008;
            const bx = Math.max(0, minX / sw - pad);
            const by = Math.max(0, minY / sh - pad);
            const bw = Math.min(1 - bx, (maxX - minX + 1) / sw + pad * 2);
            const bh = Math.min(1 - by, (maxY - minY + 1) / sh + pad * 2);

            slots.push({
              id: `slot-${slots.length + 1}`,
              x: bx,
              y: by,
              w: bw,
              h: bh,
              rotation: 0,
              confidence: 'high',
              seedPoint: {
                x: bx + bw / 2,
                y: by + bh / 2,
              },
            });
          }
        }
      }
    }
  }

  // Step 2: Detect printed "fake transparency" checkerboard windows (alternating neutral white & neutral gray tiles)
  if (slots.length === 0) {
    // Pass A: Identify achromatic bright-white & mid/dark-gray pixels
    const isNeutralWhite = new Uint8Array(total);
    const isNeutralGray = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const chroma = mx - mn;
      if (chroma <= 22) {
        const lum = (r + g + b) / 3;
        if (lum >= 205) isNeutralWhite[i] = 1;
        else if (lum >= 115 && lum <= 198) isNeutralGray[i] = 1;
      }
    }

    // Pass B: A pixel belongs to a printed checkerboard iff a local 11x11 window contains BOTH bright neutral & mid-gray neutral pixels
    const checkerMask = new Uint8Array(total);
    const rad = 5;
    for (let y = rad; y < sh - rad; y++) {
      for (let x = rad; x < sw - rad; x++) {
        const idx = y * sw + x;
        if (!isNeutralWhite[idx] && !isNeutralGray[idx]) continue;
        let wCount = 0;
        let gCount = 0;
        for (let dy = -rad; dy <= rad; dy += 2) {
          const row = (y + dy) * sw;
          for (let dx = -rad; dx <= rad; dx += 2) {
            const k = row + x + dx;
            if (isNeutralWhite[k]) wCount++;
            else if (isNeutralGray[k]) gCount++;
          }
        }
        if (wCount >= 3 && gCount >= 3) {
          checkerMask[idx] = 1;
        }
      }
    }

    // Pass C: 2-pass morphological closing (dilate x2 then erode x2) to fuse tiles cleanly without splitting a window
    const dilateOnce = (srcMask: Uint8Array) => {
      const out = new Uint8Array(total);
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const i = y * sw + x;
          if (
            srcMask[i] ||
            srcMask[i - 1] ||
            srcMask[i + 1] ||
            srcMask[i - sw] ||
            srcMask[i + sw]
          ) {
            out[i] = 1;
          }
        }
      }
      return out;
    };

    const erodeOnce = (srcMask: Uint8Array) => {
      const out = new Uint8Array(total);
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const i = y * sw + x;
          if (
            srcMask[i] &&
            srcMask[i - 1] &&
            srcMask[i + 1] &&
            srcMask[i - sw] &&
            srcMask[i + sw]
          ) {
            out[i] = 1;
          }
        }
      }
      return out;
    };

    const closed = erodeOnce(erodeOnce(dilateOnce(dilateOnce(checkerMask))));

    // Pass D: Connected Component Analysis on fused checkerboard regions
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const start = y * sw + x;
        if (closed[start] === 1 && visited[start] === 0) {
          let head = 0;
          let tail = 0;
          queue[tail++] = start;
          visited[start] = 1;

          const ptsX: number[] = [];
          const ptsY: number[] = [];
          let touchesBorder = false;

          while (head < tail) {
            const p = queue[head++];
            const px = p % sw;
            const py = (p - px) / sw;
            ptsX.push(px);
            ptsY.push(py);
            if (px <= 1 || py <= 1 || px >= sw - 2 || py >= sh - 2) {
              touchesBorder = true;
            }
            const neighbors = [p - 1, p + 1, p - sw, p + sw];
            for (const np of neighbors) {
              if (np < 0 || np >= total || visited[np]) continue;
              const npx = np % sw;
              if (Math.abs(npx - px) > 1) continue;
              if (closed[np] === 1) {
                visited[np] = 1;
                queue[tail++] = np;
              }
            }
          }

          const areaRatio = ptsX.length / total;
          if (!touchesBorder && areaRatio >= 0.012 && areaRatio <= 0.78) {
            const obb = computeOrientedBox(ptsX, ptsY, sw, sh);
            const pad = 0.008;
            slots.push({
              id: `slot-${slots.length + 1}`,
              x: Math.max(0, obb.x - pad),
              y: Math.max(0, obb.y - pad),
              w: Math.min(1, obb.w + pad * 2),
              h: Math.min(1, obb.h + pad * 2),
              rotation: obb.rotation,
              confidence: 'high',
            });
          }
        }
      }
    }
  }

  // Step 3: If neither alpha holes nor fake-checkerboard windows found, run Sobel Edge + Color-Tolerance Flood Fill + Shape Scoring
  if (slots.length === 0) {
    const edges = computeSobelEdges(gray, sw, sh);
    const edgeThreshold = Math.max(14, 34 - Math.round(tolerance * 0.35));
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    const tolSq = tolerance * tolerance * 3;

    // Step across interior grid (stride 2 for speed)
    for (let y = 4; y < sh - 4; y += 2) {
      for (let x = 4; x < sw - 4; x += 2) {
        const start = y * sw + x;
        if (visited[start] || edges[start] >= edgeThreshold) continue;

        const so = start * 4;
        const sr = data[so];
        const sg = data[so + 1];
        const sb = data[so + 2];

        let head = 0;
        let tail = 0;
        queue[tail++] = start;
        visited[start] = 1;

        const ptsX: number[] = [];
        const ptsY: number[] = [];
        let touchesBorder = false;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let edgeBoundaryHits = 0;
        let boundaryChecks = 0;

        while (head < tail) {
          const p = queue[head++];
          const px = p % sw;
          const py = (p - px) / sw;
          ptsX.push(px);
          ptsY.push(py);

          const po = p * 4;
          sumR += data[po];
          sumG += data[po + 1];
          sumB += data[po + 2];

          if (px <= 1 || py <= 1 || px >= sw - 2 || py >= sh - 2) {
            touchesBorder = true;
          }

          const neighbors = [p - 1, p + 1, p - sw, p + sw];
          for (const np of neighbors) {
            if (np < 0 || np >= total || visited[np]) continue;
            const npx = np % sw;
            if (Math.abs(npx - px) > 1) continue;
            if (edges[np] >= edgeThreshold) {
              boundaryChecks++;
              edgeBoundaryHits++;
              continue;
            }
            const no = np * 4;
            const dr = data[no] - sr;
            const dg = data[no + 1] - sg;
            const db = data[no + 2] - sb;
            if (dr * dr + dg * dg + db * db <= tolSq) {
              visited[np] = 1;
              queue[tail++] = np;
            } else {
              boundaryChecks++;
            }
          }
        }

        const count = ptsX.length;
        const areaRatio = count / total;
        // Filter by realistic photo-slot area (2%..65%) and must NOT touch outer frame border
        if (touchesBorder || areaRatio < 0.02 || areaRatio > 0.65) continue;

        const obb = computeOrientedBox(ptsX, ptsY, sw, sh);
        const aspect = Math.max(obb.w * sw, obb.h * sh) / Math.max(1, Math.min(obb.w * sw, obb.h * sh));
        // Photo slots have reasonable aspect ratios (<= 3.2:1) and solid rectangularity
        if (aspect > 3.2 || obb.rectangularity < 0.58) continue;

        // Compute internal color variance (uniform placeholder vs textured artwork)
        const avgR = sumR / count;
        const avgG = sumG / count;
        const avgB = sumB / count;
        let varSum = 0;
        const stepSample = Math.max(1, Math.floor(count / 200));
        let sampled = 0;
        for (let k = 0; k < count; k += stepSample) {
          const idx = (ptsY[k] * sw + ptsX[k]) * 4;
          varSum +=
            Math.abs(data[idx] - avgR) +
            Math.abs(data[idx + 1] - avgG) +
            Math.abs(data[idx + 2] - avgB);
          sampled++;
        }
        const avgDev = varSum / Math.max(1, sampled * 3);
        if (avgDev > 18) continue;

        const borderRatio = boundaryChecks > 0 ? edgeBoundaryHits / boundaryChecks : 0;
        const confidence: 'high' | 'suspected' =
          obb.rectangularity >= 0.74 && avgDev <= 9 && borderRatio >= 0.35
            ? 'high'
            : 'suspected';

        // Pick interior seed point at region centroid
        const midIdx = Math.floor(count / 2);
        slots.push({
          id: `slot-${slots.length + 1}`,
          x: obb.x,
          y: obb.y,
          w: obb.w,
          h: obb.h,
          rotation: obb.rotation,
          confidence,
          seedPoint: {
            x: ptsX[midIdx] / sw,
            y: ptsY[midIdx] / sh,
          },
        });
      }
    }
  }

  // Deduplicate heavily overlapping candidate slots (IoU > 0.45 -> keep larger box)
  const deduped: FrameSlotRect[] = [];
  const sortedByArea = [...slots].sort((a, b) => b.w * b.h - a.w * a.h);
  for (const cand of sortedByArea) {
    const overlapsExisting = deduped.some((ex) => {
      const ix1 = Math.max(cand.x, ex.x);
      const iy1 = Math.max(cand.y, ex.y);
      const ix2 = Math.min(cand.x + cand.w, ex.x + ex.w);
      const iy2 = Math.min(cand.y + cand.h, ex.y + ex.h);
      if (ix2 <= ix1 || iy2 <= iy1) return false;
      const inter = (ix2 - ix1) * (iy2 - iy1);
      const minArea = Math.min(cand.w * cand.h, ex.w * ex.h);
      return inter / Math.max(1e-6, minArea) > 0.45;
    });
    if (!overlapsExisting) deduped.push(cand);
  }

  // Sort top-to-bottom, left-to-right and assign 1-based order
  deduped.sort((a, b) => (Math.abs(a.y - b.y) > 0.08 ? a.y - b.y : a.x - b.x));
  const ordered = deduped.map((s, idx) => ({
    ...s,
    id: `slot-${Date.now()}-${idx + 1}`,
    order: idx + 1,
  }));

  let suggestedLayout: PhotostripLayout = 'custom';
  if (ordered.length === 2) suggestedLayout = '2-cut';
  else if (ordered.length === 3) suggestedLayout = '3-cut';
  else if (ordered.length === 4) suggestedLayout = '4-cut';

  return {
    canvasWidth,
    canvasHeight,
    ratioLabel,
    ratioValue,
    suggestedLayout,
    hasExistingTransparency,
    slots: ordered,
    confirmedCount: ordered.filter((s) => s.confidence === 'high').length,
    suspectedCount: ordered.filter((s) => s.confidence === 'suspected').length,
  };
}

/**
 * Magic Wand tool: click any normalized (nx, ny) point on the frame image.
 * Runs color-tolerance flood fill from that point, computes its oriented bounding box,
 * and returns a clean FrameSlotRect with seedPoint preserved for precision alpha cutout.
 */
export async function magicWandSelectSlot(
  imageUrl: string,
  normX: number,
  normY: number,
  tolerance = 22
): Promise<FrameSlotRect | null> {
  const img = await loadImage(imageUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(origW, origH));
  const sw = Math.max(64, Math.round(origW * scale));
  const sh = Math.max(64, Math.round(origH * scale));
  const total = sw * sh;

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  const sx = Math.max(0, Math.min(sw - 1, Math.round(normX * sw)));
  const sy = Math.max(0, Math.min(sh - 1, Math.round(normY * sh)));
  const start = sy * sw + sx;
  const so = start * 4;
  const sr = data[so];
  const sg = data[so + 1];
  const sb = data[so + 2];
  const sa = data[so + 3];

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  visited[start] = 1;

  const ptsX: number[] = [];
  const ptsY: number[] = [];
  const tolSq = tolerance * tolerance * 3;
  const isClickingTransparent = sa < 180;

  while (head < tail) {
    const p = queue[head++];
    const px = p % sw;
    const py = (p - px) / sw;
    ptsX.push(px);
    ptsY.push(py);

    const neighbors = [p - 1, p + 1, p - sw, p + sw];
    for (const np of neighbors) {
      if (np < 0 || np >= total || visited[np]) continue;
      const npx = np % sw;
      if (Math.abs(npx - px) > 1) continue;
      const no = np * 4;
      const match = isClickingTransparent
        ? data[no + 3] < 180
        : (data[no] - sr) ** 2 + (data[no + 1] - sg) ** 2 + (data[no + 2] - sb) ** 2 <= tolSq;
      if (match) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  if (ptsX.length < 30) return null;

  const obb = computeOrientedBox(ptsX, ptsY, sw, sh);
  return {
    id: `wand-${Date.now()}`,
    x: obb.x,
    y: obb.y,
    w: obb.w,
    h: obb.h,
    rotation: obb.rotation,
    confidence: 'high',
    seedPoint: { x: normX, y: normY },
  };
}

/**
 * Converts pixels inside confirmed Photo Slots into true PNG Alpha Transparency
 * while preserving the original file untouched, keeping external artwork/stickers intact,
 * and applying soft anti-aliased edge feathering.
 */
export type CutoutMode = 'chroma-neutral' | 'full-rect' | 'native-alpha';

export async function processFrameTransparency(
  originalImageUrl: string,
  slots: FrameSlotRect[],
  options: { tolerance?: number; featherPx?: number; cutoutMode?: CutoutMode } = {}
): Promise<string> {
  const tolerance = options.tolerance ?? 24;
  const featherPx = options.featherPx ?? 1;
  const cutoutMode: CutoutMode = options.cutoutMode ?? 'chroma-neutral';

  if (cutoutMode === 'native-alpha') {
    return originalImageUrl;
  }

  const img = await loadImage(originalImageUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const aspect = w / Math.max(1, h);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return originalImageUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  // Mask of pixels to make transparent (1 = transparent)
  const cutMask = new Uint8Array(total);

  for (const slot of slots) {
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + slot.h / 2;
    const halfW = slot.w / 2;
    const halfH = slot.h / 2;
    const rad = (-(slot.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Isotropic rotated rectangle check (exact angle regardless of portrait/landscape aspect)
    const isInsideSlot = (px: number, py: number) => {
      const dx = (px / w - cx) * aspect;
      const dy = py / h - cy;
      const u = dx * cos - dy * sin;
      const v = dx * sin + dy * cos;
      return Math.abs(u) <= halfW * aspect && Math.abs(v) <= halfH;
    };

    const diag = Math.hypot(halfW * w, halfH * h) + 4;
    const minX = Math.max(0, Math.floor(cx * w - diag));
    const maxX = Math.min(w - 1, Math.ceil(cx * w + diag));
    const minY = Math.max(0, Math.floor(cy * h - diag));
    const maxY = Math.min(h - 1, Math.ceil(cy * h + diag));

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        if (!isInsideSlot(px, py)) continue;
        const p = py * w + px;

        if (cutoutMode === 'full-rect') {
          cutMask[p] = 1;
        } else {
          // 'chroma-neutral': removes neutral white/gray checkerboard & white/gray placeholders
          // while preserving colorful overlapping stickers (flowers, bows, hearts, pastel borders)!
          const o = p * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          const mx = Math.max(r, g, b);
          const mn = Math.min(r, g, b);
          const chroma = mx - mn;
          const lum = (r + g + b) / 3;
          if (data[o + 3] < 180 || (chroma <= tolerance && lum >= 155)) {
            cutMask[p] = 1;
          }
        }
      }
    }
  }

  // Apply cutMask to alpha channel
  for (let i = 0; i < total; i++) {
    if (cutMask[i] === 1) {
      data[i * 4 + 3] = 0;
    }
  }

  // Clean up isolated 1-2px neutral specks inside cut windows (for chroma-neutral mode)
  if (cutoutMode === 'chroma-neutral') {
    const alphaSnapshot = new Uint8Array(total);
    for (let i = 0; i < total; i++) alphaSnapshot[i] = data[i * 4 + 3];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (alphaSnapshot[i] > 0) {
          const adjZero =
            (alphaSnapshot[i - 1] === 0 ? 1 : 0) +
            (alphaSnapshot[i + 1] === 0 ? 1 : 0) +
            (alphaSnapshot[i - w] === 0 ? 1 : 0) +
            (alphaSnapshot[i + w] === 0 ? 1 : 0);
          if (adjZero >= 3) {
            data[i * 4 + 3] = 0;
          }
        }
      }
    }
  }

  // Optional anti-aliased edge feathering to prevent jagged borders
  if (featherPx > 0) {
    for (let pass = 0; pass < featherPx; pass++) {
      const alphaCopy = new Uint8Array(total);
      for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          if (alphaCopy[i] > 0) {
            const adjZero =
              (alphaCopy[i - 1] === 0 ? 1 : 0) +
              (alphaCopy[i + 1] === 0 ? 1 : 0) +
              (alphaCopy[i - w] === 0 ? 1 : 0) +
              (alphaCopy[i + w] === 0 ? 1 : 0);
            if (adjZero > 0) {
              data[i * 4 + 3] = Math.round(alphaCopy[i] * (1 - adjZero * 0.18));
            }
          }
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}
