// Client-side high-resolution Canvas 2D photo utilities for Studio AI Magic Lab

export interface RetouchRecipe {
  brightness: number;
  contrast: number;
  saturate: number;
  skinSmooth: number;
  warmth: number;
  sharpen: number;
}

export type LiveBeautyPresetId = 'off' | 'soft' | 'korean' | 'glow';

export interface LiveBeautyConfig {
  enabled: boolean;
  preset: LiveBeautyPresetId;
  brightness: number; // 0.95..1.25
  contrast: number;   // 0.88..1.10
  saturate: number;   // 0.95..1.25
  skinSmooth: number; // 0..0.60
  warmth: number;     // 0..0.25
  blemishConceal?: number; // 0..1 (che khuyết điểm & quầng thâm mắt)
  faceSlim?: number;       // 0..1 (thon gọn mặt V-line)
}

export const LIVE_BEAUTY_PRESETS: Record<LiveBeautyPresetId, LiveBeautyConfig> = {
  off: {
    enabled: false,
    preset: 'off',
    brightness: 1,
    contrast: 1,
    saturate: 1,
    skinSmooth: 0,
    warmth: 0,
    blemishConceal: 0,
    faceSlim: 0,
  },
  soft: {
    enabled: true,
    preset: 'soft',
    brightness: 1.05,
    contrast: 0.98,
    saturate: 1.05,
    skinSmooth: 0.22,
    warmth: 0.06,
    blemishConceal: 0.25,
    faceSlim: 0.15,
  },
  korean: {
    enabled: true,
    preset: 'korean',
    brightness: 1.1,
    contrast: 0.96,
    saturate: 1.09,
    skinSmooth: 0.36,
    warmth: 0.1,
    blemishConceal: 0.42,
    faceSlim: 0.28,
  },
  glow: {
    enabled: true,
    preset: 'glow',
    brightness: 1.16,
    contrast: 0.94,
    saturate: 1.12,
    skinSmooth: 0.46,
    warmth: 0.14,
    blemishConceal: 0.58,
    faceSlim: 0.36,
  },
};

export function buildLiveBeautyCssFilter(cfg: LiveBeautyConfig): string {
  if (!cfg.enabled || cfg.preset === 'off') return '';
  return `brightness(${cfg.brightness.toFixed(2)}) contrast(${cfg.contrast.toFixed(
    2
  )}) saturate(${cfg.saturate.toFixed(2)})`;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Downscale a photo to a compact JPEG (<= 480px) for fast Gemini Vision analysis
 */
export async function downscaleForVision(src: string, maxDim = 480): Promise<string> {
  const img = await loadImg(src);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 640) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 480) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.78);
}

/**
 * 1. AI Korean Studio Beauty Retouch (natural skin softening + studio lighting + clarity)
 */
