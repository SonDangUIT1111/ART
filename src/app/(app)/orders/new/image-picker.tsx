"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { ORDER_IMAGES_MAX, ORDER_IMAGE_PREFIX } from "@/lib/blob";
import { ui } from "@/components/ui";

/** Longest edge after shrinking: sharp on a phone, small enough to load fast. */
const MAX_EDGE = 2000;
const JPEG_QUALITY = 0.85;
/**
 * The Blob client retries a failed upload for up to ~15 minutes. Give up much
 * sooner so a bad connection shows an error and the user can save again.
 */
const UPLOAD_TIMEOUT_MS = 60_000;

class PickError extends Error {}

/**
 * One image in the form. `url` is set once it is in Vercel Blob; until then
 * `file` holds the shrunk JPEG and `preview` a local object URL.
 */
type ImageItem = { id: string; url?: string; file?: Blob; preview: string };

export type ImageList = ReturnType<typeof useImageList>;

/**
 * The images of one kind while the order form is open. Picked photos are only
 * shrunk and kept in the browser; nothing reaches Blob until the form is saved
 * and calls uploadAll(). An image picked and removed again is never uploaded.
 */
export function useImageList(initialUrls: string[] = []) {
  const [items, setItems] = useState<ImageItem[]>(() =>
    initialUrls.map((url) => ({ id: url, url, preview: url })),
  );
  const [preparing, setPreparing] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // uploadAll runs from the submit action, so it reads the latest items here.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Object URLs hold the image in memory until revoked.
  const objectUrls = useRef(new Set<string>());
  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const room = ORDER_IMAGES_MAX - items.length - preparing;

  async function add(picked: File[]) {
    if (picked.length === 0) return;
    const images = picked.filter((f) => f.type.startsWith("image/"));
    const files = images.slice(0, Math.max(0, room));
    setError(
      images.length < picked.length
        ? "Chỉ nhận file ảnh, đã bỏ qua file khác."
        : images.length > files.length
          ? `Mỗi loại tối đa ${ORDER_IMAGES_MAX} ảnh, đã bỏ bớt ảnh thừa.`
          : null,
    );
    if (files.length === 0) return;

    setPreparing((n) => n + files.length);
    const results = await Promise.allSettled(files.map(shrink));
    const added: ImageItem[] = [];
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      const preview = URL.createObjectURL(r.value);
      objectUrls.current.add(preview);
      added.push({ id: crypto.randomUUID(), file: r.value, preview });
    }
    setItems((prev) => [...prev, ...added]);
    setPreparing((n) => n - files.length);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
    if (failed) {
      setError(failed.reason instanceof PickError ? failed.reason.message : "Có ảnh không xử lý được.");
    }
  }

  function remove(id: string) {
    const item = items.find((i) => i.id === id);
    if (item && !item.url) {
      URL.revokeObjectURL(item.preview);
      objectUrls.current.delete(item.preview);
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  /**
   * Uploads every image not yet in Blob and returns all URLs in order. Each
   * finished upload is remembered, so a retry after a failure (or after the
   * server rejects the form) only uploads what is still missing.
   */
  const uploadAll = useCallback(async (): Promise<string[]> => {
    const current = itemsRef.current;
    const results = await Promise.allSettled(
      current.map(async (item) => {
        if (item.url) return item.url;
        const blob = await withTimeout(UPLOAD_TIMEOUT_MS, (signal) =>
          upload(`${ORDER_IMAGE_PREFIX}anh.jpg`, item.file!, {
            access: "public",
            handleUploadUrl: "/api/upload",
            contentType: "image/jpeg",
            abortSignal: signal,
          }),
        );
        setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, url: blob.url, file: undefined } : i)));
        return blob.url;
      }),
    );
    const urls = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (urls.length < results.length) throw new Error("upload failed");
    return urls;
  }, []);

  return {
    items,
    room,
    preparing,
    error,
    add,
    remove,
    uploadAll,
    /** Images still only in the browser. */
    waiting: items.filter((i) => !i.url).length,
  };
}

