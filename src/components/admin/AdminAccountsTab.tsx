import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  getNameInitials,
  loadManagedAccounts,
  saveManagedAccounts,
  type AccountRole,
  type AccountStatus,
  type ManagedAccount,
} from '../../data/adminData';
import { adminManageAccountCloud, fetchAllAccounts } from '../../services/backend';

interface AdminAccountsTabProps {
  onToast: (msg: string) => void;
}

const ROLE_LABELS: Record<AccountRole, string> = {
  customer: 'Khách hàng',
  staff: 'Nhân viên',
  admin: 'Quản trị viên',
};

const ROLE_BADGES: Record<AccountRole, string> = {
  customer: 'bg-[#FFF0F6] text-[#CE4785]',
  staff: 'bg-[#F3EFFE] text-[#6B46C1]',
  admin: 'bg-[#FEF3C7] text-[#B45309]',
};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const AdminAccountsTab: React.FC<AdminAccountsTabProps> = ({ onToast }) => {
  const [accounts, setAccounts] = useState<ManagedAccount[]>(() => loadManagedAccounts());
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'email' | 'google' | 'admin' | 'locked'>('all');

  // Create form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newStudioName, setNewStudioName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AccountRole>('customer');
  const [newProvider, setNewProvider] = useState<'email' | 'google'>('email');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit modal state
  const [editingAccount, setEditingAccount] = useState<ManagedAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStudioName, setEditStudioName] = useState('');
  const [editRole, setEditRole] = useState<AccountRole>('customer');

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<ManagedAccount | null>(null);
  const [resetPass, setResetPass] = useState('');

  const persist = (next: ManagedAccount[]) => {
    setAccounts(next);
    saveManagedAccounts(next);
  };

  useEffect(() => {
    fetchAllAccounts().then(setAccounts).catch(() => {});
  }, []);

  const handleRefresh = async () => {
    const fresh = await fetchAllAccounts();
    setAccounts(fresh);
    onToast('Đã đồng bộ danh sách tài khoản từ Supabase Cloud!');
  };

  const stats = useMemo(() => {
    const total = accounts.length;
    const active = accounts.filter((a) => a.status !== 'locked').length;
    const google = accounts.filter((a) => a.provider === 'google').length;
    const locked = accounts.filter((a) => a.status === 'locked').length;
    const admins = accounts.filter((a) => a.role === 'admin').length;
    return { total, active, google, locked, admins };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      const matchFilter =
        filter === 'all' ||
        (filter === 'email' && (a.provider || 'email') === 'email') ||
        (filter === 'google' && a.provider === 'google') ||
        (filter === 'admin' && a.role === 'admin') ||
        (filter === 'locked' && a.status === 'locked');
      const matchSearch =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.phone || '').toLowerCase().includes(q) ||
        (a.studioName || '').toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });
  }, [accounts, search, filter]);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const emailNorm = newEmail.trim().toLowerCase();
    if (!newName.trim()) {
      setFormError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!emailNorm || !emailNorm.includes('@')) {
      setFormError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (accounts.some((a) => a.email.toLowerCase() === emailNorm)) {
      setFormError('Email này đã tồn tại trong hệ thống.');
      return;
    }
    if (newProvider === 'email' && newPassword.length < 6) {
      setFormError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }

    const nowIso = new Date().toISOString();
    const created: ManagedAccount = {
      id: `acc-${Date.now()}`,
      name: newName.trim(),
      email: emailNorm,
      phone: newPhone.trim() || undefined,
      studioName:
        newStudioName.trim() ||
        (newRole === 'admin'
          ? 'Quản trị LumiBooth'
          : newRole === 'staff'
          ? 'Nhân viên Studio'
          : newProvider === 'google'
          ? 'Tài khoản Google'
          : 'Thành viên LumiBooth'),
      initials: getNameInitials(newName.trim()),
      provider: newProvider,
      password: newPassword || undefined,
      role: newRole,
      status: 'active',
      createdAt: nowIso,
    };

    persist([created, ...accounts]);
    void adminManageAccountCloud({
      type: 'create',
      email: created.email,
      name: created.name,
      phone: created.phone,
      studioName: created.studioName,
      role: created.role,
      password: created.password,
    });
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewStudioName('');
    setNewPassword('');
    setNewRole('customer');
    setNewProvider('email');
    setShowAddForm(false);
    onToast(`Đã tạo tài khoản "${created.name}" (${ROLE_LABELS[newRole]})!`);
  };

  const openEditModal = (acc: ManagedAccount) => {
    setEditingAccount(acc);
    setEditName(acc.name);
    setEditPhone(acc.phone || '');
    setEditStudioName(acc.studioName || '');
    setEditRole(acc.role || 'customer');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !editName.trim()) return;
    const next = accounts.map((a) =>
      a.email.toLowerCase() === editingAccount.email.toLowerCase()
        ? {
            ...a,
            name: editName.trim(),
            initials: getNameInitials(editName.trim()),
            phone: editPhone.trim() || undefined,
            studioName: editStudioName.trim() || a.studioName,
            role: editRole,
          }
        : a
    );
    persist(next);
    void adminManageAccountCloud({
      type: 'update',
      id: editingAccount.id,
      email: editingAccount.email,
      name: editName.trim(),
      phone: editPhone.trim(),
      studioName: editStudioName.trim(),
      role: editRole,
    });
    setEditingAccount(null);
    onToast(`Đã cập nhật tài khoản "${editName.trim()}"!`);
  };

  const handleToggleLock = (acc: ManagedAccount) => {
    const nextStatus: AccountStatus = acc.status === 'locked' ? 'active' : 'locked';
    const next = accounts.map((a) =>
      a.email.toLowerCase() === acc.email.toLowerCase() ? { ...a, status: nextStatus } : a
    );
    persist(next);
    void adminManageAccountCloud({
      type: 'lock',
      id: acc.id,
      email: acc.email,
      status: nextStatus,
    });
    onToast(
      nextStatus === 'locked'
        ? `Đã khóa tài khoản "${acc.name}" — không thể đăng nhập Studio.`
        : `Đã mở khóa tài khoản "${acc.name}".`
    );
  };

  const handleChangeRole = (acc: ManagedAccount, role: AccountRole) => {
    const next = accounts.map((a) =>
      a.email.toLowerCase() === acc.email.toLowerCase() ? { ...a, role } : a
    );
    persist(next);
    void adminManageAccountCloud({
      type: 'update',
      id: acc.id,
      email: acc.email,
      role,
    });
    onToast(`Đã đổi vai trò "${acc.name}" thành ${ROLE_LABELS[role]}.`);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPass.length < 6) {
      onToast('Mật khẩu mới cần tối thiểu 6 ký tự!');
      return;
    }
    const next = accounts.map((a) =>
      a.email.toLowerCase() === resetTarget.email.toLowerCase()
        ? { ...a, password: resetPass }
        : a
    );
    persist(next);
    void adminManageAccountCloud({
      type: 'reset_password',
      id: resetTarget.id,
      email: resetTarget.email,
      password: resetPass,
    });
    onToast(`Đã đặt lại mật khẩu mới cho "${resetTarget.name}"!`);
    setResetTarget(null);
    setResetPass('');
  };

  const handleDeleteAccount = (acc: ManagedAccount) => {
    const next = accounts.filter((a) => a.email.toLowerCase() !== acc.email.toLowerCase());
    persist(next);
    void adminManageAccountCloud({
      type: 'delete',
      id: acc.id,
      email: acc.email,
    });
    onToast(`Đã xóa tài khoản "${acc.name}" (${acc.email}).`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Tổng tài khoản',
            value: `${stats.total}`,
            sub: `${stats.admins} quản trị viên`,
            icon: Users,
            iconBg: 'from-[#FFEAF3] to-[#FCE4F0] text-[#DB5492]',
          },
          {
            label: 'Đang hoạt động',
            value: `${stats.active}`,
            sub: 'Được phép vào Studio',
            icon: UserCheck,
            iconBg: 'from-[#ECFDF5] to-[#D1FAE5] text-[#158058]',
          },
          {
            label: 'Tài khoản Google',
            value: `${stats.google}`,
            sub: 'Đăng nhập nhanh qua Gmail',
            icon: Mail,
            iconBg: 'from-[#EFF6FF] to-[#DBEAFE] text-[#2563EB]',
          },
          {
            label: 'Đang bị khóa',
            value: `${stats.locked}`,
            sub: 'Chặn đăng nhập Studio & Admin',
            icon: Lock,
            iconBg: 'from-[#FFF1F2] to-[#FFE4E6] text-[#E11D48]',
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
                <span className="text-[11px] font-bold text-[#9A8FA8]">Trực tiếp</span>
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

      {/* Main Accounts Card */}
      <div className="studio-card rounded-[26px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[16px] font-extrabold text-[#3D2232] flex items-center gap-2">
              <UserCog className="h-4.5 w-4.5 text-[#EC72A8]" />
              <span>Danh sách Tài khoản Hệ thống ({filteredAccounts.length})</span>
            </h3>
            <p className="text-[12px] text-[#916C80] mt-0.5">
              Đồng bộ trực tiếp với màn hình Đăng nhập Studio &amp; Admin • Hỗ trợ phân quyền, khóa tài khoản và đổi mật khẩu
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF4F9] border border-[#EC72A8]/20 px-3.5 py-2 text-[12px] font-bold text-[#C94280] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Làm mới</span>
            </button>
            <button
              onClick={() => {
                setFormError(null);
                setShowAddForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-full lavender-pill-active px-4 py-2 text-[12px] font-bold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{showAddForm ? 'Đóng form' : 'Tạo tài khoản'}</span>
            </button>
          </div>
        </div>

        {/* Inline Add Account Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateAccount}
            className="rounded-2xl bg-[#FFF7FB] border border-[#EC72A8]/20 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-extrabold text-[#3D2232]">
                Tạo tài khoản mới (Khách hàng / Nhân viên / Quản trị viên)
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
                  placeholder="VD: Nguyễn Minh Anh"
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                  Email đăng nhập *
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                  Số điện thoại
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
                  Loại đăng nhập
                </label>
                <select
                  value={newProvider}
                  onChange={(e) => setNewProvider(e.target.value as 'email' | 'google')}
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                >
                  <option value="email">Email &amp; Mật khẩu</option>
                  <option value="google">Tài khoản Google</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                  Mật khẩu {newProvider === 'email' ? '*' : '(tùy chọn)'}
                </label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">
                  Vai trò phân quyền
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AccountRole)}
                  className="w-full rounded-xl bg-white border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                >
                  <option value="customer">Khách hàng (vào Studio)</option>
                  <option value="staff">Nhân viên Studio</option>
                  <option value="admin">Quản trị viên (vào Admin Portal)</option>
                </select>
              </div>
            </div>

            {formError && (
              <div className="rounded-xl bg-[#FFF0F5] border border-[#F48BB8]/40 px-3 py-2 text-[12px] font-semibold text-[#C93B77]">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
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
                <span>Lưu tài khoản</span>
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#938BA8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, email, số điện thoại..."
              className="w-full rounded-full bg-[#FFF8FB] border border-[#EC72A8]/16 pl-10 pr-4 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#FFF2F7] p-1 border border-[#EC72A8]/12">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'email', label: 'Email' },
                { id: 'google', label: 'Google' },
                { id: 'admin', label: 'Quản trị viên' },
                { id: 'locked', label: 'Đang khóa' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                  filter === f.id
                    ? 'lavender-pill-active text-white'
                    : 'text-[#8A6478] hover:text-[#3D2232]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accounts Table */}
        {filteredAccounts.length === 0 ? (
          <div className="rounded-2xl bg-[#FFF8FB] border border-dashed border-[#EC72A8]/25 p-10 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F6] text-[#EC72A8]">
              <Users className="h-6 w-6" />
            </div>
            <div className="font-display text-[14.5px] font-bold text-[#3D2232]">
              {accounts.length === 0
                ? 'Chưa có tài khoản người dùng nào'
                : 'Không tìm thấy tài khoản phù hợp'}
            </div>
            <p className="text-[12px] text-[#916C80] max-w-md mx-auto">
              Khi khách đăng ký hoặc đăng nhập Google để vào Studio, tài khoản sẽ tự động hiển thị tại đây. Bạn cũng có thể bấm &quot;Tạo tài khoản&quot; để thêm mới.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EC72A8]/12 text-[11px] font-bold uppercase tracking-wider text-[#8E84A8]">
                  <th className="py-3 px-3">Tài khoản</th>
                  <th className="py-3 px-3">Loại</th>
                  <th className="py-3 px-3">Vai trò</th>
                  <th className="py-3 px-3">Trạng thái</th>
                  <th className="py-3 px-3">Đăng nhập gần nhất</th>
                  <th className="py-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EC72A8]/8 text-[12.5px]">
                {filteredAccounts.map((acc) => {
                  const role: AccountRole = acc.role || 'customer';
                  const isLocked = acc.status === 'locked';
                  return (
                    <tr
                      key={acc.email}
                      className={`hover:bg-[#FFF7FB]/80 transition-colors ${
                        isLocked ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full lavender-gradient flex items-center justify-center text-white text-[11.5px] font-bold shrink-0">
                            {acc.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#3D2232] truncate">{acc.name}</div>
                            <div className="text-[11.5px] text-[#8E6A7D] truncate">{acc.email}</div>
                            {acc.phone && (
                              <div className="text-[11px] text-[#9E798D] inline-flex items-center gap-1 mt-0.5">
                                <Phone className="h-2.5 w-2.5" />
                                {acc.phone}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            acc.provider === 'google'
                              ? 'bg-[#EFF6FF] text-[#2563EB]'
                              : 'bg-[#FFF2F7] text-[#CE4785]'
                          }`}
                        >
                          {acc.provider === 'google' ? 'Google' : 'Email'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={role}
                          onChange={(e) => handleChangeRole(acc, e.target.value as AccountRole)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold border-0 outline-none cursor-pointer ${ROLE_BADGES[role]}`}
                        >
                          <option value="customer">Khách hàng</option>
                          <option value="staff">Nhân viên</option>
                          <option value="admin">Quản trị viên</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isLocked
                              ? 'bg-[#FFF1F2] text-[#E11D48]'
                              : 'bg-[#ECFDF5] text-[#158058]'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="h-3 w-3" /> Đã khóa
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3 w-3" /> Hoạt động
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[11.5px] text-[#8E6A7D]">
                        {formatDateTime(acc.lastLoginAt || acc.createdAt)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditModal(acc)}
                            className="p-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#158058] cursor-pointer"
                            title="Sửa thông tin"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setResetTarget(acc);
                              setResetPass('');
                            }}
                            className="p-1.5 rounded-lg bg-[#F3EFFE] hover:bg-[#E7DDFD] text-[#6B46C1] cursor-pointer"
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleToggleLock(acc)}
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              isLocked
                                ? 'bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#158058]'
                                : 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#B45309]'
                            }`}
                            title={isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          >
                            {isLocked ? (
                              <Unlock className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteAccount(acc)}
                            className="p-1.5 rounded-lg bg-[#FFF0F5] hover:bg-[#FFE0EC] text-[#D4447D] cursor-pointer"
                            title="Xóa tài khoản"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Account Modal */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[26px] bg-white border border-[#EC72A8]/20 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                Chỉnh sửa tài khoản
              </h4>
              <button
                onClick={() => setEditingAccount(null)}
                className="p-1.5 rounded-xl text-[#8F6A7E] hover:bg-[#FFF0F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Email</label>
                <input
                  value={editingAccount.email}
                  disabled
                  className="w-full rounded-xl bg-[#F8F5F7] border border-[#EC72A8]/12 px-3 py-2 text-[12.5px] text-[#8E6A7D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Họ và tên</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Số điện thoại</label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Nhãn / Studio</label>
                <input
                  value={editStudioName}
                  onChange={(e) => setEditStudioName(e.target.value)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#855F73] mb-1">Vai trò</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as AccountRole)}
                  className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none"
                >
                  <option value="customer">Khách hàng</option>
                  <option value="staff">Nhân viên</option>
                  <option value="admin">Quản trị viên</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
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

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2232]/40 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-[26px] bg-white border border-[#EC72A8]/20 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-[15.5px] font-extrabold text-[#3D2232]">
                Đặt lại mật khẩu
              </h4>
              <button
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-xl text-[#8F6A7E] hover:bg-[#FFF0F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[12px] text-[#7A5468]">
              Nhập mật khẩu mới cho tài khoản <strong>{resetTarget.name}</strong> ({resetTarget.email}).
            </p>
            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="text"
                value={resetPass}
                onChange={(e) => setResetPass(e.target.value)}
                placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                autoFocus
                className="w-full rounded-xl bg-[#FFF8FB] border border-[#EC72A8]/22 px-3 py-2 text-[12.5px] outline-none focus:border-[#EC72A8]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl bg-[#FFF0F6] px-4 py-2 text-[12px] font-semibold text-[#7A5468] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-xl lavender-gradient px-5 py-2 text-[12px] font-bold text-white cursor-pointer"
                >
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