export async function applyKoreanBeautyRetouch(
  src: string,
  recipe: Partial<RetouchRecipe> = {}
): Promise<string> {
  const img = await loadImg(src);
  const w = img.naturalWidth || 1200;
  const h = img.naturalHeight || 900;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  const brightness = recipe.brightness ?? 1.07;
  const contrast = recipe.contrast ?? 1.03;
  const saturate = recipe.saturate ?? 1.08;
  const skinSmooth = recipe.skinSmooth ?? 0.35;
  const warmth = recipe.warmth ?? 0.08;

  // Base balanced studio exposure
  ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';

  // Soft-light dreamy Korean skin-smoothing bloom pass
  const blurCanvas = document.createElement('canvas');
  blurCanvas.width = w;
  blurCanvas.height = h;
  const bCtx = blurCanvas.getContext('2d');
  if (bCtx) {
    bCtx.filter = `blur(${Math.max(4, Math.round(w * 0.008))}px) brightness(1.06)`;
    bCtx.drawImage(img, 0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = skinSmooth;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(blurCanvas, 0, 0);
    ctx.restore();
  }

  // Subtle rosy Korean studio warmth gradient
  if (warmth > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = Math.min(0.35, warmth * 2.5);
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.38, w * 0.1, w * 0.5, h * 0.5, w * 0.75);
    grad.addColorStop(0, '#FFF1F7');
    grad.addColorStop(1, '#FFD5E8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * 2. AI Virtual Studio Backdrop Swap & Atmospheric Lighting
 */
export async function applyStudioBackgroundFx(
  src: string,
  preset: 'pastel' | 'beach' | 'seoul' | 'wedding' | 'birthday'
): Promise<string> {
  const img = await loadImg(src);
  const w = img.naturalWidth || 1200;
  const h = img.naturalHeight || 900;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  const palettes: Record<
    typeof preset,
    { c1: string; c2: string; c3: string; bokeh: string[]; filter: string }
  > = {
    pastel: {
      c1: '#FFD9EC',
      c2: '#F6E6FF',
      c3: '#FFF4FA',
      bokeh: ['rgba(255,255,255,0.55)', 'rgba(236,114,168,0.28)'],
      filter: 'brightness(1.06) saturate(1.08)',
    },
    beach: {
      c1: '#7DD3FC',
      c2: '#FDE68A',
      c3: '#FBCFE8',
      bokeh: ['rgba(255,250,210,0.5)', 'rgba(125,211,252,0.32)'],
      filter: 'brightness(1.08) contrast(1.04) saturate(1.16)',
    },
    seoul: {
      c1: '#F5E6D3',
      c2: '#E9D5C0',
      c3: '#FFF8F0',
      bokeh: ['rgba(255,244,224,0.5)', 'rgba(217,175,130,0.25)'],
      filter: 'brightness(1.04) contrast(0.98) sepia(0.14) saturate(1.05)',
    },
    wedding: {
      c1: '#FFF5F8',
      c2: '#FCE7F3',
      c3: '#FDF2F8',
      bokeh: ['rgba(255,255,255,0.72)', 'rgba(244,180,210,0.35)'],
      filter: 'brightness(1.08) contrast(0.96) saturate(1.04)',
    },
    birthday: {
      c1: '#F9A8D4',
      c2: '#C4B5FD',
      c3: '#FDE68A',
      bokeh: ['rgba(253,224,71,0.45)', 'rgba(244,114,182,0.38)', 'rgba(167,139,250,0.35)'],
      filter: 'brightness(1.07) saturate(1.18)',
    },
  };

  const p = palettes[preset] || palettes.pastel;

  // Draw backdrop scene
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, p.c1);
  bgGrad.addColorStop(0.55, p.c2);
  bgGrad.addColorStop(1, p.c3);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft studio portrait feather mask so center subject stays crisp while edges blend into backdrop
  const subjectCanvas = document.createElement('canvas');
  subjectCanvas.width = w;
  subjectCanvas.height = h;
  const sCtx = subjectCanvas.getContext('2d');
  if (sCtx) {
    sCtx.filter = p.filter;
    sCtx.drawImage(img, 0, 0, w, h);
    sCtx.filter = 'none';
    sCtx.globalCompositeOperation = 'destination-in';
    const mask = sCtx.createRadialGradient(
      w * 0.5,
      h * 0.54,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.52,
      Math.max(w, h) * 0.62
    );
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.72, 'rgba(0,0,0,0.92)');
    mask.addColorStop(1, 'rgba(0,0,0,0.18)');
    sCtx.fillStyle = mask;
    sCtx.fillRect(0, 0, w, h);
    ctx.drawImage(subjectCanvas, 0, 0);
  }

  // Dreamy bokeh circles around the perimeter
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const dist = 0.42 + (i % 3) * 0.08;
    const bx = w * (0.5 + Math.cos(angle) * dist);
    const by = h * (0.5 + Math.sin(angle) * dist);
    const r = Math.min(w, h) * (0.03 + (i % 4) * 0.018);
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = p.bokeh[i % p.bokeh.length];
    ctx.fill();
  }
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * 3. AI Artistic Style Filter (Chibi / Anime / Watercolor / K-Pop / Vintage 90s)
 */
export async function applyAiStylizeFx(
  src: string,
  preset: 'chibi' | 'anime' | 'watercolor' | 'kpop' | 'vintage90s'
): Promise<string> {
  const img = await loadImg(src);
  const w = img.naturalWidth || 1200;
  const h = img.naturalHeight || 900;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  if (preset === 'chibi') {
    ctx.filter = 'brightness(1.1) contrast(1.06) saturate(1.32)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    // Soft pastel cel-blush glow
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#FFD1E8';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (preset === 'anime') {
    ctx.filter = 'brightness(1.08) contrast(1.18) saturate(1.35)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    // Luminous anime highlight pass
    const bloom = document.createElement('canvas');
    bloom.width = w;
    bloom.height = h;
    const bCtx = bloom.getContext('2d');
    if (bCtx) {
      bCtx.filter = `blur(${Math.max(6, Math.round(w * 0.01))}px) brightness(1.15) saturate(1.4)`;
      bCtx.drawImage(img, 0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = 0.34;
      ctx.drawImage(bloom, 0, 0);
      ctx.restore();
    }
  } else if (preset === 'watercolor') {
    ctx.filter = 'brightness(1.09) contrast(0.92) saturate(1.22)';
    ctx.drawImage(img, 0, 0, w, h);
    const wash = document.createElement('canvas');
    wash.width = w;
    wash.height = h;
    const wCtx = wash.getContext('2d');
    if (wCtx) {
      wCtx.filter = `blur(${Math.max(8, Math.round(w * 0.014))}px) saturate(1.35)`;
      wCtx.drawImage(img, 0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.drawImage(wash, 0, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.16;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#FDE2F3');
    grad.addColorStop(0.5, '#E0F2FE');
    grad.addColorStop(1, '#FEF3C7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (preset === 'kpop') {
    ctx.filter = 'brightness(1.06) contrast(1.14) saturate(1.16)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    // Editorial glossy pink-violet rim light
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rim = ctx.createLinearGradient(0, 0, w, h);
    rim.addColorStop(0, 'rgba(236, 101, 169, 0.24)');
    rim.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    rim.addColorStop(1, 'rgba(139, 92, 246, 0.22)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else {
    // vintage90s: Kodak Portra analog warmth + light leak + subtle grain
    ctx.filter = 'brightness(1.03) contrast(0.95) sepia(0.24) saturate(0.92)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const leak = ctx.createLinearGradient(0, 0, w * 0.45, h);
    leak.addColorStop(0, 'rgba(255, 132, 75, 0.26)');
    leak.addColorStop(0.45, 'rgba(255, 200, 140, 0.08)');
    leak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.94);
}
