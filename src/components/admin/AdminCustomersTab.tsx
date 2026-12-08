import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Crown,
  Heart,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatVnd,
  getNameInitials,
  loadBookings,
  loadCustomers,
  loadManagedAccounts,
  saveBookings,
  saveCustomers,
  type BookingRecord,
  type BookingStatus,
  type CustomerRecord,
  type CustomerTier,
} from '../../data/adminData';
import {
  deleteBookingCloud,
  deleteCustomerCloud,
  fetchAllBookings,
  fetchAllCustomers,
  updateBookingStatusCloud,
  upsertCustomerCloud,
} from '../../services/backend';

interface AdminCustomersTabProps {
  onToast: (msg: string) => void;
}

const TIER_STYLES: Record<CustomerTier, string> = {
  VIP: 'bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/30',
  'Thân thiết': 'bg-[#F3EFFE] text-[#6B46C1] border border-[#8B5CF6]/20',
  Mới: 'bg-[#FFF0F6] text-[#CE4785] border border-[#EC72A8]/20',
};

const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

const BOOKING_STATUS_STYLE: Record<BookingStatus, string> = {
  pending: 'bg-[#FEF3C7] text-[#B45309]',
  confirmed: 'bg-[#EFF6FF] text-[#2563EB]',
  completed: 'bg-[#ECFDF5] text-[#158058]',
  cancelled: 'bg-[#FFF1F2] text-[#E11D48]',
};

