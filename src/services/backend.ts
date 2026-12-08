import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getNameInitials,
  loadBookings,
  loadCustomers,
  loadManagedAccounts,
  saveBookings,
  saveCustomers,
  saveManagedAccounts,
  type AccountRole,
  type AccountStatus,
  type BookingRecord,
  type BookingStatus,
  type CustomerRecord,
  type ManagedAccount,
} from '../data/adminData';
import type { FrameTemplate } from '../types/studio';

export type AiTaskType =
  | 'pose_suggest'
  | 'caption'
  | 'retouch'
  | 'face_beauty_auto'
  | 'background'
  | 'stylize'
  | 'best_shot'
  | 'outfit_match';

export interface AiStudioRequest {
  task: AiTaskType;
  theme?: string;
  peopleCount?: number;
  style?: string;
  preset?: string;
  imageDataUrl?: string;
  frameName?: string;
  images?: { id: string; dataUrl: string }[];
  availableFrames?: { id: string; name: string; subtitle?: string }[];
  availableStyles?: { id: string; name: string; description?: string }[];
}

export interface BestShotScore {
  id: string;
  score: number;
  eyesClosed?: boolean;
  blurry?: boolean;
  verdict: string;
}

export interface AiStudioResponse {
  ok: boolean;
  provider: 'gemini' | 'gemini-image' | 'gemini-vision' | 'gemini-vision-studio' | 'smart-fallback';
  task: AiTaskType;
  poses?: { title: string; tip: string; emoji: string }[];
  caption?: string;
  hashtags?: string[];
  imageDataUrl?: string;
  preset?: string;
  faceShape?: string;
  recipe?: {
    brightness: number;
    contrast: number;
    saturate: number;
    skinSmooth: number;
    warmth: number;
    sharpen?: number;
    blemishConceal?: number;
    faceSlim?: number;
  };
  scores?: BestShotScore[];
  summary?: string;
  outfitSummary?: string;
  templateId?: string;
  styleId?: string;
  reason?: string;
  cssFilter?: string;
  note?: string;
}

/**
 * Convert a base64 data URL into a Blob for Supabase Storage upload
 */
function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function uploadDataUrlToStorage(
  bucket: 'frames' | 'stickers' | 'strips' | 'captures',
  filePath: string,
  dataUrl: string
): Promise<string | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const blob = dataUrlToBlob(dataUrl);
    const { error } = await supabase.storage.from(bucket).upload(filePath, blob, {
      upsert: true,
      contentType: blob.type,
    });
    if (error) return null;
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

// ============================================================================
// BOOKINGS (Homepage -> Supabase + localStorage mirror)
// ============================================================================
export async function createBookingRecord(payload: {
  fullName: string;
  contact: string;
  eventType: string;
  eventDate: string;
  note?: string;
}): Promise<BookingRecord> {
  const localRecord: BookingRecord = {
    id: `BK-${Date.now()}`,
    fullName: payload.fullName.trim(),
    contact: payload.contact.trim(),
    eventType: payload.eventType,
    eventDate: payload.eventDate || 'Chưa chọn ngày',
    note: payload.note?.trim() || '',
    createdAt: new Date().toISOString(),
    status: 'pending',
  };

  // Mirror locally first for instant UX
  const existing = loadBookings();
  saveBookings([localRecord, ...existing].slice(0, 50));

  // Sync to Supabase if configured
  if (supabase && isSupabaseConfigured) {
    try {
      const { data } = await supabase
        .from('bookings')
        .insert({
          full_name: localRecord.fullName,
          contact: localRecord.contact,
          event_type: localRecord.eventType,
          event_date: localRecord.eventDate,
          note: localRecord.note || null,
          status: 'pending',
        })
        .select('id, created_at')
        .single();
      if (data?.id) {
        return { ...localRecord, id: data.id, createdAt: data.created_at || localRecord.createdAt };
      }
    } catch {
      // keep local fallback
    }
  }
  return localRecord;
}

