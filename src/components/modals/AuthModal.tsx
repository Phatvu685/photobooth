import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Mail,
  Sparkles,
  Store,
  User,
  X,
} from 'lucide-react';

import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export interface StudioUser {
  name: string;
  email: string;
  studioName: string;
  initials: string;
  provider?: 'email' | 'google';
}

interface StoredAccount extends StudioUser {
  id?: string;
  password?: string;
  phone?: string;
  role?: 'customer' | 'staff' | 'admin';
  status?: 'active' | 'locked';
  createdAt?: string;
  lastLoginAt?: string;
}

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  notice?: string | null;
  onClose: () => void;
  onAuthSuccess: (user: StudioUser) => void;
}

const ACCOUNTS_KEY = 'lumibooth_accounts';

function loadStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore quota errors
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const GoogleLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  notice,
  onClose,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [googleStep, setGoogleStep] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  const [name, setName] = useState('');
  const [studioName, setStudioName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestRegister, setSuggestRegister] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const savedGoogleAccounts = loadStoredAccounts().filter((a) => a.provider === 'google');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setGoogleStep(false);
      setError(null);
      setSuggestRegister(false);
      setResetSent(false);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const completeLogin = (user: StudioUser) => {
    onAuthSuccess(user);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuggestRegister(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }

    const accounts = loadStoredAccounts();

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Vui lòng nhập họ và tên của bạn.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận chưa trùng khớp.');
        return;
      }
      if (!agreeTerms) {
        setError('Vui lòng đồng ý với điều khoản sử dụng.');
        return;
      }
      if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
        setError('Email này đã được đăng ký rồi. Hãy chuyển sang tab Đăng nhập nhé!');
        return;
      }

      const displayName = name.trim();
      const studioLabel = studioName.trim() || 'Thành viên LumiBooth';
      const nowIso = new Date().toISOString();
      let remoteId: string | undefined;

      if (supabase && isSupabaseConfigured) {
        setSubmitting(true);
        try {
          const { data, error: sbErr } = await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              data: { full_name: displayName, studio_name: studioLabel },
            },
          });
          if (!sbErr && data?.user?.id) {
            remoteId = data.user.id;
          }
        } catch {
          // fallback to local mirror
        } finally {
          setSubmitting(false);
        }
      }

      const newAccount: StoredAccount = {
        id: remoteId || `acc-${Date.now()}`,
        name: displayName,
        email: normalizedEmail,
        password,
        studioName: studioLabel,
        initials: getInitials(displayName),
        provider: 'email',
        role: 'customer',
        status: 'active',
        createdAt: nowIso,
        lastLoginAt: nowIso,
      };
      saveStoredAccounts([newAccount, ...accounts]);
      completeLogin({
        name: newAccount.name,
        email: newAccount.email,
        studioName: newAccount.studioName,
        initials: newAccount.initials,
        provider: 'email',
      });
      return;
    }

    // Login mode: try Supabase Auth first if configured
    if (supabase && isSupabaseConfigured) {
      setSubmitting(true);
      try {
        const { data, error: sbErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (!sbErr && data?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, studio_name, initials, status, provider')
            .eq('id', data.user.id)
            .maybeSingle();

          if (profile?.status === 'locked') {
            await supabase.auth.signOut();
            setError('Tài khoản này đã bị quản trị viên tạm khóa. Vui lòng liên hệ Studio!');
            setSubmitting(false);
            return;
          }

          const displayName =
            profile?.full_name ||
            (data.user.user_metadata?.full_name as string) ||
            normalizedEmail.split('@')[0];
          const userObj: StudioUser = {
            name: displayName,
            email: normalizedEmail,
            studioName: profile?.studio_name || 'Thành viên LumiBooth',
            initials: profile?.initials || getInitials(displayName),
            provider: (profile?.provider as 'email' | 'google') || 'email',
          };
          setSubmitting(false);
          completeLogin(userObj);
          return;
        }
      } catch {
        // fall through to local accounts check
      } finally {
        setSubmitting(false);
      }
    }

    // Fallback: validate against local registered accounts
    const found = accounts.find((a) => a.email.toLowerCase() === normalizedEmail);
    if (!found) {
      setError('Email này chưa có tài khoản (hoặc chưa tạo mật khẩu).');
      setSuggestRegister(true);
      return;
    }
    if (found.status === 'locked') {
      setError('Tài khoản này đã bị quản trị viên tạm khóa. Vui lòng liên hệ Studio!');
      return;
    }
    if (found.provider === 'google' && !found.password) {
      setError('Email này được tạo bằng Google. Hãy bấm "Tiếp tục với Google" bên dưới nhé!');
      return;
    }
    if (found.password !== password) {
      setError('Mật khẩu chưa chính xác. Vui lòng kiểm tra lại.');
      return;
    }

    const updatedAccounts = accounts.map((a) =>
      a.email.toLowerCase() === normalizedEmail
        ? { ...a, lastLoginAt: new Date().toISOString() }
        : a
    );
    saveStoredAccounts(updatedAccounts);

    completeLogin({
      name: found.name,
      email: found.email,
      studioName: found.studioName,
      initials: found.initials,
      provider: found.provider || 'email',
    });
  };

  const handleRealGoogleOAuth = async () => {
    if (!supabase || !isSupabaseConfigured) {
      setGoogleStep(true);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      // Pre-check whether Google provider is enabled on Supabase Auth so browser never hits raw 400 JSON page
      const sbUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
      const sbKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || '';
      if (sbUrl && sbKey) {
        const settingsRes = await fetch(`${sbUrl}/auth/v1/settings`, {
          headers: { apikey: sbKey },
        }).catch(() => null);
        if (settingsRes?.ok) {
          const settings = (await settingsRes.json()) as { external?: { google?: boolean } };
          if (!settings.external?.google) {
            setGoogleStep(true);
            return;
          }
        }
      }

      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthErr) {
        setGoogleStep(true);
      }
    } catch {
      setGoogleStep(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = googleEmail.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('Vui lòng nhập tài khoản Google (Gmail) hợp lệ.');
      return;
    }
    const fallbackName = normalized
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .split(' ')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
    const displayName = googleName.trim() || fallbackName || 'Khách Google';

    const accounts = loadStoredAccounts();
    const existing = accounts.find((a) => a.email.toLowerCase() === normalized);
    if (existing?.status === 'locked') {
      setError('Tài khoản Google này đã bị quản trị viên tạm khóa. Vui lòng liên hệ Studio!');
      return;
    }
    const nowIso = new Date().toISOString();
    const googleUser: StoredAccount = {
      id: existing?.id || `acc-${Date.now()}`,
      name: existing?.name || displayName,
      email: normalized,
      studioName: existing?.studioName || 'Tài khoản Google',
      initials: getInitials(existing?.name || displayName),
      provider: 'google',
      password: existing?.password,
      phone: existing?.phone,
      role: existing?.role || 'customer',
      status: existing?.status || 'active',
      createdAt: existing?.createdAt || nowIso,
      lastLoginAt: nowIso,
    };

    const nextAccounts = [googleUser, ...accounts.filter((a) => a.email.toLowerCase() !== normalized)];
    saveStoredAccounts(nextAccounts);
    completeLogin({
      name: googleUser.name,
      email: googleUser.email,
      studioName: googleUser.studioName,
      initials: googleUser.initials,
      provider: 'google',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/45 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[440px] max-h-[92vh] overflow-y-auto rounded-[30px] bg-white/96 backdrop-blur-xl shadow-2xl border border-[#EC72A8]/20">
        {/* Cute Pastel Header Strip */}
        <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-[#FFF0F6] via-[#FFF6FB] to-[#FCEAF4] border-b border-[#EC72A8]/12 overflow-hidden">
          <div className="pointer-events-none absolute -top-8 -left-8 h-28 w-28 rounded-full bg-[#DFD2FE]/60 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 rounded-full bg-[#FAD5E8]/65 blur-2xl" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/80 hover:bg-white text-[#8F6A7E] shadow-2xs cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-4.5 w-4.5" />
          </button>

          <div className="relative flex items-center gap-3.5">
            <img
              src="/mascot-girl-camera.png"
              alt="LumiBooth Mascot"
              className="h-[74px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(236,101,169,0.22)] shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1 rounded-full bg-white/90 border border-[#EC72A8]/16 px-2.5 py-0.5 text-[10.5px] font-bold text-[#CE4785]">
                <Sparkles className="h-3 w-3 text-[#EA86B6]" />
                <span>LumiBooth Studio</span>
              </div>
              <h2 className="font-display text-[19px] font-extrabold text-[#3D2232] mt-1.5 leading-tight">
                {googleStep
                  ? 'Đăng nhập với Google'
                  : mode === 'login'
                  ? 'Đăng nhập vào Studio'
                  : 'Đăng ký tài khoản mới'}
              </h2>
              <p className="text-[12px] text-[#786F94] mt-0.5">
                {googleStep
                  ? 'Chọn hoặc nhập Gmail để vào phòng chụp ngay'
                  : mode === 'login'
                  ? 'Đăng nhập để mở phòng chụp & lưu ảnh của bạn'
                  : 'Chưa có mật khẩu? Tạo tài khoản miễn phí trong 10 giây ♥'}
              </p>
            </div>
          </div>

          {!googleStep && (
            <div className="relative mt-4 grid grid-cols-2 gap-1.5 rounded-full bg-white/85 p-1 border border-[#EC72A8]/14 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSuggestRegister(false);
                }}
                className={`rounded-full py-2 text-[12.5px] font-bold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'lavender-pill-active text-white'
                    : 'text-[#8A6478] hover:text-[#3D2232]'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setSuggestRegister(false);
                }}
                className={`rounded-full py-2 text-[12.5px] font-bold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'lavender-pill-active text-white'
                    : 'text-[#8A6478] hover:text-[#3D2232]'
                }`}
              >
                Đăng ký
              </button>
            </div>
          )}
        </div>

        {/* Studio Gate Notice Banner */}
        {notice && (
          <div className="mx-6 mt-4 rounded-2xl bg-[#FFF0F7] border border-[#F49AC2]/45 px-3.5 py-2.5 text-[12px] font-semibold text-[#C94280] flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#EC65A9]" />
            <span>{notice}</span>
          </div>
        )}

        {/* Google Account Sign-In Step */}
        {googleStep ? (
          <div className="p-6 space-y-4">
            <button
              type="button"
              onClick={() => {
                setGoogleStep(false);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#8A6478] hover:text-[#3D2232] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại đăng nhập Email</span>
            </button>

            {savedGoogleAccounts.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11.5px] font-bold text-[#7A5468]">
                  Chọn tài khoản Google đã đăng nhập:
                </div>
                {savedGoogleAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() =>
                      completeLogin({
                        name: acc.name,
                        email: acc.email,
                        studioName: acc.studioName,
                        initials: acc.initials,
                        provider: 'google',
                      })
                    }
                    className="w-full flex items-center gap-3 rounded-2xl border border-[#EC72A8]/20 bg-[#FFF9FC] hover:bg-[#FFF0F7] p-3 text-left transition-colors cursor-pointer"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full lavender-gradient text-white text-[12px] font-extrabold">
                      {acc.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#3D2232] truncate">{acc.name}</div>
                      <div className="text-[11.5px] text-[#8A6478] truncate">{acc.email}</div>
                    </div>
                    <GoogleLogo />
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleGoogleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">
                  Địa chỉ Gmail của bạn *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                  <input
                    required
                    type="email"
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    placeholder="tenban@gmail.com"
                    className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/18 pl-10 pr-4 py-2.5 text-[13px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">
                  Tên hiển thị (tùy chọn)
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                  <input
                    type="text"
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder="VD: Thảo Vy"
                    className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/18 pl-10 pr-4 py-2.5 text-[13px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-[#FFF0F5] border border-[#F48BB8]/40 px-3.5 py-2 text-[12px] font-semibold text-[#C93B77]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-white hover:bg-[#FFF5FA] border-2 border-[#EC65A9]/35 py-3 text-[13.5px] font-bold text-[#3D2232] shadow-sm transition-all cursor-pointer"
              >
                <GoogleLogo />
                <span>Tiếp tục vào Studio bằng Google</span>
              </button>
            </form>
          </div>
        ) : (
          /* Email & Password Form Body */
          <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">
                    Họ và tên
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="VD: Thảo Vy"
                      className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 pl-9 pr-3 py-2.5 text-[12.5px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">
                    Tên Studio (tùy chọn)
                  </label>
                  <div className="relative">
                    <Store className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                    <input
                      type="text"
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      placeholder="Lumi Studio"
                      className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 pl-9 pr-3 py-2.5 text-[12.5px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@gmail.com"
                  autoComplete="email"
                  className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-4 py-2.5 text-[13px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">Mật khẩu</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-10 py-2.5 text-[13px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9288AD] hover:text-[#C94280] cursor-pointer"
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-[11.5px] font-bold text-[#5A5075] mb-1">
                  Xác nhận mật khẩu
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A90B5]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    autoComplete="new-password"
                    className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-4 py-2.5 text-[13px] text-[#3D2232] outline-none focus:border-[#EC72A8] focus:bg-white"
                  />
                </div>
              </div>
            )}

            {mode === 'login' ? (
              <div className="flex items-center justify-between text-[12px] pt-0.5">
                <label className="inline-flex items-center gap-2 text-[#665D80] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#EC72A8] rounded cursor-pointer"
                  />
                  <span>Ghi nhớ đăng nhập</span>
                </label>
                <button
                  type="button"
                  onClick={() => setResetSent(true)}
                  className="font-semibold text-[#DB5492] hover:underline cursor-pointer"
                >
                  Quên mật khẩu?
                </button>
              </div>
            ) : (
              <label className="flex items-start gap-2 text-[11.5px] text-[#665D80] pt-0.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#EC72A8] rounded cursor-pointer"
                />
                <span>
                  Tôi đồng ý với <strong className="text-[#C94280]">Điều khoản dịch vụ</strong> và{' '}
                  <strong className="text-[#C94280]">Chính sách bảo mật</strong> của LumiBooth.
                </span>
              </label>
            )}

            {resetSent && mode === 'login' && (
              <div className="flex items-center gap-2 rounded-xl bg-[#ECFDF5] border border-[#10B981]/25 px-3 py-2 text-[11.5px] font-semibold text-[#158058]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Nếu chưa có mật khẩu, bạn có thể chuyển sang tab Đăng ký để tạo tài khoản mới!</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-[#FFF0F5] border border-[#F48BB8]/40 px-3.5 py-2.5 text-[12px] font-semibold text-[#C93B77] space-y-1.5">
                <div>{error}</div>
                {suggestRegister && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                      setSuggestRegister(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#EC65A9]/30 px-3 py-1 text-[11.5px] font-bold text-[#C94280] hover:bg-[#FFEAF3] cursor-pointer"
                  >
                    Đăng ký tài khoản mới ngay →
                  </button>
                )}
              </div>
            )}

            {/* Submit CTA */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl lavender-pill-active py-3 text-[13.5px] font-bold text-white hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'login'
                  ? 'Đăng nhập vào Studio'
                  : 'Đăng ký & vào Studio'}
              </span>
              <Heart className="h-3.5 w-3.5 fill-white/80" />
            </button>

            {/* Divider */}
            <div className="relative py-1 flex items-center justify-center">
              <span className="h-px flex-1 bg-[#F9D8EA]" />
              <span className="px-3 text-[11px] font-semibold text-[#968CB2]">
                Hoặc đăng nhập nhanh
              </span>
              <span className="h-px flex-1 bg-[#F9D8EA]" />
            </div>

            {/* Prominent Google Sign-In Button */}
            <button
              type="button"
              disabled={submitting}
              onClick={handleRealGoogleOAuth}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-white hover:bg-[#FFF5FA] border border-[#EC72A8]/25 py-2.5 text-[13px] font-bold text-[#3D2232] shadow-2xs transition-colors cursor-pointer"
            >
              <GoogleLogo />
              <span>Tiếp tục với tài khoản Google</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
