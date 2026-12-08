import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Camera,
  Check,
  ContactRound,
  CreditCard,
  Frame,
  Heart,
  Layers,
  Lock,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlock,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  formatVnd,
  INITIAL_BOOTHS,
  INITIAL_ORDERS,
  INITIAL_PACKAGES,
  INITIAL_STAFF,
  WEEKLY_REVENUE,
  type BoothUnit,
  type PricingPackage,
  type StaffMember,
} from '../data/adminData';
import type {
  CapturedPhoto,
  FrameTemplate,
  PhotostripLayout,
  StylePreset,
} from '../types/studio';
import { TemplateEditor } from './TemplateEditor';
import { AdminAccountsTab } from './admin/AdminAccountsTab';
import { AdminCustomersTab } from './admin/AdminCustomersTab';
import { AdminAiTab } from './admin/AdminAiTab';

type AdminTab = 'overview' | 'accounts' | 'customers' | 'ai' | 'packages' | 'frames' | 'orders' | 'hardware';

interface AdminDashboardProps {
  templates: FrameTemplate[];
  samplePhotos: CapturedPhoto[];
  activeStyle: StylePreset;
  onUploadCustomFrame: (tpl: FrameTemplate) => void;
  onUpdateFrame: (tpl: FrameTemplate) => void;
  onDeleteFrame: (id: string) => void;
  onResetDefaultFrames: () => void;
  onPreviewFrame: (tpl: FrameTemplate) => void;
  onOpenQrModal: () => void;
  onGoStudio: () => void;
  onLogout: () => void;
}

