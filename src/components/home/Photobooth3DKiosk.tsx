import React from 'react';
import { Heart, Sparkles } from 'lucide-react';

interface Photobooth3DKioskProps {
  onOpenStudio?: () => void;
}

/**
 * Bespoke 3D-style White & Glowing Neon Pink LumiBooth Kiosk Scene
 * with floating real Polaroid prints, "Smile" script calligraphy, and the LumiBooth Chibi Mascot.
 */
export const Photobooth3DKiosk: React.FC<Photobooth3DKioskProps> = ({ onOpenStudio }) => {
  return (
    <div className="relative w-full min-h-[340px] sm:min-h-[380px] flex items-center justify-center select-none">
      {/* Dreamy Pastel Studio Bokeh Backdrop inside Hero Right */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px]">
        <img
          src="/studio-backdrop.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover opacity-35 mix-blend-multiply scale-105"
        />
        <div className="absolute -top-8 right-10 h-44 w-44 rounded-full bg-[#F9BBD8]/55 blur-3xl" />
        <div className="absolute bottom-0 left-6 h-40 w-40 rounded-full bg-[#DCCBFA]/45 blur-3xl" />
      </div>

      {/* Decorative Floating "Smile ♡" Script Calligraphy */}
      <div className="pointer-events-none absolute top-3 left-[44%] sm:left-[40%] -rotate-12 z-20 flex items-center gap-1">
        <span className="font-script text-[26px] sm:text-[32px] font-bold text-white drop-shadow-[0_3px_12px_rgba(236,101,169,0.65)]">
          Smile
        </span>
        <Heart className="h-4.5 w-4.5 text-white fill-[#F9B8D6] drop-shadow-sm" />
      </div>

      {/* Floating Sparkles & Pink Heart Bubble */}
      <Sparkles
        className="pointer-events-none absolute top-10 left-6 h-5 w-5 text-[#EC65A9]/70 animate-twinkle z-20"
        strokeWidth={2}
      />
      <div className="pointer-events-none absolute bottom-10 left-2 sm:left-4 z-30 -rotate-12 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/95 border border-[#F9D8EA] shadow-md shadow-[#EC65A9]/20 animate-float-slow">
        <Heart className="h-5 w-5 text-[#EC65A9] fill-[#F9B8D6]" />
      </div>

      {/* Main Composition Row: Floating Polaroids (Left) + 3D Photobooth Kiosk (Right) */}
      <div className="relative z-10 flex items-center justify-center w-full px-2 sm:px-4 pt-6 pb-2">
        {/* Cluster of 3 Floating Tilted Polaroids with Real Studio Portraits */}
        <div className="relative z-20 -mr-7 sm:-mr-9 flex flex-col items-center shrink-0">
          {/* Top Polaroid */}
          <div className="relative -rotate-6 translate-x-3 translate-y-2 rounded-2xl bg-white p-1.5 pb-4 shadow-[0_14px_30px_-10px_rgba(88,49,107,0.28)] border border-[#F9D8EA] w-[104px] sm:w-[122px] transition-transform duration-300 hover:scale-105 hover:rotate-0 animate-float-slow">
            <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#FFF0F7]">
              <img
                src="/samples/sample-2.jpg"
                alt="Ảnh mẫu Photobooth 1"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-1 flex items-center justify-between px-1">
              <span className="text-[8px] font-bold text-[#EC65A9] tracking-wide">LumiBooth</span>
              <Heart className="h-2.5 w-2.5 text-[#EC65A9] fill-[#F9B8D6]" />
            </div>
          </div>

          {/* Bottom Pair of Polaroids */}
          <div className="flex items-start gap-1.5 -mt-3">
            <div className="relative -rotate-8 rounded-2xl bg-white p-1.5 pb-4 shadow-[0_16px_34px_-10px_rgba(236,101,169,0.34)] border border-[#F9D8EA] w-[108px] sm:w-[126px] transition-transform duration-300 hover:scale-105 hover:rotate-0">
              <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#FFF0F7]">
                <img
                  src="/samples/sample-1.jpg"
                  alt="Ảnh mẫu Photobooth 2"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mt-1 flex items-center justify-between px-1">
                <span className="font-script text-[10px] font-bold text-[#EC65A9]">Cute 4-Cut</span>
                <span className="text-[8px] text-[#A37F93]">♥</span>
              </div>
            </div>

            <div className="relative rotate-6 -ml-4 mt-4 rounded-2xl bg-white p-1.5 pb-3.5 shadow-[0_14px_28px_-10px_rgba(88,49,107,0.24)] border border-[#F9D8EA] w-[92px] sm:w-[106px] transition-transform duration-300 hover:scale-105 hover:rotate-0">
              <div className="aspect-[3/4] overflow-hidden rounded-xl bg-[#FFF0F7]">
                <img
                  src="/samples/sample-3.jpg"
                  alt="Ảnh mẫu Photobooth 3"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mt-1 text-center text-[7.5px] font-extrabold text-[#C94280]">
                LumiBooth
              </div>
            </div>
          </div>
        </div>

        {/* 3D White & Glowing Pink Neon Photobooth Kiosk Machine */}
        <button
          type="button"
          onClick={onOpenStudio}
          title="Nhấn để mở phòng chụp LumiBooth Studio"
          className="group relative shrink-0 cursor-pointer focus:outline-none"
        >
          {/* Soft floor shadow */}
          <div className="pointer-events-none absolute -bottom-3 inset-x-4 h-7 rounded-full bg-[#58316B]/20 blur-xl" />

          <div className="relative flex items-stretch">
            {/* Front Face of 3D Booth with Neon Pink LED Rim */}
            <div className="relative w-[176px] sm:w-[205px] h-[242px] sm:h-[272px] rounded-[24px] bg-gradient-to-b from-white via-[#FFF7FB] to-[#FCEAF3] p-2.5 border-[2.5px] border-white shadow-[0_0_24px_rgba(236,101,169,0.45),0_20px_38px_-16px_rgba(88,49,107,0.35)] transition-transform duration-300 group-hover:-translate-y-1">
              {/* Glowing Neon Pink Inner LED Frame */}
              <div className="relative h-full w-full rounded-[18px] bg-gradient-to-b from-[#FFF3F9] to-[#FCE4F0] border-2 border-[#F8A8CE] shadow-[inset_0_0_16px_rgba(236,101,169,0.35)] flex flex-col items-center px-3 pt-3 pb-3">
                {/* Top Camera Lens Hole */}
                <div className="flex items-center gap-1.5 mb-2.5">
                  <span className="h-2 w-2 rounded-full bg-[#F48BB8]/70" />
                  <span className="h-3.5 w-3.5 rounded-full bg-[#39253F] ring-2 ring-white shadow-inner flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8B72E8]" />
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[#F48BB8]/70" />
                </div>

                {/* Glossy Dark Purple Kiosk Screen displaying LumiBooth Logo */}
                <div className="relative w-full aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#4D2663] via-[#5C2E73] to-[#3B1B4E] border-2 border-white/80 shadow-inner flex flex-col items-center justify-center gap-1.5 overflow-hidden">
                  <div className="pointer-events-none absolute -top-6 -left-6 h-16 w-28 rotate-12 bg-white/12 blur-md" />
                  {/* Crisp White Camera Emblem */}
                  <svg viewBox="0 0 40 32" className="w-9 h-7 text-white drop-shadow-sm" fill="none">
                    <rect x="4" y="8" width="32" height="20" rx="5.5" stroke="currentColor" strokeWidth="2.4" />
                    <path d="M13 8L15.2 4.5H24.8L27 8" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                    <circle cx="20" cy="18" r="5.5" stroke="currentColor" strokeWidth="2.3" />
                    <circle cx="20" cy="18" r="2" fill="currentColor" />
                  </svg>
                  <span className="font-display text-[15px] sm:text-[16.5px] font-extrabold tracking-tight text-white">
                    LumiBooth
                  </span>
                </div>

                {/* Print Dispenser & Card Slot below screen */}
                <div className="mt-auto w-full flex items-end justify-between pt-3 px-1">
                  <div className="w-11 h-12 rounded-xl bg-white/85 border border-[#F49AC2]/50 shadow-inner flex flex-col items-center justify-center gap-1">
                    <span className="h-1 w-6 rounded-full bg-[#D9B8CB]" />
                    <span className="text-[7px] font-bold text-[#A37F93] uppercase">Print</span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[8.5px] font-bold text-[#EC65A9] shadow-2xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                      LIVE
                    </span>
                    <span className="h-1.5 w-10 rounded-full bg-[#F49AC2]/55" />
                  </div>
                </div>
              </div>
            </div>

            {/* 3D Right Side Wall with Pleated Pink Curtain + Side Logo */}
            <div className="hidden sm:flex relative -ml-2 my-2 w-[78px] rounded-r-[22px] bg-gradient-to-b from-[#FFF9FC] via-[#FCEAF3] to-[#F7D7E8] border-y-2 border-r-2 border-white shadow-[10px_14px_28px_-12px_rgba(88,49,107,0.28)] overflow-hidden">
              {/* Pleated Pink Privacy Curtain */}
              <div
                className="w-[34px] h-full border-r border-[#F49AC2]/40"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #F6A2CA 0px, #FCD2E6 4px, #EC7EB2 8px, #FAD5E7 11px)',
                }}
              />
              {/* Side Branding Panel */}
              <div className="flex-1 flex flex-col items-center justify-center gap-1 px-1">
                <svg viewBox="0 0 32 26" className="w-6 h-5 text-[#EC65A9]" fill="none">
                  <rect x="3" y="6" width="26" height="17" rx="4.5" stroke="currentColor" strokeWidth="2.1" />
                  <circle cx="16" cy="14.5" r="4.2" stroke="currentColor" strokeWidth="2" />
                </svg>
                <span className="font-display text-[8.5px] font-extrabold text-[#C94280] tracking-tight">
                  LumiBooth
                </span>
              </div>
            </div>
          </div>
        </button>

        {/* Official LumiBooth Chibi Mascot holding Pink Camera (Bottom-Right Foreground) */}
        <div className="pointer-events-none absolute -bottom-2 -right-1 sm:right-0 z-30 animate-float-slow">
          <img
            src="/mascot-girl-camera.png"
            alt="Mascot LumiBooth cầm máy ảnh hồng"
            className="h-[132px] sm:h-[162px] w-auto object-contain drop-shadow-[0_12px_22px_rgba(236,101,169,0.34)]"
          />
        </div>
      </div>
    </div>
  );
};
