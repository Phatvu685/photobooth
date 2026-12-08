import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  Phone,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CapturedPhoto, FrameTemplate, NavItemId } from '../../types/studio';
import {
  LumiCameraIcon,
  LumiHeadsetIcon,
  LumiLightningIcon,
  LumiStarIcon,
} from './LumiIcons';

interface HomeLandingPageProps {
  templates: FrameTemplate[];
  photos: CapturedPhoto[];
  onGoStudio: () => void;
  onNavigate: (nav: NavItemId) => void;
  onOpenBooking: () => void;
}

const HIGHLIGHTS = [
  {
    title: 'Chất lượng ảnh cao',
    desc: 'Sắc nét, sống động',
    Icon: LumiCameraIcon,
  },
  {
    title: 'Đa dạng concept',
    desc: 'Dễ thương, hiện đại, trendy',
    Icon: LumiStarIcon,
  },
  {
    title: 'Thao tác dễ dàng',
    desc: 'Chỉ vài giây là có ảnh',
    Icon: LumiLightningIcon,
  },
  {
    title: 'Hỗ trợ tận tâm',
    desc: 'Luôn đồng hành cùng bạn',
    Icon: LumiHeadsetIcon,
  },
];

const SHOWCASE_MOMENTS = [
  {
    id: 'm-1',
    src: '/samples/sample-1.jpg',
    caption: 'Tone Hồng Pastel • Dịu dàng',
    tag: 'Korean Studio',
  },
  {
    id: 'm-2',
    src: '/samples/sample-2.jpg',
    caption: 'Nháy mắt tạo dáng chữ V',
    tag: 'Cute 4-Cut',
  },
  {
    id: 'm-3',
    src: '/samples/sample-3.jpg',
    caption: 'Thả tim má hồng ngọt ngào',
    tag: 'Modern Cute',
  },
  {
    id: 'm-4',
    src: '/samples/sample-4.jpg',
    caption: 'Ánh sáng Studio lung linh',
    tag: 'Lumi Glow',
  },
];