function mergeCustomersWithLiveSources(existing: CustomerRecord[]): {
  merged: CustomerRecord[];
  addedCount: number;
} {
  const result = [...existing];
  let addedCount = 0;

  const hasEmail = (email?: string) =>
    Boolean(
      email &&
        result.some((c) => c.email && c.email.toLowerCase() === email.trim().toLowerCase())
    );
  const hasPhone = (phone?: string) =>
    Boolean(
      phone &&
        result.some(
          (c) => c.phone && c.phone.replace(/\s+/g, '') === phone.trim().replace(/\s+/g, '')
        )
    );

  // Pull from Studio/Google accounts
  const accounts = loadManagedAccounts().filter((a) => (a.role || 'customer') === 'customer');
  for (const acc of accounts) {
    if (hasEmail(acc.email)) continue;
    result.unshift({
      id: `cus-acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fullName: acc.name,
      phone: acc.phone || '',
      email: acc.email,
      tier: 'Mới',
      totalVisits: 1,
      totalSpent: 0,
      lastVisit: acc.lastLoginAt || acc.createdAt,
      source: acc.provider === 'google' ? 'Google' : 'Studio',
      note: acc.studioName ? `Nhãn: ${acc.studioName}` : undefined,
      createdAt: acc.createdAt || new Date().toISOString(),
    });
    addedCount += 1;
  }

  // Pull from Homepage Bookings
  const bookings = loadBookings();
  for (const bk of bookings) {
    if (hasPhone(bk.contact)) continue;
    result.unshift({
      id: `cus-bk-${bk.id}`,
      fullName: bk.fullName,
      phone: bk.contact,
      tier: 'Mới',
      totalVisits: 0,
      totalSpent: 0,
      source: 'Đặt lịch',
      note: `${bk.eventType} (${bk.eventDate})${bk.note ? ` • ${bk.note}` : ''}`,
      createdAt: bk.createdAt || new Date().toISOString(),
    });
    addedCount += 1;
  }

  return { merged: result, addedCount };
}

export const AdminCustomersTab: React.FC<AdminCustomersTabProps> = ({ onToast }) => {
  const [subTab, setSubTab] = useState<'customers' | 'bookings'>('customers');
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    const initial = loadCustomers();
    const { merged, addedCount } = mergeCustomersWithLiveSources(initial);
    if (addedCount > 0) saveCustomers(merged);
    return merged;
  });
  const [bookings, setBookings] = useState<BookingRecord[]>(() => loadBookings());

  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | CustomerTier>('all');

  // Add customer form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTier, setNewTier] = useState<CustomerTier>('Mới');
  const [newVisits, setNewVisits] = useState('1');
  const [newSpent, setNewSpent] = useState('0');
  const [newNote, setNewNote] = useState('');

  // Edit customer modal
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTier, setEditTier] = useState<CustomerTier>('Mới');
  const [editVisits, setEditVisits] = useState('0');
  const [editSpent, setEditSpent] = useState('0');
  const [editNote, setEditNote] = useState('');

  const persistCustomers = (next: CustomerRecord[]) => {
    setCustomers(next);
    saveCustomers(next);
  };

  const persistBookings = (next: BookingRecord[]) => {
    setBookings(next);
    saveBookings(next);
  };

  useEffect(() => {
    Promise.all([fetchAllCustomers(), fetchAllBookings()])
      .then(([remoteCustomers, remoteBookings]) => {
        const { merged } = mergeCustomersWithLiveSources(remoteCustomers);
        setCustomers(merged);
        setBookings(remoteBookings);
      })
      .catch(() => {});
  }, []);

  const handleSyncSources = async () => {
    const [remoteCustomers, freshBookings] = await Promise.all([
      fetchAllCustomers(),
      fetchAllBookings(),
    ]);
    const { merged, addedCount } = mergeCustomersWithLiveSources(remoteCustomers);
    persistCustomers(merged);
    setBookings(freshBookings);
    if (addedCount > 0) {
      onToast(`Đã đồng bộ thêm ${addedCount} khách hàng mới từ Supabase & Lịch hẹn!`);
    } else {
      onToast('Danh sách khách hàng & lịch hẹn đã đồng bộ mới nhất từ Supabase!');
    }
  };

  const stats = useMemo(() => {
    const total = customers.length;
    const vip = customers.filter((c) => c.tier === 'VIP').length;
    const pendingBookings = bookings.filter((b) => (b.status || 'pending') === 'pending').length;
    const totalSpent = customers.reduce((sum, c) => sum + (Number(c.totalSpent) || 0), 0);
    return { total, vip, pendingBookings, totalSpent };
  }, [customers, bookings]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchTier = tierFilter === 'all' || c.tier === tierFilter;
      const matchQuery =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.note || '').toLowerCase().includes(q);
      return matchTier && matchQuery;
    });
  }, [customers, search, tierFilter]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onToast('Vui lòng nhập họ và tên khách hàng!');
      return;
    }
    const visitsNum = Math.max(0, Number(newVisits) || 0);
    const spentNum = Math.max(0, Number(newSpent) || 0);
    const created: CustomerRecord = {
      id: `cus-${Date.now()}`,
      fullName: newName.trim(),
      phone: newPhone.trim() || 'Chưa cập nhật',
      email: newEmail.trim() || undefined,
      tier: newTier,
      totalVisits: visitsNum,
      totalSpent: spentNum,
      lastVisit: visitsNum > 0 ? new Date().toISOString() : undefined,
      source: 'Thêm thủ công',
      note: newNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    persistCustomers([created, ...customers]);
    void upsertCustomerCloud(created);
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setNewTier('Mới');
    setNewVisits('1');
    setNewSpent('0');
    setNewNote('');
    setShowAddForm(false);
    onToast(`Đã thêm khách hàng "${created.fullName}"!`);
  };

  const openEditModal = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setEditName(c.fullName);
    setEditPhone(c.phone);
    setEditEmail(c.email || '');
    setEditTier(c.tier);
    setEditVisits(String(c.totalVisits));
    setEditSpent(String(c.totalSpent));
    setEditNote(c.note || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editName.trim()) return;
    const next = customers.map((c) =>
      c.id === editingCustomer.id
        ? {
            ...c,
            fullName: editName.trim(),
            phone: editPhone.trim() || 'Chưa cập nhật',
            email: editEmail.trim() || undefined,
            tier: editTier,
            totalVisits: Math.max(0, Number(editVisits) || 0),
            totalSpent: Math.max(0, Number(editSpent) || 0),
            note: editNote.trim() || undefined,
          }
        : c
    );
    persistCustomers(next);
    const updated = next.find((c) => c.id === editingCustomer.id);
    if (updated) void upsertCustomerCloud(updated);
    setEditingCustomer(null);
    onToast(`Đã cập nhật hồ sơ khách hàng "${editName.trim()}"!`);
  };

  const handleQuickAddVisit = (c: CustomerRecord) => {
    const nextVisits = c.totalVisits + 1;
    const autoTier: CustomerTier =
      nextVisits >= 5 ? 'VIP' : nextVisits >= 2 ? 'Thân thiết' : c.tier;
    const next = customers.map((item) =>
      item.id === c.id
        ? {
            ...item,
            totalVisits: nextVisits,
            tier: autoTier,
            lastVisit: new Date().toISOString(),
          }
        : item
    );
    persistCustomers(next);
    const updated = next.find((item) => item.id === c.id);
    if (updated) void upsertCustomerCloud(updated);
    onToast(`Đã ghi nhận lượt chụp thứ ${nextVisits} cho "${c.fullName}"!`);
  };

  const handleDeleteCustomer = (c: CustomerRecord) => {
    persistCustomers(customers.filter((item) => item.id !== c.id));
    void deleteCustomerCloud(c.id);
    onToast(`Đã xóa khách hàng "${c.fullName}".`);
  };

  const handleUpdateBookingStatus = (bk: BookingRecord, status: BookingStatus) => {
    const next = bookings.map((b) => (b.id === bk.id ? { ...b, status } : b));
    persistBookings(next);
    void updateBookingStatusCloud(bk.id, status);
    onToast(`Lịch hẹn của "${bk.fullName}" → ${BOOKING_STATUS_LABEL[status]}`);
  };

  const handleDeleteBooking = (bk: BookingRecord) => {
    persistBookings(bookings.filter((b) => b.id !== bk.id));
    void deleteBookingCloud(bk.id);
    onToast(`Đã xóa lịch hẹn ${bk.id}.`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Tổng khách hàng',
            value: `${stats.total}`,
            sub: 'Hồ sơ lưu trữ & đồng bộ',
            icon: Users,
            iconBg: 'from-[#FFEAF3] to-[#FCE4F0] text-[#DB5492]',
          },
          {
            label: 'Khách hàng VIP',
            value: `${stats.vip}`,
            sub: 'Tự động nâng hạng từ 5 lượt',
            icon: Crown,
            iconBg: 'from-[#FEF3C7] to-[#FDE68A] text-[#B45309]',
          },
          {
            label: 'Lịch hẹn chờ duyệt',
            value: `${stats.pendingBookings}`,
            sub: `Tổng ${bookings.length} lịch hẹn từ web`,
            icon: Calendar,
            iconBg: 'from-[#EFF6FF] to-[#DBEAFE] text-[#2563EB]',
          },
          {
            label: 'Tổng chi tiêu khách',
            value: formatVnd(stats.totalSpent),
            sub: 'Cộng dồn từ hồ sơ khách hàng',
            icon: Wallet,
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
                <Heart className="h-4 w-4 text-[#F08BB8] fill-[#FBD5E6]" />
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

      {/* Main Card */}
      <div className="studio-card rounded-[26px] p-5 space-y-4">
        {/* Header + Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/14">
            <button
              onClick={() => setSubTab('customers')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                subTab === 'customers'
                  ? 'lavender-pill-active text-white'
                  : 'text-[#8A6478] hover:text-[#3D2232]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Danh sách khách hàng ({customers.length})</span>
            </button>
            <button
              onClick={() => setSubTab('bookings')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                subTab === 'bookings'
                  ? 'lavender-pill-active text-white'
                  : 'text-[#8A6478] hover:text-[#3D2232]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Lịch hẹn đặt chụp ({bookings.length})</span>
              {stats.pendingBookings > 0 && (
                <span className="rounded-full bg-[#FEF3C7] text-[#B45309] px-1.5 py-0.2 text-[10px] font-extrabold">
                  {stats.pendingBookings}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSyncSources}
              className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF4F9] border border-[#EC72A8]/20 px-3.5 py-2 text-[12px] font-bold text-[#C94280] cursor-pointer"
              title="Kéo thêm khách mới từ Tài khoản Studio & Lịch hẹn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Đồng bộ tự động</span>
            </button>
            {subTab === 'customers' && (
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>{showAddForm ? 'Đóng form' : 'Thêm khách hàng'}</span>
              </button>
            )}
          </div>
        </div>

        {/* SUB-TAB 1: CUSTOMERS */}
        {subTab === 'customers' && (
          <div className="space-y-4">
            {showAddForm && (
              <form
                onSubmit={handleAddCustomer}
                className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/20 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-extrabold text-[#3D2232]">
                    Thêm hồ sơ khách hàng mới
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="p-1 rounded-lg text-[#916C80] hover:bg-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Họ và tên *
                    </label>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="VD: Trần Thảo Vy"
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Số điện thoại / Zalo
                    </label>
                    <input
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="09xx xxx xxx"
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="khachhang@gmail.com"
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Hạng thành viên
                    </label>
                    <select
                      value={newTier}
                      onChange={(e) => setNewTier(e.target.value as CustomerTier)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    >
                      <option value="Mới">Mới</option>
                      <option value="Thân thiết">Thân thiết</option>
                      <option value="VIP">VIP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Số lượt chụp
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={newVisits}
                      onChange={(e) => setNewVisits(e.target.value)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                      Tổng chi tiêu (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={newSpent}
                      onChange={(e) => setNewSpent(e.target.value)}
                      className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                    Ghi chú sở thích / khung yêu thích
                  </label>
                  <input
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="VD: Thích khung hồng 4-cut, hay chụp nhóm bạn cuối tuần..."
                    className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="rounded-xl bg-white border border-[#EC72A8]/18 px-4 py-2 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl lavender-gradient px-5 py-2 text-[12px] font-bold text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Lưu khách hàng</span>
                  </button>
                </div>
              </form>
            )}

            {/* Search & Tier Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#938BA8]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên khách, SĐT/Zalo, email, ghi chú..."
                  className="w-full rounded-full bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-4 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>

              <div className="flex items-center gap-1 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/12">
                {(['all', 'VIP', 'Thân thiết', 'Mới'] as const).map((tier) => (
                  <button
                    key={tier}
                    onClick={() => setTierFilter(tier)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                      tierFilter === tier
                        ? 'lavender-pill-active text-white'
                        : 'text-[#8A6478] hover:text-[#3D2232]'
                    }`}
                  >
                    {tier === 'all' ? 'Tất cả' : tier}
                  </button>
                ))}
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF8FB] border border-dashed border-[#EC72A8]/25 p-10 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F6] text-[#EC72A8]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="font-display text-[14.5px] font-bold text-[#3D2232]">
                  {customers.length === 0
                    ? 'Chưa có hồ sơ khách hàng nào'
                    : 'Không tìm thấy khách hàng phù hợp'}
                </div>
                <p className="text-[12px] text-[#916C80] max-w-md mx-auto">
                  Khách hàng đăng ký Studio hoặc đặt lịch trên Trang chủ sẽ tự động được đồng bộ về đây. Bạn cũng có thể bấm &quot;Thêm khách hàng&quot; để tạo hồ sơ mới.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EC72A8]/12 text-[11px] font-bold uppercase tracking-wider text-[#8E84A8]">
                      <th className="py-3 px-3">Khách hàng</th>
                      <th className="py-3 px-3">Liên hệ</th>
                      <th className="py-3 px-3">Hạng</th>
                      <th className="py-3 px-3">Nguồn</th>
                      <th className="py-3 px-3">Lượt chụp &amp; Chi tiêu</th>
                      <th className="py-3 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EC72A8]/8 text-[12.5px]">
                    {filteredCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FFF7FB]/80 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-full lavender-gradient flex items-center justify-center text-white text-[11.5px] font-bold shrink-0">
                              {getNameInitials(c.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[#3D2232] truncate">{c.fullName}</div>
                              {c.note && (
                                <div className="text-[11px] text-[#9E798D] truncate max-w-[240px]">
                                  {c.note}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-[12px] font-semibold text-[#3D2232] inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-[#EC72A8]" />
                            <span>{c.phone || 'Chưa có SĐT'}</span>
                          </div>
                          {c.email && (
                            <div className="text-[11px] text-[#8E6A7D] flex items-center gap-1 mt-0.5">
                              <Mail className="h-3 w-3 text-[#9E798D]" />
                              <span className="truncate max-w-[180px]">{c.email}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${TIER_STYLES[c.tier]}`}
                          >
                            {c.tier === 'VIP' && <Crown className="h-3 w-3" />}
                            {c.tier}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="rounded-full bg-[#FFF2F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#855F73]">
                            {c.source}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#3D2232]">{c.totalVisits} lượt chụp</div>
                          <div className="text-[11.5px] font-semibold text-[#CE4785]">
                            {formatVnd(c.totalSpent)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleQuickAddVisit(c)}
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[#FFF2F7] hover:bg-[#FFE3F0] px-2 py-1 text-[11px] font-bold text-[#CE4785] cursor-pointer"
                              title="Cộng thêm 1 lượt chụp"
                            >
                              <Plus className="h-3 w-3" />
                              <span>1 lượt</span>
                            </button>
                            <button
                              onClick={() => openEditModal(c)}
                              className="p-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#158058] cursor-pointer"
                              title="Chỉnh sửa hồ sơ"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCustomer(c)}
                              className="p-1.5 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] text-[#D4447D] cursor-pointer"
                              title="Xóa khách hàng"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: BOOKINGS FROM HOMEPAGE */}
        {subTab === 'bookings' && (
          <div className="space-y-3">
            {bookings.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF8FB] border border-dashed border-[#EC72A8]/25 p-10 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F6] text-[#EC72A8]">
                  <Calendar className="h-6 w-6" />
                </div>
                <div className="font-display text-[14.5px] font-bold text-[#3D2232]">
                  Chưa có lịch hẹn đặt chụp nào
                </div>
                <p className="text-[12px] text-[#916C80] max-w-md mx-auto">
                  Khi khách hàng bấm &quot;Đặt lịch ngay&quot; ở Trang chủ và gửi thông tin, lịch hẹn sẽ hiển thị trực tiếp tại đây để bạn xác nhận.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {bookings.map((bk) => {
                  const status: BookingStatus = bk.status || 'pending';
                  return (
                    <div
                      key={bk.id}
                      className="rounded-2xl bg-[#FFF8FB] border border-[#EC72A8]/15 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-[14.5px] font-extrabold text-[#3D2232]">
                            {bk.fullName}
                          </div>
                          <div className="text-[12px] font-semibold text-[#CE4785] mt-0.5">
                            {bk.contact} • {bk.eventType}
                          </div>
                          <div className="text-[11.5px] text-[#8E6A7D] mt-0.5">
                            Ngày dự kiến: <strong>{bk.eventDate}</strong>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${BOOKING_STATUS_STYLE[status]}`}
                        >
                          {BOOKING_STATUS_LABEL[status]}
                        </span>
                      </div>

                      {bk.note && (
                        <div className="rounded-xl bg-white border border-[#EC72A8]/10 px-3 py-2 text-[11.5px] text-[#665D80]">
                          {bk.note}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EC72A8]/10">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {status !== 'confirmed' && status !== 'completed' && (
                            <button
                              onClick={() => handleUpdateBookingStatus(bk, 'confirmed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-bold text-[#2563EB] cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              <span>Xác nhận</span>
                            </button>
                          )}
                          {status !== 'completed' && (
                            <button
                              onClick={() => handleUpdateBookingStatus(bk, 'completed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold text-[#158058] cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Hoàn thành</span>
                            </button>
                          )}
                          {status !== 'cancelled' && (
                            <button
                              onClick={() => handleUpdateBookingStatus(bk, 'cancelled')}
                              className="rounded-lg bg-[#FFF1F2] hover:bg-[#FFE4E6] px-2.5 py-1 text-[11px] font-bold text-[#E11D48] cursor-pointer"
                            >
                              Hủy
                            </button>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteBooking(bk)}
                          className="p-1.5 rounded-lg bg-white hover:bg-[#FFE0EC] text-[#D4447D] cursor-pointer"
                          title="Xóa lịch hẹn"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[26px] bg-white border border-[#EC72A8]/20 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                Cập nhật hồ sơ khách hàng
              </h4>
              <button
                onClick={() => setEditingCustomer(null)}
                className="p-1.5 rounded-xl text-[#8F6A7E] hover:bg-[#FFF0F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Họ và tên</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">SĐT / Zalo</label>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">Hạng</label>
                  <select
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as CustomerTier)}
                    className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                  >
                    <option value="Mới">Mới</option>
                    <option value="Thân thiết">Thân thiết</option>
                    <option value="VIP">VIP</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">Số lượt chụp</label>
                  <input
                    type="number"
                    min={0}
                    value={editVisits}
                    onChange={(e) => setEditVisits(e.target.value)}
                    className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#855F73] mb-1">Tổng chi tiêu (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={editSpent}
                    onChange={(e) => setEditSpent(e.target.value)}
                    className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Ghi chú</label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-xl bg-[#FFF0F6] px-4 py-2 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-xl lavender-gradient px-5 py-2 text-[12px] font-bold text-white cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
