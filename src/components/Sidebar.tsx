import React, { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FolderHeart,
  Frame,
  Heart,
  Home,
  Images,
  Settings,
  X,
} from 'lucide-react';
import type { NavItemId } from '../types/studio';

interface SidebarProps {
  activeNav: NavItemId;
  onSelectNav: (id: NavItemId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  capturedCount: number;
}

const NAV_ITEMS: {
  id: NavItemId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
}[] = [
  { id: 'home', label: 'Trang chủ', icon: Home },
  { id: 'studio', label: 'Studio', icon: Camera, badge: 'LIVE' },
  { id: 'collections', label: 'Bộ sưu tập', icon: FolderHeart },
  { id: 'frames', label: 'Khung ảnh', icon: Frame },
  { id: 'gallery', label: 'Thư viện ảnh', icon: Images },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  mobileOpen,
  onCloseMobile,
  capturedCount,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lumibooth_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('lumibooth_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const renderContent = (isCompact: boolean) => (
    <div
      className="relative flex h-full flex-col rounded-[32px] overflow-hidden border-[2px] border-[#F8B9D9]"
      style={{
        background: 'linear-gradient(180deg, #FFF9FC 0%, #FFF5FA 55%, #FFEDF6 100%)',
        boxShadow:
          '0 0 28px -4px rgba(244, 139, 184, 0.42), inset 0 2px 6px rgba(255, 255, 255, 0.96)',
      }}
    >
      {/* Decorative Pastel Pink Cloud Wave Top-Right */}
      <svg
        viewBox="0 0 120 70"
        className="pointer-events-none absolute top-0 right-0 w-28 h-auto opacity-70"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M18 0 C32 22, 58 18, 76 32 C92 44, 108 38, 120 56 L120 0 Z"
          fill="#FAD1E6"
        />
        <path
          d="M92 14 Q92 22 100 22 Q92 22 92 30 Q92 22 84 22 Q92 22 92 14 Z"
          fill="#FFFFFF"
        />
        <path
          d="M72 8 Q72 13 77 13 Q72 13 72 18 Q72 13 67 13 Q72 13 72 8 Z"
          fill="#FFFFFF"
          opacity="0.85"
        />
      </svg>

      {/* Decorative Pastel Pink Cloud Wave Bottom-Right */}
      <svg
        viewBox="0 0 130 64"
        className="pointer-events-none absolute bottom-0 right-0 w-32 h-auto opacity-80"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M28 64 C42 40, 68 48, 86 30 C98 18, 114 22, 130 12 L130 64 Z"
          fill="#FAD1E6"
        />
        <path
          d="M104 38 Q104 44 110 44 Q104 44 104 50 Q104 44 98 44 Q104 44 104 38 Z"
          fill="#FFFFFF"
        />
      </svg>

      {/* Brand Header */}
      <div
        className={`relative flex items-center pt-5 pb-4 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className="flex items-center gap-3">
          {/* Glossy Jelly-Pink 3D Camera Emblem with Sparkle Rays */}
          <button
            type="button"
            onClick={isCompact ? toggleCollapsed : undefined}
            title={isCompact ? 'Mở rộng menu' : undefined}
            className={`relative shrink-0 ${isCompact ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <svg
              viewBox="0 0 22 20"
              className="pointer-events-none absolute -top-2.5 -right-2.5 h-4 w-4.5 text-[#F47EB6]"
              fill="none"
              aria-hidden="true"
            >
              <path d="M5 14L8 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M11 15L17 8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M13 17L20 15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            <div
              className={`relative flex items-center justify-center rounded-[18px] border border-white/80 text-white transition-all ${
                isCompact ? 'h-11 w-11' : 'h-12 w-12'
              }`}
              style={{
                background: 'linear-gradient(180deg, #FFA2D2 0%, #F46CB0 58%, #EC559F 100%)',
                boxShadow:
                  '0 10px 22px -6px rgba(236, 101, 169, 0.58), inset 0 2px 4px rgba(255, 255, 255, 0.65)',
              }}
            >
              <span className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full bg-white/35 blur-[1px]" />
              <Camera
                className={`relative text-white ${isCompact ? 'h-5 w-5' : 'h-6 w-6'}`}
                strokeWidth={2.1}
              />
            </div>
          </button>

          {!isCompact && (
            <div className="min-w-0">
              <div className="font-display text-[18.5px] font-black tracking-tight text-[#431C5D] leading-none flex items-center gap-1.5">
                <span>LumiBooth</span>
                <Heart className="h-3.5 w-3.5 text-[#F47EB6] fill-[#F9A8D0] shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-[#9C76B8] mt-1 flex items-center gap-1">
                <Cloud className="h-3 w-3 fill-[#D9C2FA] text-[#9C76B8]" />
                <span>Bunny Cloud Studio</span>
              </div>
            </div>
          )}
        </div>

        {!isCompact && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-full text-[#8F6A7E] hover:bg-[#FFEBF4]"
            aria-label="Đóng menu"
          >
            <X className="h-4.5 w-4.5" strokeWidth={1.9} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        className={`relative flex-1 overflow-y-auto py-1.5 space-y-1.5 ${
          isCompact ? 'px-2' : 'px-3.5'
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <div key={item.id} className="relative">
              {/* Cute 3 Pink Sparkle Rays popping off top-left of Active Pill */}
              {isActive && !isCompact && (
                <svg
                  viewBox="0 0 22 22"
                  className="pointer-events-none absolute -top-2.5 -left-2 z-20 h-4.5 w-4.5 text-[#F47EB6]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M16 14L11 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M11 16L4 10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M9 19L2 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              )}

              <button
                onClick={() => {
                  onSelectNav(item.id);
                  onCloseMobile();
                }}
                title={isCompact ? item.label : undefined}
                aria-label={item.label}
                style={
                  isActive
                    ? {
                        background:
                          'linear-gradient(180deg, #FF92C9 0%, #F364A9 58%, #E94E9A 100%)',
                        boxShadow:
                          '0 10px 22px -6px rgba(236, 101, 169, 0.58), inset 0 2px 3px rgba(255, 255, 255, 0.5)',
                      }
                    : undefined
                }
                className={`group relative overflow-hidden flex items-center rounded-full text-[13.5px] font-bold transition-all duration-200 cursor-pointer ${
                  isCompact
                    ? 'h-11 w-11 mx-auto justify-center px-0'
                    : 'w-full justify-between px-4 py-2.5'
                } ${
                  isActive
                    ? 'text-white border border-white/65'
                    : 'text-[#4A2E5E] hover:bg-[#FFF0F7] hover:text-[#D64E8B]'
                }`}
              >
                {isActive && (
                  <span className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-white/28 blur-[1px]" />
                )}

                <span className="relative flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      isActive ? 'text-white' : 'text-[#8B76A0] group-hover:text-[#EC65A9]'
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.85}
                  />
                  {!isCompact && <span>{item.label}</span>}
                </span>

                {!isCompact && item.badge && (
                  <span
                    className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                      isActive
                        ? 'bg-white/25 text-white backdrop-blur-xs border border-white/35'
                        : 'bg-[#FFF0F7] border border-[#F6B4D5] text-[#EC65A9]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full animate-pulse ${
                        isActive ? 'bg-white' : 'bg-[#EC65A9]'
                      }`}
                    />
                    {item.badge}
                  </span>
                )}

                {isCompact && item.badge && (
                  <span
                    className={`absolute top-2 right-2 h-2 w-2 rounded-full animate-pulse ${
                      isActive ? 'bg-white' : 'bg-[#EC65A9]'
                    }`}
                  />
                )}

                {!isCompact && item.id === 'gallery' && capturedCount > 0 && (
                  <span
                    className={`relative rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-[#FFEAF3] text-[#C94280]'
                    }`}
                  >
                    {capturedCount}
                  </span>
                )}

                {isCompact && item.id === 'gallery' && capturedCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[#EC65A9] text-white text-[9.5px] font-extrabold flex items-center justify-center px-1 border border-white">
                    {capturedCount}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </nav>

      {/* Bottom Kawaii Mascot & Cloud Sync Card */}
      {isCompact ? (
        <div className="relative p-2 pb-3 flex justify-center">
          <button
            type="button"
            onClick={toggleCollapsed}
            title="Mở rộng menu LumiBooth"
            className="group rounded-2xl bg-white/85 hover:bg-white border border-[#F8B9D9]/70 p-1.5 shadow-xs transition-transform hover:scale-105 cursor-pointer"
          >
            <img
              src="/homepage/header-peeking-mascot.png"
              alt="Lumi Mascot"
              className="h-10 w-10 object-contain select-none"
            />
          </button>
        </div>
      ) : (
        <div className="relative p-3.5 pt-2">
          <div className="relative rounded-[26px] bg-gradient-to-b from-[#FFF5FA] via-white to-[#FFF0F7] border-[1.5px] border-white p-3 pt-1 text-center shadow-[0_12px_26px_-14px_rgba(236,101,169,0.3)]">
            {/* Mascot Peeking Inside Card */}
            <div className="relative -mt-3 flex justify-center">
              <img
                src="/homepage/header-peeking-mascot.png"
                alt="Lumi Chibi Photographer Mascot"
                className="h-[88px] w-auto object-contain select-none drop-shadow-[0_6px_12px_rgba(236,101,169,0.2)]"
              />
            </div>

            <div className="mt-1">
              <div className="font-display text-[12.5px] font-extrabold text-[#431C5D] leading-snug">
                Chụp khoảnh khắc thật đáng yêu{' '}
                <Heart className="inline h-3.5 w-3.5 text-[#F26CA7] fill-[#F789BC] -mt-0.5" />
              </div>
              <div className="text-[11px] font-semibold text-[#96738A] mt-0.5 flex items-center justify-center gap-1">
                <span>cùng LumiBooth!</span>
                <Heart className="h-3 w-3 text-[#F26CA7] fill-[#F789BC]" />
              </div>
            </div>

            {/* Glossy Cloud Sync Bar */}
            <div className="mt-2.5 pt-2.5 border-t border-[#F9D8EA]/70">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#7A5468] mb-1.5">
                <span>Cloud Sync</span>
                <span className="text-[#EC65A9]">78%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#FDEAF3] overflow-hidden shadow-inner">
                <div
                  className="h-full w-[78%] rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, #FF8EC7 0%, #EC5FA5 100%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Floating Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:block relative shrink-0 h-screen sticky top-0 p-3 pr-0 z-30 transition-[width] duration-300 ease-out ${
          collapsed ? 'w-[86px]' : 'w-[244px] xl:w-[254px]'
        }`}
      >
        {renderContent(collapsed)}

        {/* Cute Floating Collapse / Expand Toggle Button on Right Edge */}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="absolute top-8 -right-3.5 z-40 flex h-7 w-7 items-center justify-center rounded-full bg-white hover:bg-[#FFF0F7] border-[2px] border-[#F6B4D5] text-[#EC65A9] shadow-[0_6px_16px_-4px_rgba(236,101,169,0.5)] transition-transform hover:scale-110 cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
          ) : (
            <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
          )}
        </button>
      </aside>

      {/* Mobile / Tablet Drawer (always expanded) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-2">
          <div
            className="fixed inset-0 bg-[#3D2232]/28 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative w-[266px] max-w-[84vw] h-full">{renderContent(false)}</div>
        </div>
      )}
    </>
  );
};
