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
- **Đọc dữ liệu qua cache, ghi thì xoá tag `shop`.** Mỗi hàm đọc trong `src/server/` gồm hai phần: hàm export gọi `verifySession()` rồi gọi hàm `read…` bên trong; hàm `read…` có `"use cache: remote"` và `shopCache()` (`src/server/cache.ts`), không được đọc cookie, header hay giờ hiện tại (truyền vào làm tham số, như tháng). Mọi server action ghi dữ liệu phải gọi `updateTag(SHOP_TAG)`. Trên Vercel, cache dùng chung giữa các instance (Runtime Cache).
- **Sửa database bằng tay** (SQL, `pnpm db:seed`) không xoá cache: trang có thể hiện dữ liệu cũ tới 1 ngày. Muốn thấy ngay thì làm một thao tác ghi bất kỳ trong app (ví dụ lưu bảng giá).
- **Server chạy ở Singapore** (`vercel.json`: `sin1`), cùng vùng với database Neon (`aws-ap-southeast-1`). Đổi vùng database thì đổi vùng này theo.
- **Cài lên màn hình chính (PWA):** `src/app/manifest.ts`, icon mặc định trong `public/` (`icon-*.png`, `icon.svg`, `apple-icon.png`). Không có service worker: Chrome không còn bắt buộc, và app luôn cần mạng. `viewportFit: "cover"` để `env(safe-area-inset-bottom)` có giá trị trên iPhone; phần nào dính đáy màn hình phải cộng khoảng này. Nút "Cài ứng dụng" ở trang Tài khoản.
- **Tên và logo tiệm** (trang Tài khoản → Thông tin tiệm) nằm ở bảng `ShopSettings` (một dòng, `id = 1`). `getBrand()` (`src/server/brand.ts`) là ngoại lệ duy nhất **không** gọi `verifySession()`: trang đăng nhập, manifest và tab trình duyệt cần nó trước khi đăng nhập, và nó không chứa gì riêng tư. Nó dùng `"use cache"` thường với tag riêng `brand` (không phải `shop`), nên logo nằm sẵn trong phần dựng trước của trang, không nhấp nháy khi tải.
  - Logo được cắt vuông và tạo đủ cỡ ngay trên trình duyệt (512, 192, maskable 512, 180 nền trắng cho iPhone, 64 cho tab), upload vào `branding/` trên Blob. Đổi hay bỏ logo thì file cũ bị xoá sau khi lưu. Job dọn ảnh thừa chỉ quét `orders/`, không đụng `branding/`.
  - Icon ngoài màn hình chính: Android tự cập nhật khi Chrome kiểm tra lại manifest (thường trong vòng một ngày); iPhone chỉ lấy icon lúc thêm, muốn đổi phải xoá app rồi thêm lại.
- Phần đọc cookie hoặc dữ liệu phải nằm trong `<Suspense>` (Cache Components bật mặc định). Hook `usePathname()` cũng vậy trên route động.
- Ô nhập trong form dùng `useActionState` nên là controlled: React 19 reset các ô không controlled sau mỗi lần submit, kể cả khi trả về lỗi.

## Sao lưu và khôi phục

Neon gói Free chỉ khôi phục được trong 6 giờ gần nhất. Vì vậy GitHub Actions ([.github/workflows/backup.yml](.github/workflows/backup.yml)) sao lưu database production mỗi đêm lúc 2 giờ (giờ Việt Nam), giữ 90 ngày.

- **Mỗi lần chạy:** `pg_dump` bằng role chỉ đọc `backup_reader`, khôi phục thử vào một Postgres 18 tạm và chạy [scripts/check-restore.sql](scripts/check-restore.sql), rồi mã hoá AES-256 bằng `gpg` và chỉ tải file đã mã hoá lên. Repo đang public, nên file chưa mã hoá không bao giờ được upload. Lỗi ở bước nào thì GitHub gửi email.
- **Secrets** (Settings → Secrets and variables → Actions): `BACKUP_DATABASE_URL` (role `backup_reader`, host không có `-pooler`, có `sslmode=verify-full&sslrootcert=system`) và `BACKUP_PASSPHRASE`. **Mất passphrase là mọi bản sao lưu vô dụng**: cất nó trong trình quản lý mật khẩu.
- **Chạy tay:** tab Actions → Backup database → Run workflow. Nên chạy trước khi làm thay đổi lớn.
- **Role `backup_reader`** chỉ có quyền SELECT (kể cả bảng tạo sau này, nhờ `ALTER DEFAULT PRIVILEGES` cho `neondb_owner`). Đổi mật khẩu: `ALTER ROLE backup_reader PASSWORD '...'` bằng tài khoản `neondb_owner`, rồi cập nhật secret.
- **GitHub tắt lịch chạy** của repo public sau 60 ngày không có commit nào (có email báo trước). Khi đó vào tab Actions bật lại.

**Khôi phục:**

