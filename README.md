# VinaSpend

Ứng dụng theo dõi thu chi cá nhân bằng FastAPI, PostgreSQL, HTML, CSS và JavaScript. Giao diện tiếng Việt dùng Bootstrap và Chart.js qua CDN.

## Chạy ở máy local

Yêu cầu Python 3.11 trở lên và PostgreSQL đang chạy. Tạo cơ sở dữ liệu `vinaspend` bằng pgAdmin hoặc lệnh `createdb -U postgres vinaspend`. Tài khoản trong cấu hình cần có quyền tạo bảng trong cơ sở dữ liệu này.

Chạy hai lệnh sau từ thư mục gốc bằng PowerShell để tạo môi trường Python và cài thư viện.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Nếu chưa có `backend/.env`, tạo tệp từ mẫu bằng `Copy-Item backend/.env.example backend/.env`. Điền `DATABASE_URL` theo định dạng trong mẫu và đặt `JWT_SECRET` riêng cho máy của bạn. Có thể tạo khóa bằng `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Nếu mật khẩu PostgreSQL chứa ký tự dành riêng cho URL như `@` hoặc `#`, hãy mã hóa URL phần mật khẩu. Git bỏ qua `backend/.env`.

Từ thư mục gốc, chạy API. FastAPI tạo các bảng còn thiếu khi khởi động và cung cấp tài liệu tại <http://localhost:8000/docs>.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

Mở một cửa sổ PowerShell khác tại thư mục gốc và chạy máy chủ cho giao diện.

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Mở <http://localhost:5500/login.html>, tạo tài khoản, thêm ví rồi ghi thu chi hoặc chuyển giữa hai ví. Tiền được ghi bằng đồng Việt Nam (số nguyên). Báo cáo tính toàn bộ lịch sử thu chi. Chuyển ví thay đổi số dư từng ví và không được tính vào thu chi.

## Cấu trúc

- `backend/app/main.py` khởi tạo FastAPI, CORS và các router trong `backend/app/routers/`. Cấu hình, kết nối cơ sở dữ liệu, bảng, schema và xác thực nằm trong `backend/app/`.
- `frontend/` có ba trang HTML, CSS trong `css/` và module JavaScript trong `js/`. API mặc định ở `http://localhost:8000`, khai báo trong `frontend/js/api.js`.

## Kiểm tra nhanh

Tại `http://localhost:8000/docs`, thử đăng ký và đăng nhập qua `/auth`, sau đó dùng nút **Authorize** với mã nhận được. Tạo hai ví, thêm giao dịch và chuyển tiền. Kiểm tra số dư ở `/wallets` và tổng thu chi ở `/reports/summary`. Giao diện không cần bước build.
