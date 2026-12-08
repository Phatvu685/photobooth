import type { FrameSlotRect, PhotostripLayout } from '../types/studio';

export interface DetectedFrameMeta {
  width: number;
  height: number;
  ratioValue: number;
  ratioLabel: string;
  orientation: 'landscape' | 'portrait' | 'square';
  suggestedLayout: PhotostripLayout;
  hasTransparency: boolean;
  detectedSlots: FrameSlotRect[];
}

const KNOWN_RATIOS: { label: string; value: number }[] = [
  { label: '16:9', value: 16 / 9 },
  { label: '3:2', value: 3 / 2 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
  { label: '3:4', value: 3 / 4 },
  { label: '2:3', value: 2 / 3 },
  { label: '9:16', value: 9 / 16 },
  { label: '2:6', value: 2 / 6 },
];

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function detectRatioLabel(width: number, height: number): string {
  if (!width || !height) return '4:3';
  const ratio = width / height;

  // Match against standard photography / photobooth ratios within 6% tolerance
  let best = KNOWN_RATIOS[0];
  let bestDiff = Infinity;
  for (const item of KNOWN_RATIOS) {
    const diff = Math.abs(ratio - item.value) / item.value;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = item;
    }
  }
  if (bestDiff <= 0.065) {
    return best.label;
  }

  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 20 && rh <= 20) {
    return `${rw}:${rh}`;
  }
  return `${ratio.toFixed(2)}:1`;
}

export function detectFrameImageMeta(dataUrl: string): Promise<DetectedFrameMeta> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const ratioValue = width / height;
      const ratioLabel = detectRatioLabel(width, height);

      let orientation: DetectedFrameMeta['orientation'] = 'portrait';
      if (ratioValue > 1.08) orientation = 'landscape';
      else if (ratioValue >= 0.92) orientation = 'square';

      let suggestedLayout: PhotostripLayout = '4-cut';
      if (ratioValue >= 0.65) {
        suggestedLayout = '2-cut';
      } else if (ratioValue >= 0.5) {
        suggestedLayout = '3-cut';
      } else {
        suggestedLayout = '4-cut';
      }

      // Scan alpha channel on a downsampled grid to detect transparent photo windows (connected components)
      let hasTransparency = false;
      const detectedSlots: FrameSlotRect[] = [];
      try {
        const sampleW = 160;
        const sampleH = Math.max(40, Math.round((height / width) * sampleW));
        const canvas = document.createElement('canvas');
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, sampleW, sampleH);
          const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
          const total = sampleW * sampleH;
          const mask = new Uint8Array(total);
          let transPixels = 0;

          for (let i = 0; i < total; i++) {
            if (pixels[i * 4 + 3] < 180) {
              mask[i] = 1;
              transPixels++;
            }
          }

          hasTransparency = transPixels / total >= 0.03;

          if (hasTransparency) {
            const visited = new Uint8Array(total);
            const queue = new Int32Array(total);

            for (let y = 1; y < sampleH - 1; y++) {
              for (let x = 1; x < sampleW - 1; x++) {
                const start = y * sampleW + x;
                if (mask[start] === 1 && visited[start] === 0) {
                  let head = 0;
                  let tail = 0;
                  queue[tail++] = start;
                  visited[start] = 1;

                  let minX = x;
                  let maxX = x;
                  let minY = y;
                  let maxY = y;
                  let count = 0;
                  let touchesBorder = false;

                  while (head < tail) {
                    const p = queue[head++];
                    const px = p % sampleW;
                    const py = (p - px) / sampleW;
                    count++;
                    if (px < minX) minX = px;
                    if (px > maxX) maxX = px;
                    if (py < minY) minY = py;
                    if (py > maxY) maxY = py;
                    if (px === 0 || py === 0 || px === sampleW - 1 || py === sampleH - 1) {
                      touchesBorder = true;
                    }

                    const neighbors = [p - 1, p + 1, p - sampleW, p + sampleW];
                    for (const np of neighbors) {
                      if (np >= 0 && np < total && mask[np] === 1 && visited[np] === 0) {
                        visited[np] = 1;
                        queue[tail++] = np;
                      }
                    }
                  }

                  // Keep interior transparent holes larger than 1.5% of image area
                  if (!touchesBorder && count / total >= 0.015) {
                    const pad = 0.008;
                    detectedSlots.push({
                      x: Math.max(0, minX / sampleW - pad),
                      y: Math.max(0, minY / sampleH - pad),
                      w: Math.min(1, (maxX - minX + 1) / sampleW + pad * 2),
                      h: Math.min(1, (maxY - minY + 1) / sampleH + pad * 2),
                      rotation: 0,
                    });
                  }
                }
              }
            }

            // Sort detected windows cleanly top-to-bottom, left-to-right
            detectedSlots.sort((a, b) =>
              Math.abs(a.y - b.y) > 0.08 ? a.y - b.y : a.x - b.x
            );
          }
        }
      } catch {
        hasTransparency = false;
      }

      if (detectedSlots.length === 2) suggestedLayout = '2-cut';
      else if (detectedSlots.length === 3) suggestedLayout = '3-cut';
      else if (detectedSlots.length >= 4) suggestedLayout = '4-cut';

      resolve({
        width,
        height,
        ratioValue,
        ratioLabel,
        orientation,
        suggestedLayout,
        hasTransparency,
        detectedSlots,
      });
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
