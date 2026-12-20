"use client";

import { useEffect } from "react";
import { StatusScreen } from "@/components/states";
import { ui } from "@/components/ui";

// Errors outside the app shell (login page, the shell's own layout).
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <StatusScreen
        tone="error"
        title="Có lỗi xảy ra"
        actions={
          <button type="button" onClick={() => retry()} className={ui.btnPrimary}>
            Thử lại
          </button>
        }
      >
        Ứng dụng chưa tải được. Kiểm tra mạng rồi bấm thử lại.
      </StatusScreen>
    </main>
  );
}
