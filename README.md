# PaperHub — Personal Research Paper Manager, PDF Reader & Literature Matrix

Web app cá nhân (Next.js + Tailwind + Supabase + Vercel) để **quản lý paper, đọc PDF trực tiếp, gắn tag, viết note Markdown + công thức LaTeX, và tổng hợp Literature Review Matrix** ở mọi nơi (máy tính + điện thoại PWA).

## Tính năng chính
- **Import 1 chạm từ arXiv / DOI:** Dán link hoặc ID arXiv (vd. `2206.14718`) hoặc DOI → tự động điền Title, Authors, Year, Venue, Abstract, PDF URL, BibTeX.
- **Đọc PDF + Viết Note chia đôi màn hình (Split-Screen):**
  - Paper từ **arXiv / OpenReview / ACL / CVF / PMLR** stream trực tiếp qua `/api/pdf` (**0 MB** dung lượng lưu trữ).
  - Hỗ trợ upload file PDF riêng lên Supabase Storage bảo mật (chỉ tài khoản của bạn mới xem được).
  - Soạn thảo **Markdown + LaTeX (`KaTeX`)**, dán ảnh chụp màn hình (`Ctrl+V`) trực tiếp vào note, auto-save, chèn template nghiên cứu 1 chạm.
- **Quản lý Tag & Trạng thái:** Tag màu tự động, tìm kiếm toàn văn (cả bên trong note), lọc theo trạng thái (`To Read`, `Reading`, `Done`, `Key Baseline`) và đánh giá sao.
- **Literature Review Matrix:**
  - Chỉnh sửa trực tiếp từng ô (inline edit), tự thêm/đổi tên/sắp xếp cột theo bài nghiên cứu.
  - Chọn 2–4 paper để **Compare song song**.
  - Export 1 chạm ra **LaTeX table (`.tex`)**, **Markdown (`.md`)**, **CSV (`.csv`)**, **Toàn bộ Notes (`.md`)**, và **BibTeX (`.bib`)**.
- **Bảo mật 1 người dùng (Private by default):** Dùng Supabase Auth + Row Level Security (RLS) → host ở link public để mở ở mọi thiết bị nhưng chỉ mình bạn đăng nhập xem/sửa được.
- **PWA-ready:** Trên Safari iPhone bấm **Share → Add to Home Screen** để dùng như app riêng.

---

## Hướng dẫn Deploy miễn phí (5 phút)

### Bước 1: Tạo Supabase Project (Database + Auth + Storage miễn phí)
1. Vào [supabase.com](https://supabase.com) → **New Project**.
2. Vào **SQL Editor** → copy toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) và bấm **Run**.
3. Tạo tài khoản duy nhất cho riêng bạn:
   - Vào **Authentication → Users → Add user → Create new user** (nhập email + mật khẩu của bạn, tích chọn **Auto Confirm User**).
   - Vào **Authentication → Providers → Email** → tắt **Allow new users to sign up** (để không ai ngoài bạn đăng ký được).
4. Vào **Project Settings → API** và copy 2 giá trị:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Bước 2: Đẩy code lên GitHub
Tạo 1 repo mới trên GitHub (ví dụ `paper-hub`), sau đó chạy trong thư mục này:
```bash
git remote add origin https://github.com/<USERNAME>/paper-hub.git
git push -u origin main
```

### Bước 3: Host miễn phí trên Vercel
1. Vào [vercel.com](https://vercel.com) → **Add New → Project** → chọn repo `paper-hub`.
2. Trong mục **Environment Variables**, thêm 2 biến từ Bước 1:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Bấm **Deploy** → sau ~1 phút bạn sẽ có link `https://<ten-app>.vercel.app` để mở trên máy tính và iPhone!

---

## Chạy thử Local (không cần Supabase vẫn chạy được ở Local Mode)
```bash
npm install
npm run dev
```
Mở `http://localhost:3000`. Nếu chưa tạo `.env.local`, app sẽ tự chạy ở **Local Mode** (lưu trong `localStorage` kèm 2 paper mẫu) để bạn thử giao diện ngay lập tức.
