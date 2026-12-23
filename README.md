# Sổ calo

## 1. Supabase
1. Vào supabase.com, tạo project mới (gói Free).
2. Mở **SQL Editor**, dán toàn bộ `supabase.sql`, bấm **Run**.
3. Lấy **Project URL** và **Secret key** (`sb_secret_...`) trong phần cài đặt API Keys.

## 2. GitHub
1. Tạo repository mới, chọn **Private**.
2. Bấm **uploading an existing file**, kéo toàn bộ nội dung trong thư mục này vào, rồi **Commit**.
   Giữ nguyên các thư mục `api`, `lib`, `public`.

## 3. Vercel
1. **Add New → Project**, chọn repository vừa tạo. Framework Preset để **Other**.
2. Thêm 4 Environment Variables:

| Tên | Giá trị |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SECRET_KEY` | Secret key |
| `APP_PASSWORD` | Mật khẩu mở app (tự đặt, dài một chút) |
| `SHORTCUT_TOKEN` | Chuỗi ngẫu nhiên khác, dành cho Shortcut |

3. **Deploy**. Nếu sửa biến môi trường sau đó thì phải Redeploy.

## 4. Trên iPhone
Mở link bằng Safari → nút Chia sẻ → **Thêm vào MH chính**.

## AI ước tính calo
Tạo API key ở https://aistudio.google.com, thêm biến `GEMINI_API_KEY` trên Vercel rồi Redeploy.
Tùy chọn `GEMINI_MODEL` (mặc định `gemini-3.5-flash`).
Gói miễn phí: Google được dùng ảnh và nội dung gửi lên để cải thiện sản phẩm.

## Cho Shortcut (làm sau)
`POST https://<tên-app>.vercel.app/api/active`
Header: `Authorization: Bearer <SHORTCUT_TOKEN>`
Body JSON: `{"kcal": 450}` (tùy chọn thêm `"day": "2026-12-22"`)

Không đưa Secret key hay mật khẩu vào code hoặc lên GitHub.
