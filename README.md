# VLXD Trường Thịnh

Phần mềm quản lý cửa hàng vật liệu xây dựng.

## Tính năng

- 📦 **Danh mục**: Hàng hóa, Khách hàng, NCC, NVC, Nhân viên
- 🛒 **Mua hàng**: Tạo đơn mua + Nhập kho theo lô
- 🛍️ **Bán hàng**: Xuất kho đích danh theo lô + Tính giá vốn
- 💰 **Công nợ**: Phải thu/trả + Phiếu thu chi
- 💵 **Quỹ tiền**: Quản lý tiền mặt
- 📈 **Báo cáo**: Doanh thu, lợi nhuận, tồn kho

## Tech Stack

- **Frontend**: React + TypeScript + Ant Design
- **Backend**: Tauri (Rust)
- **Database**: SQLite

## Build

```bash
# Cài dependencies
npm install

# Chạy dev
npm run tauri dev

# Build release
npm run tauri build
```

## Download

Tải file cài đặt từ tab [Releases](../../releases).