1. Tab Actions → Backup database → chọn lần chạy → tải artifact (file zip), giải nén ra `thaisonart-….dump.gpg`.
2. Giải mã (cần `gpg`, ví dụ `brew install gnupg`): `gpg --decrypt --output backup.dump thaisonart-….dump.gpg`, nhập passphrase.
3. Tạo một nhánh Neon để thử trước, không đụng production: `neon branches create --name restore-check`, lấy link bằng `neon connection-string restore-check`.
4. Nạp bản sao lưu vào nhánh đó (cần `pg_restore` bản 18, ví dụ `brew install postgresql@18`):
   `pg_restore --clean --if-exists --no-owner --no-privileges --dbname="<link nhánh restore-check>" backup.dump`
5. Kiểm tra dữ liệu (ví dụ chạy app ở máy trỏ vào nhánh đó). Đúng rồi thì đưa production về bản này, giữ lại bản production hiện tại thành một nhánh để vẫn quay lại được: `neon branches restore production restore-check --preserve-under-name production-truoc-khoi-phuc`.
6. Ghi tay bất kỳ dữ liệu nào phát sinh sau thời điểm sao lưu; cache app tự làm mới sau thao tác ghi đầu tiên.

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

### Ảnh đơn hàng (Vercel Blob)

Mỗi đơn có hai loại ảnh, lưu trong bảng `OrderImage` (tối đa 10 ảnh mỗi loại):
- **Ảnh ghi chú** (`NOTE`): phác thảo, ảnh hiện trạng, ảnh khách gửi. Chỉ dùng trong tiệm.
- **Ảnh preview** (`PREVIEW`): bản thiết kế gửi khách duyệt. Trang chi tiết đơn có nút "Gửi khách": trên điện thoại mở bảng chia sẻ (Zalo, Messenger…) kèm ảnh; trên máy tính thì chép link.

File nằm trong một Blob store **public** của Vercel, dưới thư mục `orders/`. Link có đuôi ngẫu nhiên nên không đoán ra được, nhưng ai có link thì xem được ảnh đó.

- **Cần biến `BLOB_READ_WRITE_TOKEN`.** Trên Vercel, biến này tự có khi gắn Blob store vào project. Ở máy, tự chép giá trị vào `.env`. Thiếu biến này thì chọn ảnh sẽ báo "tải lên không được".
- **Luồng upload:** khi chọn, ảnh chỉ được thu nhỏ (tối đa 2000px, JPEG) và giữ trong trình duyệt, có nhãn "Chưa lưu". Lúc bấm Tạo đơn hoặc Lưu, form mới upload các ảnh chưa lưu: xin token ở `POST /api/upload` (phải đăng nhập, chỉ JPEG/PNG/WebP tối đa 10 MB, chỉ trong `orders/`), rồi upload thẳng lên Blob, sau đó mới gọi server action. File không đi qua server action (giới hạn 1 MB). Mỗi ảnh có hạn 60 giây; ảnh nào lỗi thì đơn chưa được lưu, bấm lưu lại chỉ upload các ảnh còn thiếu.
- **Lưu đơn:** form gửi danh sách URL theo thứ tự; server chỉ nhận URL https của Blob trong `orders/` (`isOrderImageUrl` trong `src/lib/blob.ts`).
- **Sửa đơn:** danh sách ảnh được thay toàn bộ; file không còn dùng bị xoá khỏi Blob sau khi lưu thành công. Xoá lỗi thì chỉ ghi log, không chặn việc sửa đơn.
- **File mồ côi:** chỉ còn khi ảnh đã upload xong nhưng lưu đơn bị từ chối (ví dụ nhập sai ô) và người dùng bỏ dở form. Chọn rồi bỏ ảnh, hay bỏ dở form trước khi bấm lưu, thì không có file nào lên Blob.
- **Dọn file mồ côi mỗi đêm:** Vercel Cron gọi `/api/cron/blob-cleanup` lúc 3 giờ sáng giờ Việt Nam ([vercel.json](vercel.json)). Nó xoá file trong `orders/` mà không đơn nào dùng **và** đã cũ hơn 24 giờ, tối đa 200 file mỗi lần ([blob-cleanup.ts](src/server/blob-cleanup.ts)). Database không có đơn nào thì nó không làm gì.
  - Cần biến `CRON_SECRET` trên Vercel (Production): một chuỗi ngẫu nhiên, ví dụ `openssl rand -hex 32`. Thiếu biến này thì route từ chối mọi request.
  - Chỉ bản deploy production mới xoá thật. Ở máy hay bản preview, route chỉ báo cáo (dry run), vì máy dùng chung Blob store với production nhưng database khác: nhìn từ database dev, mọi ảnh production đều trông như "không ai dùng".
  - Ngược lại, ảnh của đơn thử trên nhánh dev sẽ bị bản production dọn sau 24 giờ. Đơn thử vẫn còn, chỉ mất ảnh.
  - Chạy thử bằng tay: `curl -H "Authorization: Bearer $CRON_SECRET" "https://thaisonart.vercel.app/api/cron/blob-cleanup?dryRun=1"`. Kết quả ghi trong Logs của Vercel với tiền tố `[blob-cleanup]`.