const ADMIN_TABS: {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
  { id: 'accounts', label: 'Quản trị tài khoản', icon: UserCog },
  { id: 'customers', label: 'Quản trị khách hàng', icon: ContactRound },
  { id: 'ai', label: 'Quản lý AI', icon: Sparkles },
  { id: 'packages', label: 'Gói chụp & Giá', icon: CreditCard },
  { id: 'frames', label: 'Khung ảnh PNG', icon: Frame },
  { id: 'orders', label: 'Đơn hàng & Phiên', icon: Receipt },
  { id: 'hardware', label: 'Máy móc & Nhân sự', icon: Users },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  templates,
  samplePhotos,
  activeStyle,
  onUploadCustomFrame,
  onUpdateFrame,
  onDeleteFrame,
  onResetDefaultFrames,
  onPreviewFrame,
  onOpenQrModal,
  onGoStudio,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [booths, setBooths] = useState<BoothUnit[]>(INITIAL_BOOTHS);
  const [packages, setPackages] = useState<PricingPackage[]>(INITIAL_PACKAGES);
  const [orders] = useState(INITIAL_ORDERS);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);

  // Overview chart hover
  const [hoveredDay, setHoveredDay] = useState<string>('T7');

  // Orders filter
  const [orderSearch, setOrderSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'VietQR' | 'MoMo' | 'Tiền mặt'>('all');

  // New Package inline form
  const [addingPkg, setAddingPkg] = useState(false);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgLayout, setNewPkgLayout] = useState<PhotostripLayout>('4-cut');
  const [newPkgPrice, setNewPkgPrice] = useState('90000');

  // Add / Edit / Filter Frames in Admin
  const [frameFilter, setFrameFilter] = useState<'all' | PhotostripLayout>('all');
  const [addingFrame, setAddingFrame] = useState(false);
  const [editingFrame, setEditingFrame] = useState<FrameTemplate | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchPay = paymentFilter === 'all' || o.paymentMethod === paymentFilter;
      const q = orderSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.booth.toLowerCase().includes(q) ||
        o.packageName.toLowerCase().includes(q) ||
        o.frameName.toLowerCase().includes(q);
      return matchPay && matchQuery;
    });
  }, [orders, orderSearch, paymentFilter]);

  const toggleBoothMaintenance = (id: string) => {
    setBooths((prev) =>
      prev.map((b) =>
        b.id === id
          ? { ...b, status: b.status === 'maintenance' ? 'ready' : 'maintenance' }
          : b
      )
    );
  };

  const refillPaper = (id: string) => {
    setBooths((prev) => prev.map((b) => (b.id === id ? { ...b, paperPercent: 100 } : b)));
    showToast('Đã đặt lại bộ đếm giấy in lên 100%!');
  };

  const togglePackageActive = (id: string) => {
    setPackages((prev) => prev.map((p) => (p.id === id ? { ...p, active: !p.active } : p)));
  };

  const handleAddPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPkgName.trim();
    const priceNum = Math.max(10000, Number(newPkgPrice) || 70000);
    if (!trimmed) return;
    setPackages((prev) => [
      {
        id: `pkg-${Date.now()}`,
        name: trimmed,
        layout: newPkgLayout,
        prints: 2,
        includesQr: true,
        includesVideo: priceNum >= 85000,
        price: priceNum,
        badge: 'Mới',
        active: true,
      },
      ...prev,
    ]);
    setNewPkgName('');
    setAddingPkg(false);
    showToast(`Đã thêm gói "${trimmed}"!`);
  };

  const maxRev = Math.max(...WEEKLY_REVENUE.map((d) => d.revenue));
  const activeDayStat = WEEKLY_REVENUE.find((d) => d.day === hoveredDay) ?? WEEKLY_REVENUE[5];
  const currentTabInfo = ADMIN_TABS.find((t) => t.id === activeTab) ?? ADMIN_TABS[0];

  const adminSidebarContent = (
    <div className="studio-card flex h-full flex-col rounded-[28px] overflow-hidden">
      <div className="pointer-events-none absolute -top-10 -left-10 h-36 w-36 rounded-full bg-[#FFDCEB]/55 blur-2xl" />
      <div className="pointer-events-none absolute bottom-10 -right-10 h-36 w-36 rounded-full bg-[#FDE0EE]/55 blur-2xl" />

      {/* Admin Brand Header */}
      <div className="relative flex items-center justify-between px-4 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl lavender-gradient text-white shadow-md shadow-[#EC72A8]/30">
            <ShieldCheck className="h-5 w-5" strokeWidth={2.1} />
            <Sparkles className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 text-[#F48BB8] fill-[#F48BB8]" />
          </div>
          <div>
            <div className="font-display text-[15.5px] font-extrabold text-[#3D2232] leading-none">
              LumiBooth
            </div>
            <div className="text-[11px] font-bold text-[#EC72A8] mt-0.5">
              Admin Console
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-xl text-[#8F6A7E] hover:bg-[#F5F2FF]"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Admin Nav */}
      <nav className="relative flex-1 overflow-y-auto px-3 py-1 space-y-1">
        <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#9A92B0]">
          Quản trị hệ thống
        </div>
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-semibold transition-all cursor-pointer ${
                active
                  ? 'lavender-pill-active text-white'
                  : 'text-[#5A5173] hover:bg-[#FFF2F7] hover:text-[#3D2232]'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] ${active ? 'text-white' : 'text-[#8E84A8]'}`}
                strokeWidth={active ? 2.1 : 1.75}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Quick Switch & Logout */}
      <div className="relative p-3 space-y-2 border-t border-[#EC72A8]/10">
        <div className="rounded-2xl bg-gradient-to-br from-[#F8F4FF] to-[#FFF2F8] border border-[#EC72A8]/14 p-3 flex items-center gap-2.5">
          <img
            src="/mascot-girl-camera.png"
            alt="Admin"
            className="h-11 w-auto object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[12px] font-bold text-[#493787] leading-tight">
              3/3 Booth đang hoạt động
            </div>
            <div className="text-[10.5px] text-[#847BA0] mt-0.5">Hệ thống ổn định 99.9%</div>
          </div>
        </div>

        <button
          onClick={onGoStudio}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFF2F7] hover:bg-[#FFE3F0] py-2.5 text-[12.5px] font-bold text-[#5A41C6] transition-colors cursor-pointer"
        >
          <Camera className="h-4 w-4" />
          <span>Về màn hình Studio</span>
        </button>

        <button
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFF0F6] hover:bg-[#FCE0EE] py-2.5 text-[12.5px] font-bold text-[#C84E8A] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex text-[#3D2232]">
      {/* Subtle Pastel Clouds */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-28 overflow-hidden z-0 opacity-70">
        <div className="absolute -bottom-14 left-6 h-32 w-64 rounded-full bg-white/80 blur-md" />
        <div className="absolute -bottom-14 right-12 h-32 w-72 rounded-full bg-white/80 blur-md" />
      </div>

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 rounded-2xl bg-[#3D2232] text-white px-4 py-2.5 text-[12.5px] font-semibold shadow-xl">
          <Sparkles className="h-4 w-4 text-[#F48BB8]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Standalone Admin Sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 h-screen sticky top-0 p-3 pr-0 z-30">
        {adminSidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-2">
          <div
            className="fixed inset-0 bg-[#3D2232]/28 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[264px] max-w-[84vw] h-full">{adminSidebarContent}</div>
        </div>
      )}

      {/* Standalone Admin Main Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Dedicated Admin Topbar */}
        <header className="sticky top-0 z-20 px-3 lg:px-4 pt-3 pb-1">
          <div className="studio-card rounded-[22px] px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl text-[#7A5468] hover:bg-[#F5F2FF]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-[15.5px] sm:text-[16.5px] font-extrabold text-[#3D2232] truncate">
                    {currentTabInfo.label}
                  </h1>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#FFEAF3] px-2.5 py-0.5 text-[10.5px] font-bold text-[#CE4785]">
                    <ShieldCheck className="h-3 w-3" />
                    Admin Portal
                  </span>
                </div>
                <p className="hidden md:block text-[11.5px] text-[#916C80]">
                  Quản trị hệ thống Photobooth LumiBooth • Bảo mật bằng mật khẩu
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={onGoStudio}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF4F9] border border-[#EC72A8]/18 px-3.5 py-1.5 text-[12px] font-bold text-[#5A41C6] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#EC72A8]" />
                <span>Mở Studio</span>
              </button>

              <div className="hidden md:flex items-center gap-2 rounded-full bg-[#FFF8FB] border border-[#EC72A8]/14 pl-1 pr-3 py-1">
                <div className="h-7 w-7 rounded-full lavender-gradient flex items-center justify-center text-white text-[11px] font-bold">
                  MA
                </div>
                <span className="text-[12px] font-bold text-[#3D2232]">Super Admin</span>
              </div>

              <button
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F6] hover:bg-[#FCE0EE] border border-[#F48BB8]/35 px-3 py-1.5 text-[12px] font-bold text-[#C84E8A] cursor-pointer"
                title="Đăng xuất khỏi Admin"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 lg:px-4 pb-6 pt-3 max-w-[1620px] w-full mx-auto space-y-5">

      {/* TAB 1: TỔNG QUAN */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: 'Doanh thu hôm nay',
                value: '8.450.000đ',
                delta: '+18.4%',
                sub: 'So với trung bình tuần',
                icon: TrendingUp,
                iconBg: 'from-[#FFEAF3] to-[#FCE4F0] text-[#DB5492]',
              },
              {
                label: 'Tổng lượt chụp',
                value: '142 lượt',
                delta: '+24 lượt',
                sub: '96.5% hoàn tất thanh toán',
                icon: Camera,
                iconBg: 'from-[#FFF0F6] to-[#FFEAF3] text-[#D85A98]',
              },
              {
                label: 'Bản in Photostrip',
                value: '218 bản',
                delta: '76% giấy',
                sub: '3 máy in đang trực tuyến',
                icon: Printer,
                iconBg: 'from-[#FFF1F7] to-[#E9F5FF] text-[#C94280]',
              },
              {
                label: 'Album tải qua QR',
                value: '94.2%',
                delta: '134 album',
                sub: 'Đồng bộ Cloud tự động',
                icon: QrCode,
                iconBg: 'from-[#ECFDF5] to-[#FFEBF4] text-[#158058]',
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
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#158058]">
                      <ArrowUpRight className="h-3 w-3" />
                      {kpi.delta}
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

          {/* Chart + Top Frames */}
          <div className="grid grid-cols-1 xl:grid-cols-[1.45fr_1fr] gap-5">
            {/* 7-Day Revenue Bar Chart */}
            <div className="studio-card rounded-[26px] p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="font-display text-[15px] font-extrabold text-[#3D2232]">
                    Doanh thu 7 ngày gần nhất
                  </h3>
                  <p className="text-[12px] text-[#916C80]">
                    Di chuột vào từng cột để xem chi tiết doanh thu &amp; lượt chụp
                  </p>
                </div>
                <div className="rounded-2xl bg-gradient-to-r from-[#FFF2F7] to-[#FFF0F6] border border-[#EC72A8]/15 px-3.5 py-2 text-right">
                  <div className="text-[10.5px] font-bold text-[#8A7FA8]">
                    Ngày {activeDayStat.day} • {activeDayStat.sessions} lượt
                  </div>
                  <div className="font-display text-[15px] font-extrabold text-[#CE4785]">
                    {activeDayStat.revenue.toFixed(2)} triệu đ
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-3 items-end h-[210px] pt-4 px-2">
                {WEEKLY_REVENUE.map((d) => {
                  const pct = Math.round((d.revenue / maxRev) * 100);
                  const isActive = d.day === hoveredDay;
                  return (
                    <button
                      key={d.day}
                      onMouseEnter={() => setHoveredDay(d.day)}
                      onClick={() => setHoveredDay(d.day)}
                      className="group flex flex-col items-center justify-end h-full gap-2 cursor-pointer"
                    >
                      <span
                        className={`text-[10.5px] font-bold transition-opacity ${
                          isActive ? 'text-[#CE4785] opacity-100' : 'text-[#9A91B4] opacity-70'
                        }`}
                      >
                        {d.revenue}tr
                      </span>
                      <div className="w-full max-w-[44px] h-[148px] rounded-2xl bg-[#FFF2F7] p-1 flex items-end overflow-hidden">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-xl transition-all duration-300 ${
                            isActive
                              ? 'lavender-gradient shadow-md shadow-[#EC72A8]/35'
                              : 'bg-gradient-to-t from-[#C7B7FA] to-[#F7C3DC] group-hover:from-[#9F85F2]'
                          }`}
                        />
                      </div>
                      <span
                        className={`text-[12px] font-bold ${
                          isActive ? 'text-[#C94280]' : 'text-[#916C80]'
                        }`}
                      >
                        {d.day}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Top Popular Frames & Styles */}
            <div className="studio-card rounded-[26px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[15px] font-extrabold text-[#3D2232] flex items-center gap-1.5">
                  <span>Khung ảnh được chọn nhiều</span>
                  <Heart className="h-4 w-4 text-[#F08BB8] fill-[#FBD5E6]" />
                </h3>
                <span className="text-[11px] font-bold text-[#EC72A8]">Tuần này</span>
              </div>

              <div className="space-y-3.5">
                {[
                  { name: 'Lavender Starlight (4-cut)', pct: 42, count: '296 lượt', color: 'from-[#EC72A8] to-[#B79AF8]' },
                  { name: 'Blush Ribbon (4-cut)', pct: 28, count: '198 lượt', color: 'from-[#F08BB8] to-[#F8BBD7]' },
                  { name: 'Seoul Cloud (3-cut)', pct: 19, count: '134 lượt', color: 'from-[#9E87F0] to-[#F2A6CB]' },
                  { name: 'Noir Film 35mm (2-cut)', pct: 11, count: '78 lượt', color: 'from-[#4B3D70] to-[#EC72A8]' },
                ].map((item, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-bold text-[#2D2447]">{item.name}</span>
                      <span className="text-[11.5px] font-semibold text-[#916C80]">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F4F0FC] overflow-hidden">
                      <div
                        style={{ width: `${item.pct}%` }}
                        className={`h-full rounded-full bg-gradient-to-r ${item.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Booth Status Monitor */}
          <div className="studio-card rounded-[26px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-[15px] font-extrabold text-[#3D2232]">
                  Trạng thái các phòng chụp (Live Booths)
                </h3>
                <p className="text-[12px] text-[#916C80]">
                  Giám sát giấy in, máy ảnh và khóa bảo trì từ xa
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {booths.map((b) => {
                const statusBadge =
                  b.status === 'busy'
                    ? 'bg-[#FFF0F6] text-[#C84E8A]'
                    : b.status === 'printing'
                    ? 'bg-[#FFEAF3] text-[#CE4785]'
                    : b.status === 'maintenance'
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : 'bg-[#ECFDF5] text-[#158058]';
                const statusLabel =
                  b.status === 'busy'
                    ? 'Đang chụp'
                    : b.status === 'printing'
                    ? 'Đang in ảnh'
                    : b.status === 'maintenance'
                    ? 'Bảo trì'
                    : 'Sẵn sàng';

                return (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/14 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display text-[14px] font-extrabold text-[#3D2232]">
                          {b.name} • {b.room}
                        </div>
                        <div className="text-[11.5px] text-[#916C80]">
                          {b.camera} • {b.printer}
                        </div>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${statusBadge}`}>
                        {statusLabel}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11.5px] mb-1">
                        <span className="text-[#855F73] font-medium">Giấy in còn lại</span>
                        <span
                          className={`font-bold ${
                            b.paperPercent < 40 ? 'text-[#D44888]' : 'text-[#C94280]'
                          }`}
                        >
                          {b.paperPercent}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white overflow-hidden">
                        <div
                          style={{ width: `${b.paperPercent}%` }}
                          className={`h-full rounded-full ${
                            b.paperPercent < 40 ? 'bg-[#F06292]' : 'lavender-gradient'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[12px]">
                      <span className="font-semibold text-[#7A5468]">
                        {b.todaySessions} lượt • <strong className="text-[#3D2232]">{formatVnd(b.todayRevenue)}</strong>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => refillPaper(b.id)}
                          className="p-1.5 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/15 text-[#CE4785] cursor-pointer"
                          title="Đặt lại giấy in 100%"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => toggleBoothMaintenance(b.id)}
                          className="p-1.5 rounded-xl bg-white hover:bg-[#FFF0F6] border border-[#EC72A8]/15 text-[#C84E8A] cursor-pointer"
                          title={b.status === 'maintenance' ? 'Mở lại phòng' : 'Khóa bảo trì'}
                        >
                          {b.status === 'maintenance' ? (
                            <Unlock className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB: QUẢN TRỊ TÀI KHOẢN */}
      {activeTab === 'accounts' && <AdminAccountsTab onToast={showToast} />}

      {/* TAB: QUẢN TRỊ KHÁCH HÀNG */}
      {activeTab === 'customers' && <AdminCustomersTab onToast={showToast} />}

      {/* TAB: QUẢN LÝ AI (CRUD 4 MỤC) */}
      {activeTab === 'ai' && <AdminAiTab onToast={showToast} />}

      {/* TAB 2: GÓI CHỤP & GIÁ */}
      {activeTab === 'packages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[16px] font-extrabold text-[#3D2232]">
                Quản lý Gói chụp &amp; Bảng giá
              </h3>
              <p className="text-[12.5px] text-[#916C80]">
                Cấu hình giá bán, số bản in và quyền lợi tải QR / Video cho từng gói chụp
              </p>
            </div>
            <button
              onClick={() => setAddingPkg((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12.5px] font-bold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm gói mới</span>
            </button>
          </div>

          {addingPkg && (
            <form
              onSubmit={handleAddPackage}
              className="studio-card rounded-[24px] p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Tên gói chụp</label>
                <input
                  value={newPkgName}
                  onChange={(e) => setNewPkgName(e.target.value)}
                  placeholder="VD: Gói Couple Pastel..."
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/20 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Bố cục</label>
                <select
                  value={newPkgLayout}
                  onChange={(e) => setNewPkgLayout(e.target.value as PhotostripLayout)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/20 px-3 py-2 text-[12.5px] outline-none"
                >
                  <option value="2-cut">2-cut</option>
                  <option value="3-cut">3-cut</option>
                  <option value="4-cut">4-cut</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Giá bán (VNĐ)</label>
                <input
                  type="number"
                  step={5000}
                  value={newPkgPrice}
                  onChange={(e) => setNewPkgPrice(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/20 px-3 py-2 text-[12.5px] outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl lavender-gradient py-2.5 text-[12.5px] font-bold text-white cursor-pointer"
              >
                Lưu gói mới
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`studio-card studio-card-hover rounded-[24px] p-5 flex flex-col justify-between gap-4 ${
                  !pkg.active ? 'opacity-65' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[11px] font-bold text-[#CE4785]">
                      {pkg.layout}
                    </span>
                    {pkg.badge && (
                      <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C84E8A]">
                        {pkg.badge}
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-[15.5px] font-extrabold text-[#3D2232] mt-3">
                    {pkg.name}
                  </h4>
                  <div className="font-display text-2xl font-extrabold bg-gradient-to-r from-[#DB5492] to-[#E273AB] bg-clip-text text-transparent mt-1">
                    {formatVnd(pkg.price)}
                  </div>
                  <ul className="mt-3 space-y-1.5 text-[12px] text-[#665D80]">
                    <li className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      In sẵn {pkg.prints} dải ảnh Photostrip
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      Tặng file gốc qua mã QR tự động
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check
                        className={`h-3.5 w-3.5 ${
                          pkg.includesVideo ? 'text-[#10B981]' : 'text-[#D4CDE8]'
                        }`}
                      />
                      {pkg.includesVideo ? 'Kèm Video Timelapse hậu trường' : 'Không kèm Video'}
                    </li>
                  </ul>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EC72A8]/10">
                  <span className="text-[12px] font-semibold text-[#665D80]">
                    {pkg.active ? 'Đang mở bán' : 'Đang tạm ẩn'}
                  </span>
                  <button
                    onClick={() => togglePackageActive(pkg.id)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                      pkg.active ? 'lavender-gradient' : 'bg-[#D8D1EA]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        pkg.active ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: KHUNG ẢNH PNG */}
      {activeTab === 'frames' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="studio-card rounded-[24px] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                Quản lý Khung ảnh Photostrip ({templates.length} mẫu)
              </h3>
              <p className="text-[12px] text-[#916C80]">
                Thêm khung ảnh PNG mới, xem trước bản in hoặc xóa khung không sử dụng
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Tabs */}
              <div className="flex items-center gap-1 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/14">
                {(['all', '2-cut', '3-cut', '4-cut', 'custom'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFrameFilter(tab)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                      frameFilter === tab
                        ? 'lavender-pill-active text-white'
                        : 'text-[#8A6478] hover:text-[#3D2232]'
                    }`}
                  >
                    {tab === 'all' ? 'Tất cả' : tab === 'custom' ? 'Tùy chỉnh' : tab}
                  </button>
                ))}
              </div>

              <button
                onClick={() => {
                  onResetDefaultFrames();
                  showToast('Đã khôi phục bộ khung ảnh mặc định!');
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF4F9] border border-[#EC72A8]/18 px-3.5 py-1.5 text-[12px] font-semibold text-[#C94280] cursor-pointer"
                title="Khôi phục bộ khung mặc định"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Khôi phục</span>
              </button>

              <button
                onClick={() => {
                  setEditingFrame(null);
                  setAddingFrame((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-1.5 text-[12px] font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{addingFrame && !editingFrame ? 'Đóng trình sửa' : 'Thêm khung ảnh'}</span>
              </button>
            </div>
          </div>

          {/* Professional Photoshop Template Editor (Create New OR Edit Existing Frame) */}
          {(addingFrame || editingFrame) && (
            <TemplateEditor
              key={editingFrame ? editingFrame.id : 'new-frame'}
              editingTemplate={editingFrame}
              samplePhotos={samplePhotos}
              activeStyle={activeStyle}
              onSaveTemplate={(tpl) => {
                if (editingFrame) {
                  onUpdateFrame(tpl);
                  setEditingFrame(null);
                  showToast(`Đã cập nhật khung ảnh "${tpl.name}" thành công!`);
                } else {
                  onUploadCustomFrame(tpl);
                  setAddingFrame(false);
                  showToast(
                    `Đã lưu Template "${tpl.name}" (${tpl.cuts} vùng ảnh • ${tpl.aspectRatioLabel || ''}) vào Studio!`
                  );
                }
                setFrameFilter(tpl.layout);
              }}
              onCancel={() => {
                setAddingFrame(false);
                setEditingFrame(null);
              }}
            />
          )}

          {/* Frame Grid with Delete Button on Every Frame */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {templates
              .filter((t) => frameFilter === 'all' || t.layout === frameFilter)
              .map((tpl) => (
                <div
                  key={tpl.id}
                  className="studio-card studio-card-hover rounded-[22px] p-3.5 flex items-center gap-3.5"
                >
                  <div
                    className="h-24 w-16 shrink-0 rounded-xl overflow-hidden border flex items-center justify-center"
                    style={{ backgroundColor: tpl.bgColor, borderColor: tpl.borderColor }}
                  >
                    {tpl.frameImageUrl ? (
                      <img
                        src={tpl.frameImageUrl}
                        alt={tpl.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Layers className="h-5 w-5" style={{ color: tpl.accentColor }} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded-full bg-[#FFF0F6] px-2 py-0.5 text-[10px] font-bold text-[#CE4785]">
                        {tpl.layout}
                      </span>
                      {tpl.aspectRatioLabel && (
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#158058]">
                          {tpl.aspectRatioLabel}
                        </span>
                      )}
                      <span className="rounded-full bg-[#FFF0F6] px-2 py-0.5 text-[10px] font-bold text-[#C84E8A]">
                        {tpl.badge}
                      </span>
                    </div>
                    <div className="font-display text-[13.5px] font-bold text-[#3D2232] truncate mt-1">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-[#9E798D] truncate">{tpl.subtitle}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      <button
                        onClick={() => onPreviewFrame(tpl)}
                        className="rounded-lg bg-[#FFF2F7] hover:bg-[#FFE3F0] px-2.5 py-1 text-[11px] font-semibold text-[#C94280] cursor-pointer"
                      >
                        Xem thử
                      </button>
                      <button
                        onClick={() => {
                          setAddingFrame(false);
                          setEditingFrame(tpl);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-semibold text-[#158058] cursor-pointer"
                        title="Chỉnh sửa khung ảnh này"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Sửa</span>
                      </button>
                      <button
                        onClick={() => {
                          if (templates.length <= 1) {
                            showToast('Cần giữ lại ít nhất 1 khung ảnh trong hệ thống!');
                            return;
                          }
                          onDeleteFrame(tpl.id);
                          showToast(`Đã xóa khung ảnh "${tpl.name}"`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] px-2.5 py-1 text-[11px] font-semibold text-[#D4447D] cursor-pointer"
                        title="Xóa khung ảnh này"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 4: ĐƠN HÀNG & PHIÊN */}
      {activeTab === 'orders' && (
        <div className="studio-card rounded-[26px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#938BA8]" />
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Tìm mã đơn, phòng chụp, khung ảnh..."
                className="w-full rounded-full bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-4 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/12">
              {(['all', 'VietQR', 'MoMo', 'Tiền mặt'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setPaymentFilter(m)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                    paymentFilter === m
                      ? 'lavender-pill-active text-white'
                      : 'text-[#8A6478] hover:text-[#3D2232]'
                  }`}
                >
                  {m === 'all' ? 'Tất cả' : m}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EC72A8]/12 text-[11px] font-bold uppercase tracking-wider text-[#8E84A8]">
                  <th className="py-3 px-3">Mã đơn</th>
                  <th className="py-3 px-3">Giờ</th>
                  <th className="py-3 px-3">Phòng chụp</th>
                  <th className="py-3 px-3">Gói &amp; Khung ảnh</th>
                  <th className="py-3 px-3">Thanh toán</th>
                  <th className="py-3 px-3">Số tiền</th>
                  <th className="py-3 px-3">Trạng thái</th>
                  <th className="py-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EC72A8]/8 text-[12.5px]">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FFF7FB]/80 transition-colors">
                    <td className="py-3 px-3 font-bold text-[#5A41C6]">{ord.id}</td>
                    <td className="py-3 px-3 text-[#916C80]">{ord.time}</td>
                    <td className="py-3 px-3 font-semibold text-[#3D2232]">{ord.booth}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#3D2232]">{ord.packageName}</div>
                      <div className="text-[11px] text-[#9E798D]">{ord.frameName}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="rounded-full bg-[#FFF2F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#CE4785]">
                        {ord.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-extrabold text-[#3D2232]">
                      {formatVnd(ord.amount)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          ord.status === 'paid'
                            ? 'bg-[#ECFDF5] text-[#158058]'
                            : 'bg-[#FFEAF3] text-[#CE4785]'
                        }`}
                      >
                        {ord.status === 'paid' ? 'Hoàn tất' : 'Đang in'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={onOpenQrModal}
                          className="p-1.5 rounded-lg bg-[#FFF0F6] hover:bg-[#FCE0EE] text-[#C84E8A] cursor-pointer"
                          title="Mở mã QR Album"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => showToast(`Đã gửi lệnh in lại đơn ${ord.id}`)}
                          className="p-1.5 rounded-lg bg-[#FFF2F7] hover:bg-[#FFE3F0] text-[#C94280] cursor-pointer"
                          title="In lại Photostrip"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: MÁY MÓC & NHÂN SỰ */}
      {activeTab === 'hardware' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Staff Management */}
          <div className="studio-card rounded-[26px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[15px] font-extrabold text-[#3D2232]">
                Nhân sự vận hành Studio
              </h3>
              <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[11px] font-bold text-[#CE4785]">
                {staff.filter((s) => s.active).length}/{staff.length} đang trực
              </span>
            </div>

            <div className="space-y-2.5">
              {staff.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/12 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full lavender-gradient flex items-center justify-center text-white text-[12px] font-bold">
                      {m.initials}
                    </div>
                    <div>
                      <div className="text-[13.5px] font-bold text-[#3D2232]">{m.name}</div>
                      <div className="text-[11.5px] text-[#916C80]">
                        {m.role} • {m.shift}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      setStaff((prev) =>
                        prev.map((s) => (s.id === m.id ? { ...s, active: !s.active } : s))
                      )
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                      m.active
                        ? 'bg-[#ECFDF5] text-[#158058]'
                        : 'bg-[#F3F1F8] text-[#9E798D]'
                    }`}
                  >
                    {m.active ? 'Đang trực' : 'Nghỉ ca'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Printer & Hardware Diagnostics */}
          <div className="studio-card rounded-[26px] p-5 space-y-4">
            <h3 className="font-display text-[15px] font-extrabold text-[#3D2232]">
              Kiểm tra Máy in &amp; Kết nối
            </h3>
            <div className="space-y-3">
              {booths.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/12 p-3.5"
                >
                  <div>
                    <div className="text-[13px] font-bold text-[#3D2232]">
                      {b.printer} ({b.name})
                    </div>
                    <div className="text-[11.5px] text-[#916C80]">
                      Giấy in: <strong>{b.paperPercent}%</strong> • {b.camera}
                    </div>
                  </div>
                  <button
                    onClick={() => showToast(`Đã gửi lệnh in test tới ${b.printer} (${b.name})`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#FFEAF3] border border-[#EC72A8]/18 px-3 py-1.5 text-[11.5px] font-semibold text-[#C94280] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>In thử</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  );
};
