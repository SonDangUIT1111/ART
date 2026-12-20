"use client";

import { useEffect } from "react";
import "./globals.css";

// Last resort when the root layout itself fails. It renders its own document,
// so it cannot rely on the layout's font; system fonts are fine here.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="vi">
      <body className="flex min-h-dvh items-center justify-center bg-canvas p-6 font-sans text-ink">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <h1 className="text-[22px] font-bold tracking-tight">Có lỗi xảy ra</h1>
          <p className="text-[15px] text-muted">Ứng dụng chưa mở được. Kiểm tra mạng rồi bấm thử lại.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-1 h-11 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white"
          >
            Thử lại
          </button>
        </div>
      </body>
    </html>
  );
}
