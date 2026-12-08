import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronRight,
  Edit3,
  Heart,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { CameraDevice } from '../types/studio';
import type { StudioUser } from './modals/AuthModal';

interface HeaderProps {
  sessionName: string;
  onChangeSessionName: (name: string) => void;
  activeDevice: CameraDevice;
  isLive: boolean;
  onOpenBridgeModal: () => void;
  onOpenAdminPortal: () => void;
  onOpenMobileMenu: () => void;
  onOpenBookingModal?: () => void;
  currentUser: StudioUser | null;
  onOpenAuthModal: (mode: 'login' | 'register') => void;
  onLogoutUser: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sessionName,
  onChangeSessionName,
  onOpenAdminPortal,
  onOpenMobileMenu,
  onOpenBookingModal,
  currentUser,
  onOpenAuthModal,
  onLogoutUser,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(sessionName);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed) onChangeSessionName(trimmed);
    else setDraftName(sessionName);
    setEditing(false);
  };

  const displayTitle =
    sessionName === 'Phiên chụp mới • LumiBooth' ? 'Photobooth' : sessionName;

  return (
    <header className="sticky top-0 z-30 px-3 lg:px-5 pt-9 pb-2.5">
      {/* Main Glossy Pastel Pill Bar */}
      <div
        className="relative flex items-center justify-between gap-3 rounded-full px-3.5 sm:px-5 h-[62px] border-[2.5px] border-white backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,250,253,0.97) 0%, rgba(248,239,255,0.96) 45%, rgba(255,241,249,0.97) 100%)',
          boxShadow:
            '0 10px 26px -8px rgba(236, 101, 169, 0.36), 0 0 0 2px rgba(244, 184, 218, 0.55), inset 0 2px 6px rgba(255, 255, 255, 0.95)',
        }}
      >
        {/* Subtle Lavender 4-Point Star Sparkle to the left of Mascot */}
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none hidden xl:block absolute left-[40.5%] top-1/2 -translate-y-1/2 h-5 w-5 text-[#DCCBFA]"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2 Q12 12 22 12 Q12 12 12 22 Q12 12 2 12 Q12 12 12 2 Z" />
        </svg>

        {/* Center Peeking Winking Chibi Mascot (Full Unclipped Height Popping Above Pill!) */}
        <div className="pointer-events-none hidden lg:flex absolute left-1/2 -translate-x-1/2 bottom-[2px] z-20 items-end select-none">
          <img
            src="/homepage/header-peeking-mascot.png"
            alt="LumiBooth Mascot"
            className="h-[96px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(236,101,169,0.22)]"
          />
        </div>

        {/* Left: Mobile Menu + Crowned Pink Camera Badge + Title & Subtitle */}
        <div className="relative z-10 flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-full text-[#7A5468] hover:bg-[#FFF0F6] cursor-pointer"
            aria-label="Mở menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Cute Crowned Pink Camera inside Soft White Rounded Box */}
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/90 border border-[#F9D8EA]/80 shadow-xs">
            <img
              src="/homepage/header-crown-camera.png"
              alt="Photobooth Camera"
              className="h-13 w-13 object-contain -mt-2.5 drop-shadow-xs"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {editing ? (
                <div className="flex items-center gap-1.5">
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && commitName()}
                    onBlur={commitName}
                    autoFocus
                    className="text-[14px] font-bold text-[#3D2232] bg-[#FFF4F9] border border-[#EC72A8]/40 rounded-full px-3 py-0.5 outline-none w-44 sm:w-56"
                  />
                  <button
                    onClick={commitName}
                    className="p-1 rounded-full bg-[#EC65A9] text-white cursor-pointer"
                    aria-label="Lưu tên phiên"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setDraftName(sessionName);
                    setEditing(true);
                  }}
                  className="group flex items-center gap-1.5 text-left min-w-0 cursor-pointer"
                  title="Nhấn để đổi tên phiên chụp"
                >
                  <h1 className="font-display text-[17px] sm:text-[18.5px] font-black text-[#431C5D] tracking-tight leading-none truncate">
                    {displayTitle}
                  </h1>
                  <Heart className="h-4 w-4 text-[#F26CA7] fill-[#F789BC] shrink-0" />
                  <Edit3
                    className="h-3 w-3 text-[#B68FA4] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    strokeWidth={1.8}
                  />
                </button>
              )}
            </div>
            <div className="hidden sm:flex items-center gap-1 text-[11.5px] font-semibold text-[#8C647A] mt-0.5">
              <span>
                {currentUser
                  ? `Xin chào ${currentUser.name} • Lưu giữ kỷ niệm`
                  : 'Chụp khoảnh khắc • Lưu giữ kỷ niệm'}
              </span>
              <Sparkles className="h-3.5 w-3.5 text-[#F6B446]" />
            </div>
          </div>
        </div>

        {/* Right: Bell, Lock, Subtle Divider, Glossy Jelly-Pink "Đặt lịch ngay ›" & "Đăng nhập" */}
        <div className="relative z-10 flex items-center gap-2 shrink-0">
          <button
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3ECFF] hover:bg-[#FCE8F3] border border-white text-[#4A2663] shadow-2xs transition-colors cursor-pointer"
            title="Thông báo Studio"
          >
            <Bell className="h-4 w-4" strokeWidth={1.9} />
          </button>

          <button
            onClick={onOpenAdminPortal}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3ECFF] hover:bg-[#FCE8F3] border border-white text-[#4A2663] hover:text-[#EC65A9] shadow-2xs transition-colors cursor-pointer"
            title="Đăng nhập Admin (/admin)"
          >
            <Lock className="h-4 w-4" strokeWidth={1.9} />
          </button>

          {/* Subtle Vertical Divider matching mockup */}
          <span className="hidden sm:block h-6 w-px bg-[#EED6E6] mx-0.5" />

          {/* Glossy Jelly-Pink "Đặt lịch ngay ›" Button */}
          {onOpenBookingModal && (
            <button
              onClick={onOpenBookingModal}
              className="hidden sm:inline-flex relative overflow-hidden items-center gap-1.5 h-[38px] rounded-full px-4.5 text-[12.5px] font-extrabold text-white transition-all hover:-translate-y-0.5 hover:brightness-105 cursor-pointer"
              style={{
                background: 'linear-gradient(180deg, #FF92C9 0%, #F264A8 55%, #E84D98 100%)',
                boxShadow:
                  '0 8px 18px -5px rgba(236, 101, 169, 0.65), inset 0 2px 3px rgba(255, 255, 255, 0.55)',
              }}
            >
              {/* Glossy Top Specular Shine */}
              <span className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-white/30 blur-[1px]" />
              <Calendar className="relative h-3.5 w-3.5" strokeWidth={2.2} />
              <span className="relative">Đặt lịch ngay</span>
              <ChevronRight className="relative h-3.5 w-3.5 -ml-0.5" strokeWidth={2.6} />
            </button>
          )}

          {/* Account Avatar OR Glossy Jelly-Pink "Đăng nhập" Button */}
          <div className="relative" ref={menuRef}>
            {currentUser ? (
              <>
                <button
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="inline-flex relative overflow-hidden items-center gap-2 h-[38px] rounded-full pl-1.5 pr-3.5 text-white cursor-pointer"
                  style={{
                    background: 'linear-gradient(180deg, #FF92C9 0%, #F264A8 55%, #E84D98 100%)',
                    boxShadow:
                      '0 8px 18px -5px rgba(236, 101, 169, 0.6), inset 0 2px 3px rgba(255, 255, 255, 0.5)',
                  }}
                  title={`${currentUser.name} • ${currentUser.email}`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#D64E8B] text-[11px] font-extrabold">
                    {currentUser.initials}
                  </span>
                  <span className="hidden md:inline text-[12px] font-extrabold max-w-[90px] truncate">
                    {currentUser.name}
                  </span>
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-12 z-40 w-60 rounded-2xl bg-white/96 backdrop-blur-xl border border-[#EC72A8]/20 shadow-xl shadow-[#C94280]/15 p-3 space-y-2">
                    <div className="px-2 py-1.5 border-b border-[#EC72A8]/10">
                      <div className="text-[13px] font-bold text-[#3D2232] truncate">
                        {currentUser.name}
                      </div>
                      <div className="text-[11px] text-[#8A6478] truncate">{currentUser.email}</div>
                    </div>
                    <button
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuthModal('login');
                      }}
                      className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-[#C94280] hover:bg-[#FFF2F7] cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Đổi tài khoản</span>
                    </button>
                    <button
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuthModal('register');
                      }}
                      className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-[#7A5468] hover:bg-[#FFF2F7] cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Đăng ký tài khoản mới</span>
                    </button>
                    <button
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onLogoutUser();
                      }}
                      className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-[#D4447D] hover:bg-[#FFF0F6] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="relative">
                {/* Tiny Cute Sparkle Rays on top-right corner */}
                <svg
                  viewBox="0 0 22 18"
                  className="pointer-events-none hidden sm:block absolute -top-4 -right-2 h-4 w-5 text-[#EC65A9]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M5 13L7 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M11 14L16 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M13 16L19 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>

                <button
                  onClick={() => onOpenAuthModal('login')}
                  className="relative overflow-hidden inline-flex items-center gap-1.5 h-[38px] rounded-full px-4.5 text-[12.5px] font-extrabold text-white transition-all hover:-translate-y-0.5 hover:brightness-105 cursor-pointer"
                  style={{
                    background: 'linear-gradient(180deg, #FF92C9 0%, #F264A8 55%, #E84D98 100%)',
                    boxShadow:
                      '0 8px 18px -5px rgba(236, 101, 169, 0.65), inset 0 2px 3px rgba(255, 255, 255, 0.55)',
                  }}
                >
                  <span className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-white/30 blur-[1px]" />
                  <LogIn className="relative h-3.5 w-3.5" strokeWidth={2.2} />
                  <span className="relative">Đăng nhập</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
