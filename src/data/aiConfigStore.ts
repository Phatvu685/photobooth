import { LIVE_BEAUTY_PRESETS, type LiveBeautyPresetId } from '../utils/aiPhotoFx';
import { VIRTUAL_BG_THEMES, type VirtualBgTheme } from '../utils/liveVirtualBg';
import { AR_FACE_FILTERS, type ArFaceFilterItem } from '../utils/liveArFaceFilter';

export interface AiBeautyPresetRecord {
  id: string;
  label: string;
  brightness: number; // 0.95..1.25
  contrast: number;   // 0.88..1.10
  saturate: number;   // 0.95..1.25
  skinSmooth: number; // 0..0.60
  warmth: number;     // 0..0.25
  active: boolean;
  isDefault?: boolean;
}

export interface AiVirtualBgRecord extends Omit<VirtualBgTheme, 'id'> {
  id: string;
  active: boolean;
  isDefault?: boolean;
}

export type ArCustomAnchor = 'head_top' | 'eyes' | 'cheeks' | 'cheeks_pair' | 'nose' | 'full_face';

const ICON_PACK_AR_FILTERS: AiArFilterRecord[] = [
  { id: 'ar-tai-cun-nau', label: 'Tai cún nâu', emoji: '🐶', desc: 'Tai cún dễ thương', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-cun-nau.png', customAnchor: 'head_top', customScale: 1.05 },
  { id: 'ar-sung-ky-lan', label: 'Sừng kỳ lân', emoji: '🦄', desc: 'Sừng kỳ lân pastel', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-sung-ky-lan.png', customAnchor: 'head_top', customScale: 0.9 },
  { id: 'ar-tai-meo-hong', label: 'Tai mèo hồng tím', emoji: '🐱', desc: 'Tai mèo pastel', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-meo-hong.png', customAnchor: 'head_top', customScale: 0.95 },
  { id: 'ar-meo-hong-mini', label: 'Mèo hồng mini', emoji: '🌸', desc: 'Tai & ria mèo hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-hong-mini.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-tai-tho-trang', label: 'Tai thỏ trắng', emoji: '🐰', desc: 'Tai thỏ trắng hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-tho-trang.png', customAnchor: 'head_top', customScale: 0.92 },
  { id: 'ar-cun-dom-kinh', label: 'Cún đốm đeo kính', emoji: '🐾', desc: 'Tai cún & kính tròn', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-cun-dom-kinh.png', customAnchor: 'full_face', customScale: 1.02 },
  { id: 'ar-meo-soc-do', label: 'Mèo sọc đỏ nơ', emoji: '🎀', desc: 'Tai mèo sọc đỏ & nơ', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-soc-do.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-tai-gau-nau', label: 'Tai gấu nâu', emoji: '🐻', desc: 'Tai gấu nâu tròn', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-gau-nau.png', customAnchor: 'head_top', customScale: 1.0 },
  { id: 'ar-heo-hong-kinh', label: 'Heo hồng đeo kính', emoji: '🐷', desc: 'Tai heo & kính tròn', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-heo-hong-kinh.png', customAnchor: 'full_face', customScale: 1.02 },
  { id: 'ar-tho-no-hong', label: 'Thỏ nơ hồng ria', emoji: '🎀', desc: 'Thỏ nơ hồng cute', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-no-hong.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-meo-den-ria', label: 'Mèo đen & ria', emoji: '🐱', desc: 'Tai mèo đen + ria', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-den-ria.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-ma-hong-glow', label: 'Má hồng phát sáng', emoji: '💗', desc: 'Má hồng glow Hàn Quốc', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-ma-hong-glow.png', customAnchor: 'cheeks_pair', customScale: 1.0 },
  { id: 'ar-kinh-ram-den', label: 'Kính râm mắt mèo', emoji: '🕶️', desc: 'Kính đen thời trang', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-ram-den.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-meo-chuong-vang', label: 'Tai mèo chuông vàng', emoji: '🔔', desc: 'Tai mèo & vòng chuông', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-chuong-vang.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-meo-dau-tay', label: 'Mèo dâu tây hồng', emoji: '🍓', desc: 'Mèo & sticker dâu tây', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-dau-tay.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-meo-trang-ria', label: 'Mèo trắng lông mịn', emoji: '🐱', desc: 'Tai mèo trắng hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-trang-ria.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-rau-meo-tim', label: 'Mũi tim & ria mèo', emoji: '🖤', desc: 'Mũi tim đen + ria mèo', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-rau-meo-tim.png', customAnchor: 'nose', customScale: 1.0 },
  { id: 'ar-tai-meo-toi-gian', label: 'Mèo nét mảnh', emoji: '🐈', desc: 'Tai mèo tối giản', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-meo-toi-gian.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-tai-tho-cup', label: 'Tai thỏ cụp hồng', emoji: '🐰', desc: 'Tai thỏ cụp dễ thương', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-tho-cup.png', customAnchor: 'head_top', customScale: 0.92 },
  { id: 'ar-tai-tho-tim', label: 'Tai thỏ hồng tim', emoji: '💖', desc: 'Tai thỏ hồng bay tim', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tai-tho-tim.png', customAnchor: 'head_top', customScale: 0.95 },
  { id: 'ar-meo-mui-hong', label: 'Mèo trắng mũi hồng', emoji: '😺', desc: 'Tai mèo & mũi tim hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-meo-mui-hong.png', customAnchor: 'full_face', customScale: 1.0 },
  { id: 'ar-kinh-01-phi-cong', label: 'Kính phi công đen', emoji: '🕶️', desc: 'Kính phi công ngầu', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-01-phi-cong.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-02-canh-vang', label: 'Kính cánh thiên thần', emoji: '👼', desc: 'Kính tròn cánh vàng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-02-canh-vang.png', customAnchor: 'eyes', customScale: 1.04 },
  { id: 'ar-kinh-03-moi-do', label: 'Kính môi đỏ cá tính', emoji: '💋', desc: 'Kính hình đôi môi đỏ', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-03-moi-do.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-04-pixel', label: 'Kính Pixel ngầu', emoji: '👾', desc: 'Kính 8-bit Thug Life', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-04-pixel.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-05-tron-nau', label: 'Kính tròn da báo', emoji: '🤎', desc: 'Kính tròn cổ điển', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-05-tron-nau.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-06-tim-hong', label: 'Kính tim hồng', emoji: '🩷', desc: 'Kính trái tim hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-06-tim-hong.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-07-tai-tho-xanh', label: 'Kính tai thỏ xanh', emoji: '🐰', desc: 'Kính bàn tay chữ V', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-07-tai-tho-xanh.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-08-sao-hong', label: 'Kính sao hồng neon', emoji: '⭐', desc: 'Kính ngôi sao hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-08-sao-hong.png', customAnchor: 'eyes', customScale: 1.04 },
  { id: 'ar-kinh-09-dinh-da', label: 'Kính đính đá đen', emoji: '✨', desc: 'Kính bản to lấp lánh', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-09-dinh-da.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-10-xanh-pastel', label: 'Kính xanh pastel', emoji: '🩵', desc: 'Kính vuông xanh dịu', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-10-xanh-pastel.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-11-sao-tim', label: 'Kính ngôi sao tím', emoji: '💜', desc: 'Kính ngôi sao pastel', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-11-sao-tim.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-12-hoa-cuc', label: 'Kính hoa cúc vàng', emoji: '🌼', desc: 'Kính hoa cúc mùa hè', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-12-hoa-cuc.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-13-hong-hoa', label: 'Kính hồng họa tiết', emoji: '🎀', desc: 'Kính mắt mèo hoa hồng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-13-hong-hoa.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-14-da-bao', label: 'Kính mắt mèo da báo', emoji: '🐆', desc: 'Kính da báo sang chảnh', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-14-da-bao.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-15-hoa-hong', label: 'Kính chấm bi hồng', emoji: '🌸', desc: 'Kính tròn viền chấm bi', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-15-hoa-hong.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-16-xanh-bien', label: 'Kính phi công xanh', emoji: '💙', desc: 'Kính xanh biển mát mắt', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-16-xanh-bien.png', customAnchor: 'eyes', customScale: 1.0 },
  { id: 'ar-kinh-17-tim-do', label: 'Kính tim đỏ xinh', emoji: '❤️', desc: 'Kính trái tim đỏ chấm bi', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-17-tim-do.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-kinh-18-hoa-xanh', label: 'Kính hoa xanh lá', emoji: '🍀', desc: 'Kính xanh lá mùa hè', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-kinh-18-hoa-xanh.png', customAnchor: 'eyes', customScale: 1.02 },
  { id: 'ar-tho-01-gio-tay', label: 'Thỏ trắng giơ tay', emoji: '🐰', desc: 'Sticker thỏ ngồi đỉnh đầu', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-01-gio-tay.png', customAnchor: 'head_top', customScale: 0.62 },
  { id: 'ar-tho-02-om-ca-rot', label: 'Thỏ ôm cà rốt', emoji: '🥕', desc: 'Sticker thỏ cà rốt', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-02-om-ca-rot.png', customAnchor: 'head_top', customScale: 0.62 },
  { id: 'ar-tho-03-om-tim', label: 'Thỏ ôm tim đỏ', emoji: '❤️', desc: 'Sticker thỏ thả tim', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-03-om-tim.png', customAnchor: 'head_top', customScale: 0.62 },
  { id: 'ar-tho-04-vo-trung', label: 'Thỏ nở vỏ trứng', emoji: '🥚', desc: 'Sticker thỏ trứng cute', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-04-vo-trung.png', customAnchor: 'head_top', customScale: 0.62 },
  { id: 'ar-tho-05-nam-ca-rot', label: 'Thỏ nằm cà rốt', emoji: '🥕', desc: 'Sticker thỏ nằm trên đầu', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-05-nam-ca-rot.png', customAnchor: 'head_top', customScale: 0.66 },
  { id: 'ar-tho-06-mat-trang', label: 'Thỏ ngủ mặt trăng', emoji: '🌙', desc: 'Sticker thỏ mặt trăng', active: true, isDefault: true, customImageUrl: '/ar-stickers/ar-tho-06-mat-trang.png', customAnchor: 'head_top', customScale: 0.66 },
];

export interface AiArFilterRecord extends Omit<ArFaceFilterItem, 'id'> {
  id: string;
  active: boolean;
  isDefault?: boolean;
  customImageUrl?: string; // Optional custom transparent PNG uploaded by Admin
  customAnchor?: ArCustomAnchor;
  customScale?: number; // 0.6..2.2
}

export interface AiPoseThemeRecord {
  id: string;
  label: string;
  emoji: string;
  promptTheme: string;
  peopleCount: number;
  active: boolean;
  isDefault?: boolean;
}

export interface AiStudioConfig {
  beautyPresets: AiBeautyPresetRecord[];
  virtualBgs: AiVirtualBgRecord[];
  arFilters: AiArFilterRecord[];
  poseThemes: AiPoseThemeRecord[];
}

export const AI_CONFIG_STORAGE_KEY = 'lumibooth_ai_config_v1';
export const AI_CONFIG_EVENT = 'lumibooth-ai-config-updated';

export function getDefaultAiConfig(): AiStudioConfig {
  const defaultBeautyKeys: { id: LiveBeautyPresetId; label: string }[] = [
    { id: 'soft', label: 'Nhẹ' },
    { id: 'korean', label: 'Chuẩn Hàn' },
    { id: 'glow', label: 'Trắng sáng' },
  ];

  const beautyPresets: AiBeautyPresetRecord[] = defaultBeautyKeys.map(({ id, label }) => {
    const p = LIVE_BEAUTY_PRESETS[id];
    return {
      id,
      label,
      brightness: p.brightness,
      contrast: p.contrast,
      saturate: p.saturate,
      skinSmooth: p.skinSmooth,
      warmth: p.warmth,
      active: true,
      isDefault: true,
    };
  });

  const virtualBgs: AiVirtualBgRecord[] = VIRTUAL_BG_THEMES.filter((b) => b.id !== 'off').map(
    (b) => ({
      ...b,
      active: true,
      isDefault: true,
    })
  );

  const arFilters: AiArFilterRecord[] = [
    ...ICON_PACK_AR_FILTERS,
    ...AR_FACE_FILTERS.filter((f) => f.id !== 'off').map((f) => ({
      ...f,
      active: true,
      isDefault: true,
    })),
  ];

  const poseThemes: AiPoseThemeRecord[] = [
    {
      id: 'cute',
      label: 'Dễ thương',
      emoji: '🐰',
      promptTheme: 'dễ thương pastel kiểu Hàn Quốc',
      peopleCount: 1,
      active: true,
      isDefault: true,
    },
    {
      id: 'couple',
      label: 'Cặp đôi',
      emoji: '💑',
      promptTheme: 'cặp đôi ngọt ngào lãng mạn',
      peopleCount: 2,
      active: true,
      isDefault: true,
    },
    {
      id: 'bestie',
      label: 'Bạn thân',
      emoji: '👯‍♀️',
      promptTheme: 'bạn thân vui nhộn năng động',
      peopleCount: 2,
      active: true,
      isDefault: true,
    },
  ];

  return { beautyPresets, virtualBgs, arFilters, poseThemes };
}

export function loadAiConfig(): AiStudioConfig {
  const defaults = getDefaultAiConfig();
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AiStudioConfig>;
    const savedAr = Array.isArray(parsed.arFilters) ? parsed.arFilters : defaults.arFilters;
    const iconScaleById = new Map(ICON_PACK_AR_FILTERS.map((f) => [f.id, f]));
    // Sync recalibrated default scales for built-in icon pack while keeping user's active/custom edits
    const normalizedSavedAr = savedAr.map((f) => {
      const def = iconScaleById.get(f.id);
      if (def && f.isDefault) {
        return { ...f, customScale: def.customScale, customAnchor: def.customAnchor };
      }
      return f;
    });
    const savedArIds = new Set(normalizedSavedAr.map((f) => f.id));
    const missingIconFilters = ICON_PACK_AR_FILTERS.filter((f) => !savedArIds.has(f.id));
    const mergedArFilters =
      missingIconFilters.length > 0 ? [...missingIconFilters, ...normalizedSavedAr] : normalizedSavedAr;

    return {
      beautyPresets:
        Array.isArray(parsed.beautyPresets) && parsed.beautyPresets.length > 0
          ? parsed.beautyPresets
          : defaults.beautyPresets,
      virtualBgs: Array.isArray(parsed.virtualBgs) ? parsed.virtualBgs : defaults.virtualBgs,
      arFilters: mergedArFilters,
      poseThemes:
        Array.isArray(parsed.poseThemes) && parsed.poseThemes.length > 0
          ? parsed.poseThemes
          : defaults.poseThemes,
    };
  } catch {
    return defaults;
  }
}

export function saveAiConfig(config: AiStudioConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(AI_CONFIG_EVENT, { detail: config }));
  } catch {
    // ignore quota errors
  }
}
