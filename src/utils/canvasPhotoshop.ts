function loadImg(src: string): Promise<HTMLImageElement> {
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

export interface ColorAdjustments {
  brightness: number; // 50..150 (100 default)
  contrast: number;   // 50..150 (100 default)
  saturation: number; // 0..200 (100 default)
  hue: number;        // -180..180 (0 default)
}

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
};

export function buildCssFilter(adj: ColorAdjustments): string {
  return `brightness(${adj.brightness}%) contrast(${adj.contrast}%) saturate(${adj.saturation}%) hue-rotate(${adj.hue}deg)`;
}

/**
 * Photoshop Magic Eraser: flood-fill erases connected pixels matching the clicked color to alpha = 0.
 */
export async function magicEraseColorAt(
  imageUrl: string,
  normX: number,
  normY: number,
  tolerance = 24
): Promise<string> {
  const img = await loadImg(imageUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const sx = Math.max(0, Math.min(w - 1, Math.round(normX * w)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(normY * h)));
  const start = sy * w + sx;
  const so = start * 4;
  if (data[so + 3] < 20) return imageUrl;

  const sr = data[so];
  const sg = data[so + 1];
  const sb = data[so + 2];
  const tolSq = tolerance * tolerance * 3;

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  visited[start] = 1;

  while (head < tail) {
    const p = queue[head++];
    const px = p % w;
    data[p * 4 + 3] = 0;

    const neighbors = [p - 1, p + 1, p - w, p + w];
    for (const np of neighbors) {
      if (np < 0 || np >= total || visited[np]) continue;
      const npx = np % w;
      if (Math.abs(npx - px) > 1) continue;
      const no = np * 4;
      if (data[no + 3] < 20) continue;
      const distSq =
        (data[no] - sr) ** 2 + (data[no + 1] - sg) ** 2 + (data[no + 2] - sb) ** 2;
      if (distSq <= tolSq) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Rotate 90deg clockwise, Flip Horizontal, or Flip Vertical.
 */
export async function transformFrameImage(
  imageUrl: string,
  action: 'rotate90' | 'flipH' | 'flipV'
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImg(imageUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const outW = action === 'rotate90' ? h : w;
  const outH = action === 'rotate90' ? w : h;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: imageUrl, width: w, height: h };

  ctx.save();
  if (action === 'rotate90') {
    ctx.translate(outW, 0);
    ctx.rotate(Math.PI / 2);
  } else if (action === 'flipH') {
    ctx.translate(outW, 0);
    ctx.scale(-1, 1);
  } else if (action === 'flipV') {
    ctx.translate(0, outH);
    ctx.scale(1, -1);
  }
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();

  return { dataUrl: canvas.toDataURL('image/png'), width: outW, height: outH };
}

/**
 * Bakes Photoshop color adjustments (Brightness, Contrast, Saturation, Hue) into the PNG
 * while preserving the exact alpha channel!
 */
export async function bakeColorAdjustments(
  imageUrl: string,
  adj: ColorAdjustments
): Promise<string> {
  const img = await loadImg(imageUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.filter = buildCssFilter(adj);
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';
  return canvas.toDataURL('image/png');
}

/**
 * Stamps cute styled text directly onto the frame image at normalized (normX, normY).
 */
export async function stampTextOnFrame(
  imageUrl: string,
  options: {
    text: string;
    normX: number;
    normY: number;
    fontSizePct: number; // e.g. 5 => 5% of width
    color: string;
  }
): Promise<string> {
  const img = await loadImg(imageUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.drawImage(img, 0, 0, w, h);

  const fontPx = Math.max(16, Math.round((options.fontSizePct / 100) * w));
  ctx.save();
  ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, Math.round(fontPx * 0.14));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeText(options.text, options.normX * w, options.normY * h);
  ctx.fillStyle = options.color;
  ctx.fillText(options.text, options.normX * w, options.normY * h);
  ctx.restore();

  return canvas.toDataURL('image/png');
}
