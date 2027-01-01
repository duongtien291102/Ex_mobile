# BáoGiá AI Mobile (React Native — iOS & Android)

Ứng dụng di động viết bằng **React Native + Expo + TypeScript**, thiết kế theo triết lý **Apple Human Interface Guidelines (Apple Design)** kết hợp **Không gian âm (Negative Space)** — tối giản, thoáng mắt, tập trung tối đa vào thao tác 1 chạm trên màn hình điện thoại (chuẩn hóa đặc biệt cho **iPhone 11 — 414×896 pt** và Android).

## Tính năng chính
- **Đăng nhập bảo mật** (lưu JWT trong iOS Keychain / Android Keystore qua `expo-secure-store`).
- **Tạo báo giá 3 luồng**:
  1. Dán tin nhắn / số lượng khách gửi (tự tách nhiều sheet).
  2. Chọn ảnh / PDF sơ đồ nguyên lý.
  3. **Chụp giấy tờ ngoài trực tiếp bằng Camera iPhone/Android** → Gemini OCR đọc & khớp đơn giá.
- **Quản lý nhiều Sheet** ngay trên điện thoại + chia sẻ trực tiếp file `.xlsx` qua Zalo / Mail / AirDrop (`expo-sharing`).
- **Kho bảng kê giá** (Inset Grouped List chuẩn iOS, tìm kiếm & sửa giá nhanh).
- **Lịch sử & Kiểm soát Admin tổng** (duyệt khóa sổ / yêu cầu sửa lại / chia sẻ Excel).
- **Kho file gốc (Cloudflare R2)**.

## Chạy thử trên iPhone 11 & Android
```bash
cd Mobile
npm install
cp .env.example .env   # Đổi EXPO_PUBLIC_API_BASE_URL sang IP/domain của Ex_be
npx expo start
```
Mở ứng dụng **Expo Go** trên iPhone 11 hoặc Android rồi quét mã QR để chạy trực tiếp.
