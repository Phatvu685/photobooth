# Hướng dẫn Deploy LumiBooth (Supabase + AI) lên Vercel

## Bước 1: Chạy SQL tạo Database & Storage trên Supabase
1. Mở [Supabase Dashboard](https://supabase.com/dashboard) → chọn project `ekuxrzrjfoppuaqudozc`.
2. Vào mục **SQL Editor** → bấm **New query**.
3. Copy toàn bộ nội dung file `supabase/migrations/001_init_lumibooth.sql` dán vào và bấm **Run**.
   - Script tự động tạo toàn bộ 11 bảng (`profiles`, `customers`, `bookings`, `frame_templates`, `custom_stickers`, `photo_sessions`, `captured_photos`, `pricing_packages`, `orders`, `booths`, `ai_jobs`), bật **RLS bảo mật**, tạo trigger tự động đồng bộ tài khoản mới, và tạo 4 Storage Buckets (`frames`, `stickers`, `strips`, `captures`).
4. *(Tùy chọn)* Tạo tài khoản Admin đầu tiên trên Supabase:
   - Đăng ký 1 tài khoản bình thường qua nút **Đăng nhập / Đăng ký** trên web, sau đó chạy lệnh sau trong SQL Editor để nâng quyền thành Admin:
   ```sql
   update public.profiles set role = 'admin' where email = 'email_cua_ban@gmail.com';
   ```

## Bước 2: Bật đăng nhập Google (OAuth) trên Supabase
1. Vào **Authentication → Providers → Google** → bật **Enable Sign in with Google** và điền `Client ID` + `Client Secret` từ Google Cloud Console.
2. Vào **Authentication → URL Configuration**:
   - **Site URL**: dán link Vercel của bạn (VD: `https://lumibooth.vercel.app`).
   - **Redirect URLs**: thêm `https://lumibooth.vercel.app/**` và `http://localhost:5173/**`.

## Bước 3: Đẩy code lên GitHub & Deploy lên Vercel
1. Đẩy thư mục dự án lên GitHub (file `.env.local` đã được `.gitignore` chặn nên **không bị lộ secret key**).
2. Vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repo GitHub của bạn (Framework Preset: **Vite**).
3. Mở mục **Environment Variables** trên Vercel và thêm các biến sau:

| Biến môi trường | Giá trị | Ghi chú |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | `https://ekuxrzrjfoppuaqudozc.supabase.co` | Public (trình duyệt) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_JrumWyt1QtpUQdPLH2vUag_cmWPt7NA` | Public (trình duyệt) |
| `SUPABASE_URL` | `https://ekuxrzrjfoppuaqudozc.supabase.co` | Server-side (`/api/*`) |
| `SUPABASE_SECRET_KEY` | *(Copy từ Supabase → Settings → API Keys hoặc `.env.local`)* | **Bí mật**, chỉ dùng server-side |
| `GEMINI_API_KEY` | *(Lấy miễn phí tại aistudio.google.com)* | Kích hoạt Gemini 2.5 Flash cho `/api/ai` |

4. Bấm **Deploy**! Sau ~1 phút, Vercel sẽ cấp đường dẫn HTTPS chính thức:
   - Trang chủ & Studio: `https://<ten-du-an>.vercel.app`
   - Trang Quản trị Admin: `https://<ten-du-an>.vercel.app/admin`
   - API AI: `https://<ten-du-an>.vercel.app/api/ai`
   - API Quản trị tài khoản: `https://<ten-du-an>.vercel.app/api/admin-users`
