# ThaiSonArt v2

Ứng dụng quản lý đơn hàng cho tiệm bảng hiệu: bảng hiệu, băng rôn, decal và đơn khác. Đây là bản viết lại của [AdvertisingBillboardsStoreManagement](https://github.com/SonDangUIT1111/AdvertisingBillboardsStoreManagement).

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Postgres (Neon) + Prisma 7 · Auth.js v5 · Zod · Vitest · Vercel

## Chạy ở máy

Cần Node 20 trở lên, pnpm 10 và một database Postgres (Neon, hoặc Docker ở máy).

```bash
pnpm install                 # tự chạy prisma generate
cp .env.example .env         # rồi điền DATABASE_URL, DIRECT_URL, AUTH_SECRET, SEED_ADMIN_*
pnpm db:migrate              # tạo bảng
pnpm db:seed                 # tạo các mục bảng giá và tài khoản đăng nhập đầu tiên
pnpm dev
```

Postgres tạm bằng Docker:

```bash
docker run -d --name thaisonart-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=thaisonart -p 5432:5432 postgres:17-alpine
# DATABASE_URL="postgresql://postgres:dev@localhost:5432/thaisonart"
```

Bảng giá được seed với giá **0đ**. Chạy lại seed không ghi đè giá. Hãy nhập giá thật của tiệm (hiện tại qua `pnpm db:studio`, sau này qua trang Bảng giá).

## Scripts

| Lệnh | Việc |
| --- | --- |
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm test` | Unit test (Vitest) |
| `pnpm typecheck` | `next typegen` rồi `tsc` |
| `pnpm lint` | ESLint |
| `pnpm db:migrate` | Tạo và áp dụng migration ở máy |
| `pnpm db:deploy` | Áp dụng migration lên production |
| `pnpm db:seed` | Seed bảng giá và tài khoản |
| `pnpm db:studio` | Xem và sửa dữ liệu |

## Cấu trúc

```
prisma/
  schema.prisma        Customer, Order, Payment, PriceItem, Expense, User, OrderCounter
  migrations/
  seed.ts
src/
  auth.ts              Auth.js (đăng nhập bằng username + mật khẩu, bcrypt)
  lib/
    pricing.ts         Tính giá: hàm thuần, dùng chung cho xem trước và lưu
    pricing.test.ts
    validation/        Schema Zod cho form
    db.ts              Prisma client (adapter pg)
    money.ts
  server/              Data Access Layer: mọi hàm đọc/ghi dữ liệu
    session.ts         verifySession(): bắt buộc gọi đầu mỗi hàm trong server/
    orders.ts          createOrder(): một transaction
    dashboard.ts
  app/
    login/
    (app)/             Các trang cần đăng nhập
```

## Quy tắc quan trọng

- **Tiền là số nguyên VND, kích thước là cm.** Form nhập mét, đổi sang cm ở `lib/validation`.
- **Giá chỉ tính ở server** bằng `calculateOrder()`. Client có thể dùng cùng hàm này để xem trước, nhưng server luôn tính lại.
- **Đơn giá được lưu lại trên đơn** (`unitPrice`, `priceKey`), nên đổi bảng giá không làm thay đổi đơn cũ.
- **Công nợ và doanh thu không lưu riêng.** Công nợ = tổng `Order.total` − tổng `Payment.amount`. Doanh thu tính theo `Payment.paidAt`, chi phí theo `Expense.spentAt`.
- **Kiểm tra đăng nhập ở DAL, không ở layout.** Next render layout và page song song, nên chặn ở layout không ngăn dữ liệu của page lọt vào phản hồi. Mọi hàm trong `src/server/` phải gọi `verifySession()` trước tiên.
- Phần đọc cookie hoặc dữ liệu phải nằm trong `<Suspense>` (Cache Components bật mặc định).

## Deploy lên Vercel

1. Tạo database trên Neon. Lấy URL **pooled** cho `DATABASE_URL` và URL **direct** cho `DIRECT_URL`.
2. Import repo vào Vercel và thêm các biến môi trường `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`.
3. Đặt Build Command là `pnpm db:deploy && pnpm build` để migration chạy trước mỗi lần deploy.
4. Chạy seed một lần từ máy, trỏ tới database production: `DIRECT_URL=... SEED_ADMIN_USERNAME=... SEED_ADMIN_PASSWORD=... pnpm db:seed`.