/** Thumbnails, an add tile, drag and drop, and a camera-or-library choice on phones. */
export function ImagePicker({
  list,
  addLabel,
  error: fieldError,
  onChange,
}: {
  list: ImageList;
  addLabel: string;
  error?: string;
  /** Called when images are added or removed. */
  onChange?: () => void;
}) {
  const { items, room, preparing } = list;
  const [dragging, setDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  // dragenter/dragleave also fire when moving over child elements.
  const dragDepth = useRef(0);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);

  /** Phones get a choice of camera or library; computers go straight to files. */
  function onAdd() {
    if (window.matchMedia("(pointer: coarse)").matches) setMenuOpen(true);
    else inputRef.current?.click();
  }

  function choose(ref: React.RefObject<HTMLInputElement | null>) {
    setMenuOpen(false);
    ref.current?.click();
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    onChange?.();
    void list.add(picked);
  }

  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");

  function onDragEnter(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function onDragOver(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = room > 0 ? "copy" : "none";
  }

  function onDragLeave(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function onDrop(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    onChange?.();
    void list.add(Array.from(e.dataTransfer.files));
  }

  const shownError = list.error ?? fieldError;

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`relative flex flex-col gap-2 rounded-xl transition-colors ${
        dragging ? "bg-accent-soft outline-2 outline-offset-4 outline-accent outline-dashed" : ""
      }`}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-xl bg-accent-soft/90 text-sm font-semibold text-accent">
          {room > 0 ? "Thả ảnh vào đây" : `Đã đủ ${ORDER_IMAGES_MAX} ảnh`}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={onPick}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onPick}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-zinc-900/40" onClick={() => setMenuOpen(false)}>
          <div
            role="dialog"
            aria-label={addLabel}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full flex-col gap-2 rounded-t-2xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl"
          >
            <p className="pb-1 text-center text-sm font-semibold text-muted">{addLabel}</p>
            <button type="button" onClick={() => choose(cameraRef)} className={`${ui.btnPrimary} h-12 text-base`}>
              Chụp ảnh mới
            </button>
            <button type="button" onClick={() => choose(inputRef)} className={`${ui.btnSecondary} h-12 text-base`}>
              Chọn từ thư viện
            </button>
            <button type="button" onClick={() => setMenuOpen(false)} className="h-11 text-base font-semibold text-muted">
              Huỷ
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((item, i) => (
          <div key={item.id} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-zinc-50">
            <a href={item.preview} target="_blank" rel="noreferrer" className="block size-full">
              {/* Local previews (blob:) cannot go through next/image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.preview} alt={`Ảnh ${i + 1}`} className="size-full object-cover" />
            </a>
            {!item.url && (
              <span className="absolute bottom-1 left-1 rounded-full bg-zinc-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                Chưa lưu
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onChange?.();
                list.remove(item.id);
              }}
              aria-label={`Bỏ ảnh ${i + 1}`}
              className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-zinc-900/70 text-white hover:bg-zinc-900"
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        ))}

        {Array.from({ length: preparing }, (_, i) => (
          <div
            key={`preparing-${i}`}
            className="grid aspect-square place-items-center rounded-xl border border-line bg-zinc-50 text-xs text-muted"
          >
            <span className="animate-pulse">Đang xử lý…</span>
          </div>
        ))}

        {room > 0 && (
          <button
            type="button"
            onClick={onAdd}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-2 text-center transition-colors hover:border-accent hover:bg-accent-soft"
          >
            <svg viewBox="0 0 24 24" className="size-6 text-accent" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span className="text-xs leading-tight font-semibold text-accent">{addLabel}</span>
          </button>
        )}
      </div>

      {room > 0 && <p className="text-xs text-muted max-md:hidden">Hoặc kéo thả ảnh từ máy tính vào đây.</p>}

      {shownError && (
        <p role="alert" className="text-sm font-medium text-debt">
          {shownError}
        </p>
      )}
    </div>
  );
}

/**
 * Rejects after `ms` even while the Blob client is waiting between retries,
 * where its own abort signal is not checked, and cancels the upload.
 */
function withTimeout<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("upload timed out"));
    }, ms);
  });
  return Promise.race([run(controller.signal), timeout]).finally(() => clearTimeout(timer));
}

/** Re-encodes the photo as a JPEG no larger than MAX_EDGE on its longest side. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new PickError("Chỉ chọn được file ảnh.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PickError("Có ảnh không đọc được. Chọn ảnh JPG hoặc PNG.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PickError("Trình duyệt không xử lý được ảnh.");
  // JPEG has no transparency: put PNG logos on white instead of black.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new PickError("Không nén được ảnh."))),
      "image/jpeg",
      JPEG_QUALITY,
    ),
  );
}