export async function fetchAllBookings(): Promise<BookingRecord[]> {
  const local = loadBookings();
  if (!supabase || !isSupabaseConfigured) return local;
  try {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error || !data) return local;
    const remote: BookingRecord[] = data.map((row) => ({
      id: String(row.id),
      fullName: row.full_name,
      contact: row.contact,
      eventType: row.event_type,
      eventDate: row.event_date,
      note: row.note || '',
      status: (row.status as BookingStatus) || 'pending',
      createdAt: row.created_at,
    }));
    saveBookings(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function updateBookingStatusCloud(id: string, status: BookingStatus): Promise<void> {
  const next = loadBookings().map((b) => (b.id === id ? { ...b, status } : b));
  saveBookings(next);
  if (supabase && isSupabaseConfigured) {
    try {
      await supabase.from('bookings').update({ status }).eq('id', id);
    } catch {
      // ignore if table not yet migrated
    }
  }
}

export async function deleteBookingCloud(id: string): Promise<void> {
  saveBookings(loadBookings().filter((b) => b.id !== id));
  if (supabase && isSupabaseConfigured) {
    try {
      await supabase.from('bookings').delete().eq('id', id);
    } catch {
      // ignore
    }
  }
}

// ============================================================================
// CUSTOMERS (CRM -> Supabase + localStorage mirror)
// ============================================================================
export async function fetchAllCustomers(): Promise<CustomerRecord[]> {
  const local = loadCustomers();
  if (!supabase || !isSupabaseConfigured) return local;
  try {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error || !data) return local;
    const remote: CustomerRecord[] = data.map((row) => ({
      id: String(row.id),
      fullName: row.full_name,
      phone: row.phone || '',
      email: row.email || undefined,
      tier: row.tier || 'Mới',
      totalVisits: Number(row.total_visits) || 0,
      totalSpent: Number(row.total_spent) || 0,
      lastVisit: row.last_visit_at || undefined,
      source: row.source || 'Studio',
      note: row.note || undefined,
      createdAt: row.created_at,
    }));
    if (remote.length > 0) {
      saveCustomers(remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function upsertCustomerCloud(customer: CustomerRecord): Promise<void> {
  const existing = loadCustomers();
  const idx = existing.findIndex((c) => c.id === customer.id);
  const next =
    idx >= 0
      ? existing.map((c) => (c.id === customer.id ? customer : c))
      : [customer, ...existing];
  saveCustomers(next);

  if (supabase && isSupabaseConfigured) {
    try {
      const payload = {
        full_name: customer.fullName,
        phone: customer.phone,
        email: customer.email || null,
        tier: customer.tier,
        total_visits: customer.totalVisits,
        total_spent: customer.totalSpent,
        last_visit_at: customer.lastVisit || null,
        source: customer.source,
        note: customer.note || null,
        updated_at: new Date().toISOString(),
      };
      // UUID check: if remote UUID exists, update; otherwise insert
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        customer.id
      );
      if (isUuid) {
        await supabase.from('customers').update(payload).eq('id', customer.id);
      } else {
        await supabase.from('customers').insert(payload);
      }
    } catch {
      // keep local copy
    }
  }
}

export async function deleteCustomerCloud(id: string): Promise<void> {
  saveCustomers(loadCustomers().filter((c) => c.id !== id));
  if (supabase && isSupabaseConfigured) {
    try {
      await supabase.from('customers').delete().eq('id', id);
    } catch {
      // ignore
    }
  }
}

// ============================================================================
// ACCOUNTS (Supabase profiles + Vercel /api/admin-users + localStorage mirror)
// ============================================================================
export async function fetchAllAccounts(): Promise<ManagedAccount[]> {
  const local = loadManagedAccounts();
  if (!supabase || !isSupabaseConfigured) return local;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error || !data || data.length === 0) return local;
    const remote: ManagedAccount[] = data.map((row) => ({
      id: String(row.id),
      name: row.full_name || row.email,
      email: row.email,
      phone: row.phone || undefined,
      studioName: row.studio_name || 'Thành viên LumiBooth',
      initials: row.initials || getNameInitials(row.full_name || row.email),
      provider: row.provider === 'google' ? 'google' : 'email',
      role: (row.role as AccountRole) || 'customer',
      status: (row.status as AccountStatus) || 'active',
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at || undefined,
    }));
    // Merge any local-only accounts so nothing disappears
    const remoteEmails = new Set(remote.map((r) => r.email.toLowerCase()));
    const merged = [...remote, ...local.filter((l) => !remoteEmails.has(l.email.toLowerCase()))];
    saveManagedAccounts(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function adminManageAccountCloud(action: {
  type: 'create' | 'update' | 'lock' | 'reset_password' | 'delete';
  email: string;
  id?: string;
  name?: string;
  phone?: string;
  studioName?: string;
  role?: AccountRole;
  status?: AccountStatus;
  password?: string;
}): Promise<{ ok: boolean; remoteSynced: boolean }> {
  // Attempt server-side Vercel API (uses SUPABASE_SECRET_KEY securely)
  try {
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    const resp = await fetch('/api/admin-users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify(action),
    });
    if (resp.ok) {
      return { ok: true, remoteSynced: true };
    }
  } catch {
    // Fallback to direct Supabase profile update when running locally without Vercel CLI
  }

  if (supabase && isSupabaseConfigured && action.id) {
    try {
      if (action.type === 'update' || action.type === 'lock') {
        await supabase
          .from('profiles')
          .update({
            ...(action.name ? { full_name: action.name, initials: getNameInitials(action.name) } : {}),
            ...(action.phone !== undefined ? { phone: action.phone || null } : {}),
            ...(action.studioName ? { studio_name: action.studioName } : {}),
            ...(action.role ? { role: action.role } : {}),
            ...(action.status ? { status: action.status } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', action.id);
        return { ok: true, remoteSynced: true };
      }
    } catch {
      // ignore
    }
  }

  return { ok: true, remoteSynced: false };
}

// ============================================================================
// FRAME TEMPLATES CLOUD SYNC
// ============================================================================
export async function saveFrameTemplateCloud(tpl: FrameTemplate): Promise<FrameTemplate> {
  if (!supabase || !isSupabaseConfigured) return tpl;
  try {
    let imageUrl = tpl.frameImageUrl || null;
    if (imageUrl && imageUrl.startsWith('data:image/')) {
      const uploaded = await uploadDataUrlToStorage('frames', `${tpl.id}.png`, imageUrl);
      if (uploaded) imageUrl = uploaded;
    }
    await supabase.from('frame_templates').upsert({
      id: tpl.id,
      name: tpl.name,
      subtitle: tpl.subtitle,
      layout: tpl.layout,
      cuts: tpl.cuts,
      badge: tpl.badge,
      aspect_ratio_label: tpl.aspectRatioLabel || null,
      bg_color: tpl.bgColor,
      border_color: tpl.borderColor,
      accent_color: tpl.accentColor,
      frame_image_url: imageUrl,
      slots_json: tpl.slots || [],
      updated_at: new Date().toISOString(),
    });
    return { ...tpl, frameImageUrl: imageUrl || tpl.frameImageUrl };
  } catch {
    return tpl;
  }
}

// ============================================================================
// AI STUDIO CLIENT (Calls Vercel /api/ai -> Gemini API with smart fallback)
// ============================================================================
export async function runAiStudioTask(req: AiStudioRequest): Promise<AiStudioResponse> {
  try {
    const resp = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (resp.ok) {
      return (await resp.json()) as AiStudioResponse;
    }
  } catch {
    // Fallback below if running Vite dev without /api/ai
  }

  return buildSmartAiFallback(req);
}

export function buildSmartAiFallback(req: AiStudioRequest): AiStudioResponse {
  if (req.task === 'pose_suggest') {
    const theme = (req.theme || 'cute').toLowerCase();
    const presets: Record<string, { title: string; tip: string; emoji: string }[]> = {
      couple: [
        { title: 'Ghép nửa trái tim', tip: 'Mỗi người giơ 1 tay ghép tim ngay giữa khung hình', emoji: '🫶' },
        { title: 'Tựa vai cười mỉm', tip: 'Nghiêng đầu nhẹ tựa vai nhau, nhìn thẳng ống kính', emoji: '💑' },
        { title: 'Chạm má dễ thương', tip: 'Một người chu môi, người kia chọc nhẹ vào má', emoji: '😘' },
        { title: 'Che mặt bất ngờ', tip: 'Cùng giơ tay chữ V che nửa mặt rồi nháy mắt', emoji: '✨' },
      ],
      bestie: [
        { title: 'V-Sign song sinh', tip: 'Hai tay chữ V đặt ngang má, nghiêng đầu đồng bộ', emoji: '✌️' },
        { title: 'Áp má thân thiết', tip: 'Đứng sát vào nhau, áp má cười tươi hết cỡ', emoji: '👯‍♀️' },
        { title: 'Tạo dáng cool ngầu', tip: 'Khoanh tay nhìn hơi chếch, biểu cảm sang chảnh', emoji: '😎' },
        { title: 'Bắn tim tập thể', tip: 'Đồng loạt bắn tim tay nhỏ về phía máy ảnh', emoji: '💖' },
      ],
      cute: [
        { title: 'Tai thỏ LumiBooth', tip: 'Giơ 2 tay trên đầu làm tai thỏ, cười mỉm ngọt ngào', emoji: '🐰' },
        { title: 'Chống cằm hoa nở', tip: 'Xòe hai bàn tay nâng nhẹ cằm như bông hoa pastel', emoji: '🌸' },
        { title: 'Nháy mắt bắn tim', tip: 'Một mắt nháy nhẹ, tay thả tim mini cạnh má', emoji: '😉' },
        { title: 'Ôm má bất ngờ', tip: 'Áp hai lòng bàn tay lên má, mắt mở to dễ thương', emoji: '🎀' },
      ],
    };
    const key = theme.includes('cặp') || theme.includes('couple')
      ? 'couple'
      : theme.includes('bạn') || theme.includes('bestie')
      ? 'bestie'
      : 'cute';
    return {
      ok: true,
      provider: 'smart-fallback',
      task: 'pose_suggest',
      poses: presets[key],
      note: 'Gợi ý nhanh từ LumiBooth AI (thêm GEMINI_API_KEY trên Vercel để sinh gợi ý cá nhân hóa bằng Gemini).',
    };
  }

  if (req.task === 'caption') {
    const frameLabel = req.frameName || 'LumiBooth 4-Cut';
    return {
      ok: true,
      provider: 'smart-fallback',
      task: 'caption',
      caption: `Lưu giữ một chiếc kỷ niệm siêu ngọt tại LumiBooth với khung ${frameLabel} ✨📸 Nhìn lại vẫn thấy tim tan chảy!`,
      hashtags: ['#LumiBooth', '#PhotoboothVietnam', '#4CutMemories', '#PastelVibes', '#BunnyCloudStudio'],
    };
  }

  if (req.task === 'retouch') {
    return {
      ok: true,
      provider: 'smart-fallback',
      task: 'retouch',
      cssFilter: 'brightness(1.07) contrast(0.96) saturate(1.08)',
      note: 'Đã áp dụng công thức cân sáng & làm mịn da chuẩn Hàn Quốc.',
    };
  }

  return {
    ok: true,
    provider: 'smart-fallback',
    task: req.task,
    note: 'Đã sẵn sàng kết nối Gemini API khi bạn thêm GEMINI_API_KEY trong Vercel Environment Variables.',
  };
}
