"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { BrandMark } from "@/components/brand-mark";
import { ui } from "@/components/ui";
import { BRAND_PREFIX, type Brand, type LogoSet } from "@/lib/brand";
import { updateBrandAction, type BrandState } from "./actions";

const UPLOAD_TIMEOUT_MS = 60_000;

/** A picked logo: the square master, cut in the browser, plus a preview URL. */
type Picked = { square: ImageBitmap; preview: string };
type LogoChoice = { kind: "keep" } | { kind: "default" } | { kind: "new"; picked: Picked };

export function BrandForm({ brand }: { brand: Brand }) {
  const [name, setName] = useState(brand.name);
  const [choice, setChoice] = useState<LogoChoice>({ kind: "keep" });
  const [pickError, setPickError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Free the preview's object URL when it is replaced or the form unmounts.
  const previewUrl = choice.kind === "new" ? choice.picked.preview : null;
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const [state, action, pending] = useActionState<BrandState, FormData>(async (prev, formData) => {
    if (choice.kind === "new") {
      setUploading(true);
      try {
        formData.set("logo", JSON.stringify(await uploadLogo(choice.picked.square)));
      } catch {
        return { error: "Logo tải lên không được. Kiểm tra mạng rồi bấm lưu lại." };
      } finally {
        setUploading(false);
      }
    } else {
      formData.set("logo", choice.kind);
    }
    const result = await updateBrandAction(prev, formData);
    if (result?.ok) setChoice({ kind: "keep" });
    return result;
  }, null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPickError(null);
    try {
      const square = await cropSquare(file);
      const preview = URL.createObjectURL(await toBlob(drawOn(square, 192, false), "image/png"));
      setChoice({ kind: "new", picked: { square, preview } });
    } catch (err) {
      setPickError(err instanceof Error ? err.message : "Ảnh không đọc được.");
    }
  }

  const shown: Pick<Brand, "name" | "logo"> =
    choice.kind === "new"
      ? { name, logo: { icon192: choice.picked.preview } as LogoSet }
      : choice.kind === "default"
        ? { name, logo: null }
        : { name, logo: brand.logo };
  const usingImage = shown.logo !== null;
  const busy = pending || uploading;

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Logo</span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-end gap-3">
            <div className="flex flex-col items-center gap-1">
              <BrandMark brand={shown} size={64} />
              <span className="text-[11px] text-subtle">iPhone</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              {/* Android may cut the icon to a circle: show what survives. */}
              <div className="overflow-hidden rounded-full">
                <BrandMark brand={shown} size={64} />
              </div>
              <span className="text-[11px] text-subtle">Android</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className={`${ui.btnSecondary} h-10 text-sm`}>
              {usingImage ? "Đổi logo" : "Chọn logo"}
            </button>
            {usingImage && (
              <button
                type="button"
                onClick={() => setChoice({ kind: "default" })}
                className="inline-flex h-10 items-center px-2 text-sm font-semibold text-muted hover:text-ink"
              >
                Dùng logo mặc định
              </button>
            )}
            {choice.kind !== "keep" && (
              <button
                type="button"
                onClick={() => setChoice({ kind: "keep" })}
                className="inline-flex h-10 items-center px-2 text-sm font-semibold text-muted hover:text-ink"
              >
                Huỷ đổi logo
              </button>
            )}
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onPick} />
        <p className="text-[13px] text-muted">
          Ảnh vuông, rõ nét, phần chính nằm giữa. Ảnh không vuông sẽ được cắt lấy phần giữa.
        </p>
        {pickError && <p className="text-[13px] text-debt">{pickError}</p>}
        {choice.kind !== "keep" && (
          <p className="text-[13px] font-medium text-accent">Chưa lưu: bấm “Lưu thông tin tiệm” để áp dụng.</p>
        )}
      </div>

      <label className={ui.label}>
        Tên tiệm
        <input
          name="name"
          required
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={ui.input}
          aria-invalid={!!state?.fieldErrors?.name}
        />
        {state?.fieldErrors?.name && <span className="text-[13px] font-normal text-debt">{state.fieldErrors.name}</span>}
      </label>
      <label className={ui.label}>
        Dòng mô tả
        <input name="tagline" maxLength={60} defaultValue={brand.tagline} placeholder="Ví dụ: Tiệm bảng hiệu" className={ui.input} />
        <span className="text-[13px] font-normal text-muted">Hiện dưới tên tiệm ở thanh bên. Để trống nếu không cần.</span>
      </label>

      {state?.error && (
        <p role="alert" className="rounded-[10px] bg-debt-soft px-3 py-2.5 text-[13px] text-red-800">
          {state.error}
        </p>
      )}
      {state?.ok && !busy && choice.kind === "keep" && (
        <p role="status" className="rounded-[10px] bg-paid-soft px-3 py-2.5 text-[13px] font-medium text-green-800">
          Đã lưu. Icon ngoài màn hình chính: Android tự cập nhật sau ít lâu, iPhone cần xoá app rồi thêm lại.
        </p>
      )}

      <button type="submit" disabled={busy} className={`${ui.btnPrimary} md:self-start`}>
        {uploading ? "Đang tải logo lên…" : pending ? "Đang lưu…" : "Lưu thông tin tiệm"}
      </button>
    </form>
  );
}

/* ---------- Making the icon files in the browser ---------- */

const MASTER = 512;

/** Reads the picked file and cuts the centred square, at most 512 px. */
async function cropSquare(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith("image/")) throw new Error("Chỉ chọn được file ảnh.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Ảnh không đọc được. Chọn ảnh PNG hoặc JPG.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(MASTER, side);
  const square = await createImageBitmap(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    { resizeWidth: out, resizeHeight: out, resizeQuality: "high" },
  );
  bitmap.close();
  return square;
}

/**
 * Draws the square at `size` px. `solid` puts it on white (iPhone shows
 * transparency as black); `inset` shrinks it into Android's safe circle.
 */
function drawOn(square: ImageBitmap, size: number, solid: boolean, inset = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không xử lý được ảnh.");
  if (solid) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
  }
  ctx.imageSmoothingQuality = "high";
  const s = size * inset;
  ctx.drawImage(square, (size - s) / 2, (size - s) / 2, s, s);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Không tạo được ảnh."))), type),
  );
}

async function uploadLogo(square: ImageBitmap): Promise<LogoSet> {
  const files: Record<keyof LogoSet, HTMLCanvasElement> = {
    icon512: drawOn(square, 512, false),
    icon192: drawOn(square, 192, false),
    // Android's maskable icons keep only the centre circle (80%).
    maskable512: drawOn(square, 512, true, 0.8),
    apple180: drawOn(square, 180, true),
    favicon: drawOn(square, 64, false),
  };
  const entries = await Promise.all(
    (Object.keys(files) as (keyof LogoSet)[]).map(async (key) => {
      const blob = await toBlob(files[key], "image/png");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
      try {
        const res = await upload(`${BRAND_PREFIX}logo-${key}.png`, blob, {
          access: "public",
          handleUploadUrl: "/api/upload",
          contentType: "image/png",
          abortSignal: controller.signal,
        });
        return [key, res.url] as const;
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return Object.fromEntries(entries) as LogoSet;
}
