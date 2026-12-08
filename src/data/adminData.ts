export interface BoothUnit {
  id: string;
  name: string;
  room: string;
  camera: string;
  printer: string;
  paperPercent: number;
  status: 'busy' | 'ready' | 'printing' | 'maintenance';
  todaySessions: number;
  todayRevenue: number;
}

export interface PricingPackage {
  id: string;
  name: string;
  layout: string;
  prints: number;
  includesQr: boolean;
  includesVideo: boolean;
  price: number;
  badge?: string;
  active: boolean;
}

export interface AdminOrder {
  id: string;
  time: string;
  booth: string;
  packageName: string;
  frameName: string;
  paymentMethod: 'VietQR' | 'MoMo' | 'Tiền mặt';
  amount: number;
  status: 'paid' | 'printing' | 'refunded';
}

export interface StaffMember {
  id: string;
  name: string;
  initials: string;
  role: 'Quản trị viên' | 'Điều phối Studio' | 'Kỹ thuật viên';
  shift: string;
  active: boolean;
}

export type AccountRole = 'customer' | 'staff' | 'admin';
export type AccountStatus = 'active' | 'locked';

export interface ManagedAccount {
  id?: string;
  name: string;
  email: string;
  studioName: string;
  initials: string;
  provider?: 'email' | 'google';
  password?: string;
  phone?: string;
  role?: AccountRole;
  status?: AccountStatus;
  createdAt?: string;
  lastLoginAt?: string;
}

export type CustomerTier = 'Mới' | 'Thân thiết' | 'VIP';
export type CustomerSource = 'Studio' | 'Đặt lịch' | 'Google' | 'Thêm thủ công';

export interface CustomerRecord {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  tier: CustomerTier;
  totalVisits: number;
  totalSpent: number;
  lastVisit?: string;
  source: CustomerSource;
  note?: string;
  createdAt: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface BookingRecord {
  id: string;
  fullName: string;
  contact: string;
  eventType: string;
  eventDate: string;
  note?: string;
  createdAt: string;
  status?: BookingStatus;
}

export const LUMIBOOTH_ACCOUNTS_KEY = 'lumibooth_accounts';
export const LUMIBOOTH_CUSTOMERS_KEY = 'lumibooth_customers';
export const LUMIBOOTH_BOOKINGS_KEY = 'lumibooth_bookings';

export function getNameInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function loadManagedAccounts(): ManagedAccount[] {
  try {
    const raw = localStorage.getItem(LUMIBOOTH_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ManagedAccount[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((a, idx) => ({
      ...a,
      id: a.id || `acc-${idx}-${a.email}`,
      role: a.role || 'customer',
      status: a.status || 'active',
      provider: a.provider || 'email',
      initials: a.initials || getNameInitials(a.name || a.email),
    }));
  } catch {
    return [];
  }
}

export function saveManagedAccounts(accounts: ManagedAccount[]): void {
  try {
    localStorage.setItem(LUMIBOOTH_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomers(): CustomerRecord[] {
  try {
    const raw = localStorage.getItem(LUMIBOOTH_CUSTOMERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomerRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomers(customers: CustomerRecord[]): void {
  try {
    localStorage.setItem(LUMIBOOTH_CUSTOMERS_KEY, JSON.stringify(customers));
  } catch {
    // ignore storage quota errors
  }
}

export function loadBookings(): BookingRecord[] {
  try {
    const raw = localStorage.getItem(LUMIBOOTH_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BookingRecord[];
    return Array.isArray(parsed)
      ? parsed.map((b) => ({ ...b, status: b.status || 'pending' }))
      : [];
  } catch {
    return [];
  }
}

export function saveBookings(bookings: BookingRecord[]): void {
  try {
    localStorage.setItem(LUMIBOOTH_BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // ignore storage quota errors
  }
}

export const WEEKLY_REVENUE = [
  { day: 'T2', revenue: 0, sessions: 0 },
  { day: 'T3', revenue: 0, sessions: 0 },
  { day: 'T4', revenue: 0, sessions: 0 },
  { day: 'T5', revenue: 0, sessions: 0 },
  { day: 'T6', revenue: 0, sessions: 0 },
  { day: 'T7', revenue: 0, sessions: 0 },
  { day: 'CN', revenue: 0, sessions: 0 },
];

export const INITIAL_BOOTHS: BoothUnit[] = [];

export const INITIAL_PACKAGES: PricingPackage[] = [];

export const INITIAL_ORDERS: AdminOrder[] = [];

export const INITIAL_STAFF: StaffMember[] = [];

export function formatVnd(value: number): string {
  return value.toLocaleString('vi-VN') + 'đ';
}
