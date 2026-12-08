import React, { useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  getDefaultAiConfig,
  loadAiConfig,
  saveAiConfig,
  type AiArFilterRecord,
  type AiBeautyPresetRecord,
  type AiPoseThemeRecord,
  type AiStudioConfig,
  type AiVirtualBgRecord,
  type ArCustomAnchor,
} from '../../data/aiConfigStore';

interface AdminAiTabProps {
  onToast: (msg: string) => void;
}

type AiSubTab = 'beauty' | 'backgrounds' | 'ar_filters' | 'poses';

const ANCHOR_LABELS: Record<ArCustomAnchor, string> = {
  head_top: 'Đỉnh đầu (Tai / Mũ / Nơ)',
  eyes: 'Vùng mắt (Mắt kính)',
  cheeks: 'Gò má (Sticker đôi)',
  cheeks_pair: 'Hai gò má (Má hồng đôi)',
  nose: 'Sống mũi & Ria mèo',
  full_face: 'Toàn khuôn mặt (Tai + Kính / Ria)',
};

function readFileAsDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return resolve(raw);
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
        resolve(c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.9));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const AdminAiTab: React.FC<AdminAiTabProps> = ({ onToast }) => {
  const [config, setConfig] = useState<AiStudioConfig>(() => loadAiConfig());
  const [subTab, setSubTab] = useState<AiSubTab>('beauty');

  const persist = (next: AiStudioConfig) => {
    setConfig(next);
    saveAiConfig(next);
  };

  // ==================== 1. BEAUTY PRESET CRUD STATE ====================
  const [beautyFormOpen, setBeautyFormOpen] = useState(false);
  const [editingBeautyId, setEditingBeautyId] = useState<string | null>(null);
  const [bLabel, setBLabel] = useState('');
  const [bSmooth, setBSmooth] = useState(36);
  const [bBright, setBBright] = useState(110);
  const [bWarmth, setBWarmth] = useState(10);
  const [bContrast, setBContrast] = useState(96);
  const [bSaturate, setBSaturate] = useState(108);

  const openBeautyForm = (item?: AiBeautyPresetRecord) => {
    if (item) {
      setEditingBeautyId(item.id);
      setBLabel(item.label);
      setBSmooth(Math.round(item.skinSmooth * 100));
      setBBright(Math.round(item.brightness * 100));
      setBWarmth(Math.round(item.warmth * 100));
      setBContrast(Math.round(item.contrast * 100));
      setBSaturate(Math.round(item.saturate * 100));
    } else {
      setEditingBeautyId(null);
      setBLabel('');
      setBSmooth(38);
      setBBright(112);
      setBWarmth(10);
      setBContrast(96);
      setBSaturate(108);
    }
    setBeautyFormOpen(true);
  };

  const handleSaveBeauty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bLabel.trim()) return;
    const record: AiBeautyPresetRecord = {
      id: editingBeautyId || `beauty-${Date.now()}`,
      label: bLabel.trim(),
      skinSmooth: bSmooth / 100,
      brightness: bBright / 100,
      warmth: bWarmth / 100,
      contrast: bContrast / 100,
      saturate: bSaturate / 100,
      active: true,
    };
    const nextList = editingBeautyId
      ? config.beautyPresets.map((p) => (p.id === editingBeautyId ? { ...p, ...record } : p))
      : [...config.beautyPresets, record];
    persist({ ...config, beautyPresets: nextList });
    setBeautyFormOpen(false);
    onToast(editingBeautyId ? `Đã cập nhật gói "${record.label}"!` : `Đã thêm gói Làm đẹp "${record.label}"!`);
  };

  // ==================== 2. VIRTUAL BACKGROUND CRUD STATE ====================
  const [bgFormOpen, setBgFormOpen] = useState(false);
  const [editingBgId, setEditingBgId] = useState<string | null>(null);
  const [bgLabel, setBgLabel] = useState('');
  const [bgEmoji, setBgEmoji] = useState('✨');
  const [bgImageUrl, setBgImageUrl] = useState('');
  const [bgAmbientColor, setBgAmbientColor] = useState('#FFE2F0');
  const [bgAmbientAlpha, setBgAmbientAlpha] = useState(12);
  const [bgBlurPx, setBgBlurPx] = useState(1.5);

  const openBgForm = (item?: AiVirtualBgRecord) => {
    if (item) {
      setEditingBgId(item.id);
      setBgLabel(item.label);
      setBgEmoji(item.emoji);
      setBgImageUrl(item.imageUrl || '');
      setBgAmbientColor(item.ambientColor);
      setBgAmbientAlpha(Math.round(item.ambientAlpha * 100));
      setBgBlurPx(item.bgBlurPx);
    } else {
      setEditingBgId(null);
      setBgLabel('');
      setBgEmoji('🌸');
      setBgImageUrl('');
      setBgAmbientColor('#FFE2F0');
      setBgAmbientAlpha(12);
      setBgBlurPx(1.4);
    }
    setBgFormOpen(true);
  };

  const handleSaveBg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bgLabel.trim() || !bgImageUrl.trim()) {
      onToast('Vui lòng nhập tên phông và tải ảnh nền!');
      return;
    }
    const record: AiVirtualBgRecord = {
      id: editingBgId || `bg-${Date.now()}`,
      label: bgLabel.trim(),
      emoji: bgEmoji.trim() || '✨',
      imageUrl: bgImageUrl.trim(),
      ambientColor: bgAmbientColor,
      ambientAlpha: bgAmbientAlpha / 100,
      bgBlurPx,
      active: true,
    };
    const nextList = editingBgId
      ? config.virtualBgs.map((b) => (b.id === editingBgId ? { ...b, ...record } : b))
      : [record, ...config.virtualBgs];
    persist({ ...config, virtualBgs: nextList });
    setBgFormOpen(false);
    onToast(editingBgId ? `Đã cập nhật phông "${record.label}"!` : `Đã thêm phông nền "${record.label}"!`);
  };

  // ==================== 3. AR FACE FILTER CRUD STATE ====================
  const [arFormOpen, setArFormOpen] = useState(false);
  const [editingArId, setEditingArId] = useState<string | null>(null);
  const [arLabel, setArLabel] = useState('');
  const [arEmoji, setArEmoji] = useState('🎀');
  const [arDesc, setArDesc] = useState('');
  const [arImageUrl, setArImageUrl] = useState('');
  const [arAnchor, setArAnchor] = useState<ArCustomAnchor>('head_top');
  const [arScale, setArScale] = useState(1.25);

  const openArForm = (item?: AiArFilterRecord) => {
    if (item) {
      setEditingArId(item.id);
      setArLabel(item.label);
      setArEmoji(item.emoji);
      setArDesc(item.desc);
      setArImageUrl(item.customImageUrl || '');
      setArAnchor(item.customAnchor || 'head_top');
      setArScale(item.customScale || 1.25);
    } else {
      setEditingArId(null);
      setArLabel('');
      setArEmoji('🎀');
      setArDesc('Phụ kiện AR gắn trực tiếp lên khuôn mặt');
      setArImageUrl('');
      setArAnchor('head_top');
      setArScale(1.25);
    }
    setArFormOpen(true);
  };

  const handleSaveAr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arLabel.trim()) return;
    const isEditingDefault = editingArId
      ? config.arFilters.find((f) => f.id === editingArId)?.isDefault
      : false;
    if (!isEditingDefault && !arImageUrl.trim()) {
      onToast('Vui lòng tải lên hình PNG phụ kiện trong suốt (tai thỏ, mắt kính, nơ...)!');
      return;
    }
    const record: AiArFilterRecord = {
      id: editingArId || `ar-${Date.now()}`,
      label: arLabel.trim(),
      emoji: arEmoji.trim() || '✨',
      desc: arDesc.trim() || 'Phụ kiện AR tự nhận diện khuôn mặt',
      active: true,
      ...(arImageUrl.trim()
        ? { customImageUrl: arImageUrl.trim(), customAnchor: arAnchor, customScale: arScale }
        : {}),
    };
    const nextList = editingArId
      ? config.arFilters.map((f) => (f.id === editingArId ? { ...f, ...record } : f))
      : [record, ...config.arFilters];
    persist({ ...config, arFilters: nextList });
    setArFormOpen(false);
    onToast(editingArId ? `Đã cập nhật AR Filter "${record.label}"!` : `Đã thêm AR Filter "${record.label}"!`);
  };

  // ==================== 4. POSE THEME CRUD STATE ====================
  const [poseFormOpen, setPoseFormOpen] = useState(false);
  const [editingPoseId, setEditingPoseId] = useState<string | null>(null);
  const [pLabel, setPLabel] = useState('');
  const [pEmoji, setPEmoji] = useState('✨');
  const [pPrompt, setPPrompt] = useState('');
  const [pPeople, setPPeople] = useState(2);

  const openPoseForm = (item?: AiPoseThemeRecord) => {
    if (item) {
      setEditingPoseId(item.id);
      setPLabel(item.label);
      setPEmoji(item.emoji);
      setPPrompt(item.promptTheme);
      setPPeople(item.peopleCount);
    } else {
      setEditingPoseId(null);
      setPLabel('');
      setPEmoji('🌸');
      setPPrompt('');
      setPPeople(2);
    }
    setPoseFormOpen(true);
  };

  const handleSavePose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pLabel.trim() || !pPrompt.trim()) {
      onToast('Vui lòng nhập tên chủ đề & mô tả prompt cho Gemini!');
      return;
    }
    const record: AiPoseThemeRecord = {
      id: editingPoseId || `pose-${Date.now()}`,
      label: pLabel.trim(),
      emoji: pEmoji.trim() || '✨',
      promptTheme: pPrompt.trim(),
      peopleCount: Math.max(1, Math.min(8, Number(pPeople) || 2)),
      active: true,
    };
    const nextList = editingPoseId
      ? config.poseThemes.map((p) => (p.id === editingPoseId ? { ...p, ...record } : p))
      : [...config.poseThemes, record];
    persist({ ...config, poseThemes: nextList });
    setPoseFormOpen(false);
    onToast(editingPoseId ? `Đã cập nhật chủ đề "${record.label}"!` : `Đã thêm chủ đề Pose "${record.label}"!`);
  };

  const handleResetAll = () => {
    const def = getDefaultAiConfig();
    persist(def);
    onToast('Đã khôi phục toàn bộ cấu hình AI mặc định!');
  };

  return (
    <div className="space-y-5">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Gói Làm đẹp AI',
            value: `${config.beautyPresets.filter((x) => x.active).length}/${config.beautyPresets.length}`,
            sub: 'Cân sáng & mịn da trực tiếp',
            icon: Sparkles,
            iconBg: 'from-[#FFEAF3] to-[#FCE4F0] text-[#DB5492]',
          },
          {
            label: 'Phông nền ảo AI',
            value: `${config.virtualBgs.filter((x) => x.active).length}/${config.virtualBgs.length}`,
            sub: 'Noel, Tết, Pastel & tùy chỉnh',
            icon: ImageIcon,
            iconBg: 'from-[#EFF6FF] to-[#DBEAFE] text-[#2563EB]',
          },
          {
            label: 'AR Filter TikTok',
            value: `${config.arFilters.filter((x) => x.active).length}/${config.arFilters.length}`,
            sub: 'Tai thỏ, mắt kính, nơ, PNG riêng',
            icon: Palette,
            iconBg: 'from-[#F3EFFE] to-[#E7DDFD] text-[#6B46C1]',
          },
          {
            label: 'Chủ đề Pose Gemini',
            value: `${config.poseThemes.filter((x) => x.active).length}/${config.poseThemes.length}`,
            sub: 'Prompt gợi ý 4 dáng chụp',
            icon: Wand2,
            iconBg: 'from-[#ECFDF5] to-[#D1FAE5] text-[#158058]',
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className="studio-card studio-card-hover rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${kpi.iconBg}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
                <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#CE4785]">
                  Đồng bộ Studio
                </span>
              </div>
              <div className="text-[12px] font-medium text-[#916C80] mt-3.5">{kpi.label}</div>
              <div className="font-display text-2xl font-extrabold text-[#3D2232] mt-1">
                {kpi.value}
              </div>
              <div className="text-[11px] text-[#8E84A8] mt-1">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Main CRUD Card */}
      <div className="studio-card rounded-[26px] p-5 space-y-5">
        {/* Sub-tab Switcher + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/14">
            {(
              [
                { id: 'beauty', label: 'Làm đẹp AI', icon: Sparkles },
                { id: 'backgrounds', label: 'Phông nền ảo', icon: ImageIcon },
                { id: 'ar_filters', label: 'AR Filter', icon: Palette },
                { id: 'poses', label: 'Chủ đề Pose & Prompt', icon: Wand2 },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                    subTab === t.id
                      ? 'lavender-pill-active text-white'
                      : 'text-[#8A6478] hover:text-[#3D2232]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF4F9] border border-[#EC72A8]/20 px-3.5 py-1.5 text-[12px] font-bold text-[#C94280] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Khôi phục mặc định</span>
          </button>
        </div>

        {/* ==================== SUB-TAB 1: BEAUTY PRESETS CRUD ==================== */}
        {subTab === 'beauty' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                  Quản lý Gói Làm đẹp trực tiếp ({config.beautyPresets.length})
                </h3>
                <p className="text-[12px] text-[#916C80]">
                  Thêm, sửa thông số mịn da / độ sáng / ánh hồng, ẩn hoặc xóa gói hiển thị trong Studio
                </p>
              </div>
              <button
                onClick={() => openBeautyForm()}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm gói Làm đẹp</span>
              </button>
            </div>

            {beautyFormOpen && (
              <form
                onSubmit={handleSaveBeauty}
                className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/22 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-extrabold text-[#3D2232]">
                    {editingBeautyId ? 'Chỉnh sửa gói Làm đẹp' : 'Tạo gói Làm đẹp AI mới'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBeautyFormOpen(false)}
                    className="p-1 rounded-lg text-[#916C80] hover:bg-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tên gói hiển thị *
                    </label>
                    <input
                      value={bLabel}
                      onChange={(e) => setBLabel(e.target.value)}
                      placeholder="VD: Da sứ Idol, Nắng ấm..."
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Mịn da: {bSmooth}%
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={bSmooth}
                      onChange={(e) => setBSmooth(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Sáng da: {bBright}%
                    </label>
                    <input
                      type="range"
                      min={95}
                      max={125}
                      value={bBright}
                      onChange={(e) => setBBright(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Hồng hào: {bWarmth}%
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={bWarmth}
                      onChange={(e) => setBWarmth(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tương phản: {bContrast}%
                    </label>
                    <input
                      type="range"
                      min={88}
                      max={110}
                      value={bContrast}
                      onChange={(e) => setBContrast(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Độ tươi màu: {bSaturate}%
                    </label>
                    <input
                      type="range"
                      min={95}
                      max={125}
                      value={bSaturate}
                      onChange={(e) => setBSaturate(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBeautyFormOpen(false)}
                    className="rounded-xl bg-white border border-[#EC72A8]/20 px-4 py-1.5 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl lavender-gradient px-5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Lưu gói</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {config.beautyPresets.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 p-4 space-y-3 ${
                    !item.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-[14.5px] font-extrabold text-[#3D2232]">
                      {item.label}
                    </div>
                    <button
                      onClick={() =>
                        persist({
                          ...config,
                          beautyPresets: config.beautyPresets.map((p) =>
                            p.id === item.id ? { ...p, active: !p.active } : p
                          ),
                        })
                      }
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                        item.active ? 'lavender-gradient' : 'bg-[#D8D1EA]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          item.active ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded-xl bg-white border border-[#EC72A8]/12 py-1.5">
                      <div className="text-[#9E798D]">Mịn da</div>
                      <div className="font-extrabold text-[#CE4785]">
                        {Math.round(item.skinSmooth * 100)}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#EC72A8]/12 py-1.5">
                      <div className="text-[#9E798D]">Sáng da</div>
                      <div className="font-extrabold text-[#3D2232]">
                        {Math.round(item.brightness * 100)}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#EC72A8]/12 py-1.5">
                      <div className="text-[#9E798D]">Hồng hào</div>
                      <div className="font-extrabold text-[#EC65A9]">
                        {Math.round(item.warmth * 100)}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#EC72A8]/10">
                    <button
                      onClick={() => openBeautyForm(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold text-[#158058] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" /> Sửa
                    </button>
                    <button
                      onClick={() => {
                        if (config.beautyPresets.length <= 1) {
                          onToast('Cần giữ lại ít nhất 1 gói Làm đẹp!');
                          return;
                        }
                        persist({
                          ...config,
                          beautyPresets: config.beautyPresets.filter((p) => p.id !== item.id),
                        });
                        onToast(`Đã xóa gói "${item.label}".`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] px-2.5 py-1 text-[11px] font-bold text-[#D4447D] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SUB-TAB 2: VIRTUAL BACKGROUNDS CRUD ==================== */}
        {subTab === 'backgrounds' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                  Quản lý Phông nền ảo AI ({config.virtualBgs.length})
                </h3>
                <p className="text-[12px] text-[#916C80]">
                  Tải ảnh phông mới (Noel, Tết, sự kiện riêng...), chỉnh màu ánh sáng hòa trộn &amp; độ mờ bokeh
                </p>
              </div>
              <button
                onClick={() => openBgForm()}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm phông nền mới</span>
              </button>
            </div>

            {bgFormOpen && (
              <form
                onSubmit={handleSaveBg}
                className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/22 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-extrabold text-[#3D2232]">
                    {editingBgId ? 'Chỉnh sửa Phông nền ảo' : 'Thêm Phông nền ảo mới'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBgFormOpen(false)}
                    className="p-1 rounded-lg text-[#916C80] hover:bg-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tên chủ đề phông *
                    </label>
                    <input
                      value={bgLabel}
                      onChange={(e) => setBgLabel(e.target.value)}
                      placeholder="VD: Trung Thu, Valentine..."
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Biểu tượng (Emoji)
                    </label>
                    <input
                      value={bgEmoji}
                      onChange={(e) => setBgEmoji(e.target.value)}
                      placeholder="🎄"
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tải ảnh phông (JPG/PNG) *
                    </label>
                    <label className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-[#FFF0F7] border border-dashed border-[#EC72A8]/40 px-3 py-2 text-[12px] font-bold text-[#CE4785] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{bgImageUrl ? 'Đổi ảnh phông' : 'Chọn file ảnh'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await readFileAsDataUrl(f, 1600);
                          setBgImageUrl(url);
                        }}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Màu ánh sáng hòa trộn
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={bgAmbientColor}
                        onChange={(e) => setBgAmbientColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-[#EC72A8]/20 cursor-pointer"
                      />
                      <span className="text-[11.5px] font-semibold text-[#7A5468]">
                        {bgAmbientColor} ({bgAmbientAlpha}%)
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Độ hòa ánh sáng: {bgAmbientAlpha}%
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={bgAmbientAlpha}
                      onChange={(e) => setBgAmbientAlpha(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Độ mờ Bokeh nền: {bgBlurPx}px
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.5}
                      value={bgBlurPx}
                      onChange={(e) => setBgBlurPx(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                </div>

                {bgImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={bgImageUrl}
                      alt="Preview"
                      className="h-20 w-28 rounded-xl object-cover border border-[#EC72A8]/25"
                    />
                    <span className="text-[11.5px] text-[#7A5468]">Xem trước ảnh phông nền</span>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBgFormOpen(false)}
                    className="rounded-xl bg-white border border-[#EC72A8]/20 px-4 py-1.5 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl lavender-gradient px-5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Lưu phông nền</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {config.virtualBgs.map((bg) => (
                <div
                  key={bg.id}
                  className={`rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 overflow-hidden flex flex-col ${
                    !bg.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="relative h-32 w-full bg-[#FFEAF3]">
                    {bg.imageUrl && (
                      <img
                        src={bg.imageUrl}
                        alt={bg.label}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute top-2 left-2 rounded-full bg-[#2A1522]/70 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {bg.emoji} {bg.label}
                    </span>
                    <button
                      onClick={() =>
                        persist({
                          ...config,
                          virtualBgs: config.virtualBgs.map((b) =>
                            b.id === bg.id ? { ...b, active: !b.active } : b
                          ),
                        })
                      }
                      className={`absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold cursor-pointer ${
                        bg.active
                          ? 'bg-[#ECFDF5] text-[#158058]'
                          : 'bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {bg.active ? 'Đang bật' : 'Đang ẩn'}
                    </button>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] text-[#7A5468]">
                      <span
                        className="h-4 w-4 rounded-full border border-black/10"
                        style={{ backgroundColor: bg.ambientColor }}
                      />
                      <span>Bokeh {bg.bgBlurPx}px</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openBgForm(bg)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold text-[#158058] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" /> Sửa
                      </button>
                      <button
                        onClick={() => {
                          persist({
                            ...config,
                            virtualBgs: config.virtualBgs.filter((b) => b.id !== bg.id),
                          });
                          onToast(`Đã xóa phông "${bg.label}".`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] px-2.5 py-1 text-[11px] font-bold text-[#D4447D] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" /> Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SUB-TAB 3: AR FACE FILTERS CRUD ==================== */}
        {subTab === 'ar_filters' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                  Quản lý AR Face Filter kiểu TikTok ({config.arFilters.length})
                </h3>
                <p className="text-[12px] text-[#916C80]">
                  Bật/tắt phụ kiện có sẵn hoặc tải lên Sticker PNG trong suốt mới (tai thỏ, kính, nơ...) tự gắn lên mặt khách
                </p>
              </div>
              <button
                onClick={() => openArForm()}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm AR Filter mới</span>
              </button>
            </div>

            {arFormOpen && (
              <form
                onSubmit={handleSaveAr}
                className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/22 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-extrabold text-[#3D2232]">
                    {editingArId ? 'Chỉnh sửa AR Filter' : 'Tạo AR Face Filter PNG mới'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setArFormOpen(false)}
                    className="p-1 rounded-lg text-[#916C80] hover:bg-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tên Filter *
                    </label>
                    <input
                      value={arLabel}
                      onChange={(e) => setArLabel(e.target.value)}
                      placeholder="VD: Tai thỏ hồng, Kính trái tim..."
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Emoji hiển thị
                    </label>
                    <input
                      value={arEmoji}
                      onChange={(e) => setArEmoji(e.target.value)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Mô tả ngắn
                    </label>
                    <input
                      value={arDesc}
                      onChange={(e) => setArDesc(e.target.value)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tải hình phụ kiện PNG trong suốt
                    </label>
                    <label className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-[#FFF0F7] border border-dashed border-[#EC72A8]/40 px-3 py-2 text-[12px] font-bold text-[#CE4785] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{arImageUrl ? 'Đổi PNG phụ kiện' : 'Chọn file PNG'}</span>
                      <input
                        type="file"
                        accept="image/png,image/webp,image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await readFileAsDataUrl(f, 800);
                          setArImageUrl(url);
                        }}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Vị trí tự động gắn lên mặt
                    </label>
                    <select
                      value={arAnchor}
                      onChange={(e) => setArAnchor(e.target.value as ArCustomAnchor)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    >
                      <option value="head_top">Đỉnh đầu (Tai thỏ / Mũ / Nơ / Vương miện)</option>
                      <option value="eyes">Vùng mắt (Mắt kính)</option>
                      <option value="cheeks">Hai bên gò má (Má hồng / Tim)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Kích thước phụ kiện: {arScale.toFixed(2)}x
                    </label>
                    <input
                      type="range"
                      min={0.6}
                      max={2.2}
                      step={0.05}
                      value={arScale}
                      onChange={(e) => setArScale(Number(e.target.value))}
                      className="w-full accent-[#EC65A9]"
                    />
                  </div>
                </div>

                {arImageUrl && (
                  <div className="flex items-center gap-3">
                    <img
                      src={arImageUrl}
                      alt="AR Preview"
                      className="h-16 w-16 rounded-xl object-contain bg-white border border-[#EC72A8]/20 p-1"
                    />
                    <span className="text-[11.5px] text-[#7A5468]">
                      Vị trí: <strong>{ANCHOR_LABELS[arAnchor]}</strong>
                    </span>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setArFormOpen(false)}
                    className="rounded-xl bg-white border border-[#EC72A8]/20 px-4 py-1.5 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl lavender-gradient px-5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Lưu AR Filter</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {config.arFilters.map((f) => (
                <div
                  key={f.id}
                  className={`rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 p-3.5 flex flex-col justify-between gap-3 ${
                    !f.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {f.customImageUrl ? (
                        <img
                          src={f.customImageUrl}
                          alt={f.label}
                          className="h-10 w-10 rounded-xl object-contain bg-white border border-[#EC72A8]/18 p-1 shrink-0"
                        />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#EC72A8]/16 text-[20px] shrink-0">
                          {f.emoji}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="font-display text-[13.5px] font-extrabold text-[#3D2232] truncate">
                          {f.label}
                        </div>
                        <div className="text-[10.5px] text-[#8E6A7D] truncate">{f.desc}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#EC72A8]/10">
                    <button
                      onClick={() =>
                        persist({
                          ...config,
                          arFilters: config.arFilters.map((x) =>
                            x.id === f.id ? { ...x, active: !x.active } : x
                          ),
                        })
                      }
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                        f.active
                          ? 'bg-[#ECFDF5] text-[#158058]'
                          : 'bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {f.active ? 'Đang bật' : 'Đang ẩn'}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openArForm(f)}
                        className="p-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#158058] cursor-pointer"
                        title="Sửa"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          persist({
                            ...config,
                            arFilters: config.arFilters.filter((x) => x.id !== f.id),
                          });
                          onToast(`Đã xóa AR Filter "${f.label}".`);
                        }}
                        className="p-1.5 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] text-[#D4447D] cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SUB-TAB 4: POSE THEMES & PROMPTS CRUD ==================== */}
        {subTab === 'poses' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                  Quản lý Chủ đề Gợi ý Pose &amp; Prompt Gemini ({config.poseThemes.length})
                </h3>
                <p className="text-[12px] text-[#916C80]">
                  Tùy chỉnh chủ đề gợi ý tạo dáng 4-cut (VD: Tết Áo Dài, Noel, Cặp đôi, Kỷ yếu...) để Gemini sinh gợi ý đúng concept tiệm bạn
                </p>
              </div>
              <button
                onClick={() => openPoseForm()}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm chủ đề Pose</span>
              </button>
            </div>

            {poseFormOpen && (
              <form
                onSubmit={handleSavePose}
                className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/22 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-extrabold text-[#3D2232]">
                    {editingPoseId ? 'Chỉnh sửa chủ đề Pose' : 'Thêm chủ đề Pose AI mới'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPoseFormOpen(false)}
                    className="p-1 rounded-lg text-[#916C80] hover:bg-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tên nút hiển thị *
                    </label>
                    <input
                      value={pLabel}
                      onChange={(e) => setPLabel(e.target.value)}
                      placeholder="VD: Tết Áo Dài, Kỷ yếu..."
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Emoji
                    </label>
                    <input
                      value={pEmoji}
                      onChange={(e) => setPEmoji(e.target.value)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Số người mặc định
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={pPeople}
                      onChange={(e) => setPPeople(Number(e.target.value))}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                    Mô tả chủ đề (Prompt gửi Gemini) *
                  </label>
                  <input
                    value={pPrompt}
                    onChange={(e) => setPPrompt(e.target.value)}
                    placeholder="VD: mặc áo dài Tết cầm bao lì xì duyên dáng tươi tắn"
                    className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPoseFormOpen(false)}
                    className="rounded-xl bg-white border border-[#EC72A8]/20 px-4 py-1.5 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl lavender-gradient px-5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Lưu chủ đề</span>
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {config.poseThemes.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    !p.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#EC72A8]/16 text-[19px] shrink-0">
                      {p.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-[13.5px] font-extrabold text-[#3D2232]">
                        {p.label}{' '}
                        <span className="text-[11px] font-semibold text-[#CE4785]">
                          ({p.peopleCount} người)
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[#7A5468] truncate">
                        Prompt Gemini: &quot;{p.promptTheme}&quot;
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        persist({
                          ...config,
                          poseThemes: config.poseThemes.map((x) =>
                            x.id === p.id ? { ...x, active: !x.active } : x
                          ),
                        })
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        p.active
                          ? 'bg-[#ECFDF5] text-[#158058]'
                          : 'bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {p.active ? 'Đang bật' : 'Đang ẩn'}
                    </button>
                    <button
                      onClick={() => openPoseForm(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold text-[#158058] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" /> Sửa
                    </button>
                    <button
                      onClick={() => {
                        if (config.poseThemes.length <= 1) {
                          onToast('Cần giữ lại ít nhất 1 chủ đề Pose!');
                          return;
                        }
                        persist({
                          ...config,
                          poseThemes: config.poseThemes.filter((x) => x.id !== p.id),
                        });
                        onToast(`Đã xóa chủ đề "${p.label}".`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] px-2.5 py-1 text-[11px] font-bold text-[#D4447D] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
