# ThaiSonArt v2

Ứng dụng quản lý đơn hàng cho tiệm bảng hiệu: bảng hiệu, băng rôn, decal và đơn khác. Đây là bản viết lại của [AdvertisingBillboardsStoreManagement](https://github.com/SonDangUIT1111/AdvertisingBillboardsStoreManagement).

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Postgres (Neon) + Prisma 7 · Auth.js v5 · Zod · Vitest · Vercel

## Chạy ở máy

Cần Node 20 trở lên, pnpm 10 và một database Postgres (Neon, hoặc Docker ở máy).

```bash
pnpm install                 # tự chạy prisma generate
neon env pull               # ghi DATABASE_URL, DATABASE_URL_UNPOOLED vào .env (hoặc copy .env.example rồi tự điền)
                            # rồi điền AUTH_SECRET, SEED_ADMIN_*
pnpm db:migrate              # tạo bảng
pnpm db:seed                 # tạo các mục bảng giá và tài khoản đăng nhập đầu tiên
pnpm dev
```

Postgres tạm bằng Docker:

```bash
docker run -d --name thaisonart-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=thaisonart -p 5432:5432 postgres:17-alpine
# DATABASE_URL="postgresql://postgres:dev@localhost:5432/thaisonart"
```

Bảng giá được seed với giá **0đ**. Chạy lại seed không ghi đè giá. Hãy nhập giá thật của tiệm ở trang **Bảng giá** (`/prices`) trước khi tạo đơn.

## Scripts

| Lệnh                           | Việc                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev` / `build` / `start` | Next.js                                                                                                            |
| `pnpm test`                    | Unit test (Vitest)                                                                                                 |
| `pnpm test:int`                | Integration test với Postgres thật, cần `TEST_DATABASE_URL` (tên DB phải chứa `test`, vì test sẽ xoá sạch dữ liệu) |
| `pnpm typecheck`               | `next typegen` rồi `tsc`                                                                                           |
| `pnpm lint`                    | ESLint                                                                                                             |
| `pnpm db:migrate`              | Tạo và áp dụng migration ở máy                                                                                     |
| `pnpm db:deploy`               | Áp dụng migration lên production                                                                                   |
| `pnpm db:seed`                 | Seed bảng giá và tài khoản                                                                                         |
| `pnpm db:studio`               | Xem và sửa dữ liệu                                                                                                 |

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
    orders.ts          Tạo, liệt kê, đổi trạng thái đơn
    payments.ts        Ghi nhận / trả gộp / xoá thanh toán (khoá dòng đơn bằng FOR UPDATE)
    customers.ts       Danh sách khách, công nợ
    dashboard.ts
  app/
    login/
    (app)/             Các trang cần đăng nhập
```

## Quy tắc quan trọng

- **Tiền là số nguyên VND, kích thước là cm.** Form nhập mét, đổi sang cm ở `lib/validation`.
- **Giá chỉ tính ở server** bằng `calculateOrder()`. Client có thể dùng cùng hàm này để xem trước, nhưng server luôn tính lại.
- **Đơn giá được lưu lại trên đơn** (`unitPrice`, `priceKey`, `footer`, `delivery`), nên đổi bảng giá không làm thay đổi đơn cũ.
- **Sửa đơn giữ giá lúc tạo.** Khi sửa, đơn được tính lại bằng `snapshotPriceTable()`: giá đã lưu trên đơn, chỉ phần mới thêm (đổi chất liệu, thêm chân bảng…) mới lấy giá hiện tại. Không đổi được loại đơn (mã đơn theo loại), không sửa được đơn đã huỷ, và thành tiền mới không được thấp hơn số khách đã trả.
- **Công nợ và doanh thu không lưu riêng.** Công nợ = tổng `Order.total` − tổng `Payment.amount`. Doanh thu tính theo `Payment.paidAt`, chi phí theo `Expense.spentAt`.
- **Kiểm tra đăng nhập ở DAL, không ở layout.** Next render layout và page song song, nên chặn ở layout không ngăn dữ liệu của page lọt vào phản hồi. Mọi hàm trong `src/server/` phải gọi `verifySession()` trước tiên.
- Phần đọc cookie hoặc dữ liệu phải nằm trong `<Suspense>` (Cache Components bật mặc định). Hook `usePathname()` cũng vậy trên route động.
- Ô nhập trong form dùng `useActionState` nên là controlled: React 19 reset các ô không controlled sau mỗi lần submit, kể cả khi trả về lỗi.

## Integration test

```bash
docker exec thaisonart-db psql -U postgres -c "CREATE DATABASE thaisonart_test;"
T=postgresql://postgres:dev@localhost:5433/thaisonart_test
DATABASE_URL=$T DATABASE_URL_UNPOOLED=$T pnpm db:deploy
TEST_DATABASE_URL=$T pnpm test:int
```

Test gọi thẳng server action (tạo và sửa đơn, đổi trạng thái, thanh toán, chi phí, lưu bảng giá), dùng session giả (xem `test/int-setup.ts`).

## Deploy lên Vercel

1. Database Neon: project `billowing-frost-05168566`, đã liên kết bằng `neon init` (xem `neon.ts`). App dùng `DATABASE_URL` (pooled), migration và seed dùng `DATABASE_URL_UNPOOLED`.
2. Import repo vào Vercel và thêm các biến môi trường `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `AUTH_SECRET` (tích hợp Neon trên Vercel tự thêm hai biến database).
3. Đặt Build Command là `pnpm db:deploy && pnpm build` để migration chạy trước mỗi lần deploy.
4. Chạy seed một lần từ máy, trỏ tới database production: `DATABASE_URL_UNPOOLED=... SEED_ADMIN_USERNAME=... SEED_ADMIN_PASSWORD=... pnpm db:seed`.

### Việc làm khi deploy production: upload ảnh mẫu

Chưa làm, để tới lúc deploy vì cần Vercel Blob (chỉ có trên Vercel). Cột `Order.imageUrl` đã có sẵn trong schema, chỉ còn thiếu phần upload và hiển thị:

1. Trên Vercel, tạo một Blob store và gắn vào project. Vercel tự thêm biến `BLOB_READ_WRITE_TOKEN`; chạy `vercel env pull` để có biến này ở máy.
2. `pnpm add @vercel/blob`, rồi thêm ô chọn ảnh (cho phép chụp bằng camera điện thoại) vào form tạo và sửa đơn.
3. Upload thẳng từ trình duyệt lên Blob (`upload()` của `@vercel/blob/client`) qua một Route Handler dùng `handleUpload()`. Không gửi file qua server action: body của server action mặc định chỉ 1 MB, còn ảnh chụp điện thoại thường 2–5 MB. Trong `onBeforeGenerateToken` phải gọi `verifySession()`, chỉ cho `image/*` và đặt `maximumSizeInBytes` (ví dụ 10 MB). Upload xong mới lưu URL vào `Order.imageUrl`, qua server action có kiểm tra URL thuộc Blob store của mình.
4. Hiện ảnh ở trang chi tiết đơn (bấm để xem lớn), thêm hostname của Blob vào `images.remotePatterns` trong `next.config.ts` nếu dùng `next/image`.
5. Khi thay hoặc xoá ảnh, xoá luôn file cũ trên Blob (`del()`), để không tốn dung lượng.

good
