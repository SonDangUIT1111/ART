"use client";

import { useState } from "react";
import { ui } from "@/components/ui";

/**
 * Sends the preview images to the customer. On a phone this opens the share
 * sheet (Zalo, Messenger…) with the images themselves; elsewhere it falls back
 * to sharing or copying the links.
 */
export function SharePreviews({ urls, code }: { urls: string[]; code: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    setStatus(null);
    const title = `Mẫu thiết kế ${code}`;
    try {
      const files = await asFiles(urls, code);
      if (files && navigator.canShare?.({ files })) {
        await navigator.share({ files, title });
        return;
      }
      const text = urls.join("\n");
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus("Đã chép link ảnh, dán vào tin nhắn gửi khách.");
    } catch (error) {
      // Closing the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("Không gửi được. Mở ảnh rồi chia sẻ từng ảnh.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" onClick={share} disabled={busy} className={`${ui.btnSecondary} h-9 px-3 text-sm`}>
        {busy ? "Đang chuẩn bị…" : "Gửi khách"}
      </button>
      {status && (
        <p role="status" className="text-xs text-muted">
          {status}
        </p>
      )}
    </div>
  );
}

async function asFiles(urls: string[], code: string): Promise<File[] | null> {
  if (!navigator.canShare) return null;
  try {
    return await Promise.all(
      urls.map(async (url, i) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        return new File([blob], `${code}-mau-${i + 1}.jpg`, { type: blob.type || "image/jpeg" });
      }),
    );
  } catch {
    return null;
  }
}
