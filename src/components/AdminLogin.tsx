import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';

interface AdminLoginProps {
  onSuccess: () => void;
  onBackToStudio: () => void;
}

import { loadManagedAccounts } from '../data/adminData';
export const ADMIN_DEMO_USER = 'admin';
export const ADMIN_DEMO_PASS = 'lumi2026';

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onSuccess,
  onBackToStudio,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = username.trim().toLowerCase();
    if (normalized === ADMIN_DEMO_USER && password === ADMIN_DEMO_PASS) {
      setError(null);
      onSuccess();
      return;
    }

    const adminAccounts = loadManagedAccounts().filter((a) => a.role === 'admin');
    const matched = adminAccounts.find(
      (a) => a.email.toLowerCase() === normalized && a.password === password
    );
    if (matched) {
      if (matched.status === 'locked') {
        setError('Tài khoản quản trị này đang bị khóa!');
        return;
      }
      setError(null);
      onSuccess();
      return;
    }

    setError('Tài khoản hoặc mật khẩu chưa đúng. Vui lòng thử lại!');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 text-[#3D2232] overflow-hidden">
      {/* Decorative soft clouds along bottom */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-32 overflow-hidden z-0 opacity-75">
        <div className="absolute -bottom-14 left-10 h-36 w-72 rounded-full bg-white/85 blur-md" />
        <div className="absolute -bottom-16 right-10 h-36 w-80 rounded-full bg-white/85 blur-md" />
      </div>

      <div className="relative z-10 w-full max-w-[430px]">
        {/* Floating cute chibi mascot peeking gently above card */}
        <div className="flex justify-center -mb-4 relative z-20 pointer-events-none select-none">
          <img
            src="/mascot-girl-camera.png"
            alt="LumiBooth Admin Mascot"
            className="h-[116px] w-auto object-contain drop-shadow-[0_10px_20px_rgba(124,94,224,0.22)] animate-float-slow"
          />
        </div>

        <div className="studio-card rounded-[30px] p-6 sm:p-7 pt-8 space-y-5 overflow-hidden">
          <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[#FCE0EE]/55 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-[#FFE0EE]/55 blur-2xl" />

          {/* Header */}
          <div className="relative text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFEBF4] to-[#FFF0F6] border border-[#EC72A8]/18 px-3 py-1 text-[11px] font-bold text-[#CE4785]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#EC72A8]" />
              <span>LumiBooth Admin Portal</span>
              <Sparkles className="h-3 w-3 text-[#EA86B6]" />
            </div>
            <h1 className="font-display text-[22px] font-extrabold text-[#3D2232] mt-3">
              Đăng nhập Quản trị
            </h1>
            <p className="text-[12.5px] text-[#916C80] mt-1">
              Khu vực quản lý doanh thu, phòng chụp, khung ảnh &amp; máy in
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="relative space-y-3.5">
            <div>
              <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1.5">
                Tài khoản quản trị
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#948AB0]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError(null);
                  }}
                  placeholder="Nhập tài khoản..."
                  autoComplete="username"
                  className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/18 pl-10 pr-4 py-2.5 text-[13px] font-medium text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#948AB0]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="Nhập mật khẩu truy cập..."
                  autoComplete="current-password"
                  autoFocus
                  className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/18 pl-10 pr-11 py-2.5 text-[13px] font-medium text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#8F85AC] hover:text-[#C94280] cursor-pointer"
                  aria-label="Hiện hoặc ẩn mật khẩu"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-[#FFF0F5] border border-[#F48BB8]/40 px-3.5 py-2 text-[12px] font-semibold text-[#C93B77]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl lavender-pill-active py-3 text-[13.5px] font-bold text-white hover:opacity-95 transition-opacity cursor-pointer mt-1"
            >
              <KeyRound className="h-4 w-4" strokeWidth={2.1} />
              <span>Truy cập Admin Dashboard</span>
            </button>
          </form>

          {/* Subtle Demo Credentials Hint */}
          <div className="relative rounded-2xl bg-gradient-to-r from-[#FFF4F9] to-[#FFF4F9] border border-[#EC72A8]/14 px-3.5 py-2.5 text-center text-[11.5px] text-[#835D71]">
            <span className="font-semibold text-[#C94280]">Tài khoản mặc định:</span>{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-bold text-[#4B3A8C]">admin</code>
            {' / '}
            <code className="rounded bg-white px-1.5 py-0.5 font-bold text-[#C84E8A]">
              lumi2026
            </code>
          </div>

          {/* Back to Studio */}
          <div className="relative pt-1 flex items-center justify-center">
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#7A7096] hover:text-[#C94280] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại màn hình Studio</span>
              <Heart className="h-3 w-3 text-[#F08BB8] fill-[#FBD5E6]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