export const HomeLandingPage: React.FC<HomeLandingPageProps> = ({
  templates,
  photos,
  onGoStudio,
  onNavigate,
  onOpenBooking,
}) => {
  const [lightboxImage, setLightboxImage] = useState<{ src: string; caption: string } | null>(null);

  const galleryItems = [
    ...photos.slice(0, 4).map((p, idx) => ({
      id: p.id,
      src: p.dataUrl,
      caption: `Khoảnh khắc phiên chụp #${idx + 1}`,
      tag: 'Ảnh thật',
    })),
    ...SHOWCASE_MOMENTS,
  ].slice(0, 4);

  return (
    <div className="max-w-[1380px] mx-auto space-y-3.5 pb-4">
      {/* ============================================================
          UNIFIED COMPACT DREAMY PASTEL PINK LANDING CANVAS
         ============================================================ */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#FFF7FB] via-[#FFEBF4] to-[#FCE0EE] border-[1.5px] border-white/95 shadow-[0_22px_54px_-22px_rgba(236,101,169,0.36)]">
        {/* Dreamy Ambient Floating Pastel Bokeh Orbs */}
        <div className="pointer-events-none absolute -top-16 -left-16 h-64 w-64 rounded-full bg-[#FFB8DF]/40 blur-3xl animate-orb-drift" />
        <div
          className="pointer-events-none absolute top-[42%] -right-20 h-72 w-72 rounded-full bg-[#D7BFFF]/35 blur-3xl animate-orb-drift"
          style={{ animationDelay: '-3.5s' }}
        />
        <div
          className="pointer-events-none absolute -bottom-16 left-[28%] h-60 w-60 rounded-full bg-[#FFC6E4]/40 blur-3xl animate-orb-drift"
          style={{ animationDelay: '-5.2s' }}
        />

        {/* SECTION 1: COMPACT HERO BANNER */}
        <section className="relative min-h-[305px] lg:min-h-[345px] flex items-center overflow-hidden">
          {/* Right-side Seamless 3D Photobooth + Polaroids + Mascot Visual */}
          <div
            className="hidden lg:block absolute right-0 top-0 bottom-0 w-[61%] pointer-events-none select-none"
            style={{
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 15%, black 100%)',
              maskImage: 'linear-gradient(to right, transparent 0%, black 15%, black 100%)',
            }}
          >
            <img
              src="/samples/hinhbanner.png"
              alt="LumiBooth 3D Photobooth Kiosk và Mascot Chibi"
              className="h-full w-full object-cover object-center"
            />
          </div>

          {/* Left Column: Typography & CTAs */}
          <div className="relative z-10 w-full lg:w-[48%] px-5 sm:px-7 lg:pl-8 lg:pr-4 py-5 sm:py-7 space-y-3.5">
            {/* Realistic Studio Live Status Badge */}
            <div className="inline-flex items-center gap-2 rounded-full bg-white/90 backdrop-blur-md border border-[#F6C5DF] px-3.5 py-1 text-[11.5px] font-bold text-[#9D2E68] shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
              <span>Studio mở cửa 09:00 – 22:00 • In ảnh 4K lấy liền</span>
            </div>

            {/* Big Brand Headline */}
            <div className="space-y-1.5">
              <div className="inline-flex items-start gap-2">
                <h1 className="font-display text-[44px] sm:text-[54px] xl:text-[60px] font-black tracking-tight text-[#431C5D] leading-[1.02]">
                  LumiBooth
                </h1>
                <span className="mt-1 flex flex-col items-center gap-1">
                  <svg viewBox="0 0 28 24" className="h-5 w-6 text-[#EC65A9]" fill="none" aria-hidden="true">
                    <path d="M5 18L11 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M12 20L22 10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M15 22L25 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                  <Heart className="h-5 w-5 text-[#EC65A9] fill-[#F9D8EA] -rotate-12" strokeWidth={2.2} />
                </span>
              </div>

              <p className="font-display text-[22px] sm:text-[26px] xl:text-[28px] font-extrabold text-[#431C5D] leading-snug">
                Lưu giữ khoảnh khắc,
                <br />
                lan tỏa{' '}
                <span className="relative inline-block text-[#EC65A9]">
                  niềm vui
                  <svg
                    viewBox="0 0 120 12"
                    className="absolute -bottom-1.5 left-0 w-full h-2.5 text-[#F48BB8]"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8.5C32 2.5 88 2.5 117 8.5"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>{' '}
                <Heart className="inline h-5 w-5 text-[#EC65A9] fill-[#FCE0EE] -mt-1 ml-0.5" strokeWidth={2.1} />
              </p>
            </div>

            {/* Description */}
            <p className="text-[13px] sm:text-[14px] text-[#6A4C64] leading-relaxed max-w-md">
              Trải nghiệm Photobooth hiện đại với nhiều concept độc đáo, cho mọi sự kiện: tiệc cưới,
              sinh nhật, sự kiện doanh nghiệp...
            </p>

            {/* Primary & Secondary Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onOpenBooking}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EC65A9] via-[#F27EB8] to-[#F698C7] hover:brightness-105 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-[0_12px_26px_-8px_rgba(236,101,169,0.62)] transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <Calendar className="h-4 w-4" />
                <span>Đặt lịch ngay</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                onClick={onGoStudio}
                className="inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white border border-[#F4C2DA] px-5 py-2.5 text-[13.5px] font-bold text-[#431C5D] shadow-xs transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-[#EC65A9]" />
                <span>Vào Studio</span>
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Hero Visual below text */}
          <div className="lg:hidden w-full px-4 pb-5">
            <div className="overflow-hidden rounded-[22px] border-2 border-white shadow-md">
              <img
                src="/samples/hinhbanner.png"
                alt="LumiBooth 3D Photobooth Kiosk và Mascot Chibi"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>
        </section>

        {/* SECTION 2: 4 GLOSSY PILL HIGHLIGHT CARDS */}
        <section id="lumi-highlights" className="relative z-20 px-4 sm:px-5 -mt-1 pb-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {HIGHLIGHTS.map(({ title, desc, Icon }) => (
              <div
                key={title}
                onClick={onGoStudio}
                className="lumi-dream-card group rounded-full bg-white/90 backdrop-blur-md border-[1.5px] border-white px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_10px_24px_-14px_rgba(236,101,169,0.34),inset_0_2px_4px_rgba(255,255,255,0.95)] hover:border-[#FAD1E6] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <Icon className="h-10 w-10 drop-shadow-[0_4px_8px_rgba(236,101,169,0.2)]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-[13.5px] font-extrabold text-[#431C5D] leading-snug truncate">
                      {title}
                    </h3>
                    <p className="text-[11px] text-[#7E5A70] mt-0.5 truncate">{desc}</p>
                  </div>
                </div>
                <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-[#FFF0F7] text-[#D84E8E] group-hover:bg-[#EC65A9] group-hover:text-white transition-colors">
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3 & 4: COMPACT STACKED DREAMY BANNERS (hinh1.png & hinh2.png) */}
        <section className="relative z-10 px-4 sm:px-5 pt-1 pb-4 space-y-3">
          {/* Banner 1: Quy trình 3 bước */}
          <div className="lumi-dream-card rounded-[24px] bg-white/85 backdrop-blur-md border-[1.5px] border-white/95 shadow-[0_14px_34px_-18px_rgba(236,101,169,0.34)]">
            <img
              src="/samples/hinh1.png"
              alt="Quy trình đơn giản — Chỉ 3 bước để lưu giữ khoảnh khắc"
              className="w-full max-h-[300px] sm:max-h-[340px] object-cover object-center block"
            />
            {/* Soft dreamy pastel edge vignette + twinkling sparkles */}
            <div className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/75" />
            <span className="pointer-events-none absolute top-3.5 right-4 h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_12px_4px_rgba(255,255,255,0.9)] animate-twinkle" />
            <span
              className="pointer-events-none absolute bottom-4 left-6 h-2 w-2 rounded-full bg-[#FFE2F1] shadow-[0_0_10px_3px_rgba(236,101,169,0.55)] animate-twinkle"
              style={{ animationDelay: '-1.3s' }}
            />
          </div>

          {/* Banner 2: Vì sao nên chọn LumiBooth? */}
          <div className="lumi-dream-card rounded-[24px] bg-white/85 backdrop-blur-md border-[1.5px] border-white/95 shadow-[0_14px_34px_-18px_rgba(236,101,169,0.34)]">
            <img
              src="/samples/hinh2.png"
              alt="Vì sao nên chọn LumiBooth — Hơn cả một bức ảnh, là những kỷ niệm đáng nhớ"
              className="w-full max-h-[310px] sm:max-h-[350px] object-cover object-center block"
            />
            <div className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/75" />
            <span
              className="pointer-events-none absolute top-4 left-5 h-2 w-2 rounded-full bg-white shadow-[0_0_10px_3px_rgba(255,255,255,0.9)] animate-twinkle"
              style={{ animationDelay: '-0.8s' }}
            />
            <span
              className="pointer-events-none absolute bottom-4 right-6 h-2.5 w-2.5 rounded-full bg-[#FFE2F1] shadow-[0_0_12px_4px_rgba(236,101,169,0.55)] animate-twinkle"
              style={{ animationDelay: '-2.1s' }}
            />
          </div>
        </section>
      </div>

      {/* ============================================================
          SECTION 5: THƯ VIỆN ẢNH ("Những khoảnh khắc đáng yêu")
         ============================================================ */}
      <section className="studio-card rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEAF3] border border-[#F9D8EA] px-3 py-0.5 text-[11px] font-bold text-[#C94280]">
              <Heart className="h-3 w-3 fill-[#EC65A9] text-[#EC65A9]" />
              Gallery LumiBooth
            </span>
            <h2 className="font-display text-[20px] sm:text-[22px] font-extrabold text-[#431C5D] mt-1">
              Những khoảnh khắc đáng yêu
            </h2>
          </div>

          <button
            onClick={() => onNavigate('frames')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F7] hover:bg-[#F9D8EA] border border-[#EC65A9]/20 px-4 py-2 text-[12px] font-bold text-[#C94280] transition-colors cursor-pointer"
          >
            <span>Khám phá {templates.length} khung ảnh</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {galleryItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxImage({ src: item.src, caption: item.caption })}
              className="group relative overflow-hidden rounded-[22px] border border-[#F5D6E6] bg-white p-2 pb-3 shadow-[0_12px_26px_-16px_rgba(67,28,93,0.18)] hover:-translate-y-1 hover:shadow-[0_18px_32px_-16px_rgba(236,101,169,0.3)] transition-all duration-300 cursor-pointer text-left"
            >
              <div className="relative overflow-hidden rounded-[15px] aspect-[4/3] bg-[#FFF6FA]">
                <img
                  src={item.src}
                  alt={item.caption}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-106"
                />
                <span className="absolute top-2 left-2 rounded-full bg-[#2A1525]/55 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {item.tag}
                </span>
                <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#EC65A9] opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                  <ZoomIn className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="px-1 pt-2.5 flex items-center justify-between gap-2">
                <div className="text-[12px] font-bold text-[#39253F] truncate">{item.caption}</div>
                <span className="text-[10px] font-semibold text-[#A07A90] shrink-0">4K</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 6: REALISTIC STUDIO FOOTER & CONTACT INFO */}
      <section className="rounded-[24px] bg-white/85 backdrop-blur-md border border-[#F5D6E6] px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#6B4E62]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <MapPin className="h-4 w-4 text-[#EC65A9]" />
            <span>LumiBooth Studio • Quận 1, TP.HCM</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Clock className="h-4 w-4 text-[#EC65A9]" />
            <span>09:00 – 22:00 (Tất cả các ngày)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Phone className="h-4 w-4 text-[#EC65A9]" />
            <span>Hotline / Zalo: 0909 686 888</span>
          </span>
        </div>
        <button
          onClick={onOpenBooking}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F7] hover:bg-[#FCE0EE] border border-[#EC65A9]/25 px-4 py-1.5 text-[12px] font-bold text-[#C94280] cursor-pointer"
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Đặt lịch thuê máy sự kiện</span>
        </button>
      </section>

      {/* ============================================================
          SECTION 6: FOOTER NHẸ NHÀNG
         ============================================================ */}
      <footer className="studio-card rounded-[24px] px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#8A6478]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl lavender-gradient text-white shadow-xs">
            <Camera className="h-4 w-4" />
          </span>
          <div>
            <span className="font-display font-extrabold text-[#431C5D]">LumiBooth</span>
            <span className="mx-1.5 opacity-40">•</span>
            <span>Bunny Cloud Studio — Photobooth hiện đại &amp; dễ thương</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 font-semibold text-[#6E5168]">
          <button onClick={onGoStudio} className="hover:text-[#EC65A9] transition-colors cursor-pointer">
            Studio
          </button>
          <button onClick={() => onNavigate('frames')} className="hover:text-[#EC65A9] transition-colors cursor-pointer">
            Khung ảnh
          </button>
          <button onClick={() => onNavigate('gallery')} className="hover:text-[#EC65A9] transition-colors cursor-pointer">
            Thư viện ảnh
          </button>
          <button onClick={onOpenBooking} className="text-[#EC65A9] hover:underline cursor-pointer">
            Đặt lịch ngay
          </button>
          <span className="opacity-35">|</span>
          <span className="text-[11px] text-[#A37F93]">© {new Date().getFullYear()} LumiBooth</span>
        </div>
      </footer>

      {/* Lightbox Modal for Viewing Enlarged Photos */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#39253F]/75 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full rounded-[28px] bg-white p-3 shadow-2xl border border-[#F9D8EA]"
          >
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute top-5 right-5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#39253F] shadow-md hover:bg-[#FFF0F7] cursor-pointer"
              aria-label="Đóng xem ảnh"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="overflow-hidden rounded-[22px] bg-[#FFF5FA] max-h-[75vh]">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.caption}
                className="w-full h-full object-contain max-h-[75vh]"
              />
            </div>
            <div className="px-3 pt-2.5 pb-1 flex items-center justify-between">
              <span className="font-display text-[13.5px] font-bold text-[#39253F]">
                {lightboxImage.caption}
              </span>
              <span className="text-[11px] font-semibold text-[#EC65A9]">LumiBooth Studio ♥</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
