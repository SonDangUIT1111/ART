"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StatusScreen } from "@/components/states";
import { ui } from "@/components/ui";

// Catches errors in any page inside the app shell; the sidebar and tab bar
// stay, so the user can still move to another page.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <StatusScreen
      tone="error"
      title="Có lỗi xảy ra"
      actions={
        <>
          <button type="button" onClick={() => retry()} className={ui.btnPrimary}>
            Thử lại
          </button>
          <Link href="/" className={ui.btnSecondary}>
            Về tổng quan
          </Link>
        </>
      }
    >
      <p>Trang này chưa tải được. Kiểm tra mạng rồi bấm thử lại, dữ liệu đã lưu không bị ảnh hưởng.</p>
      {digest && <p className="pt-2 text-xs text-subtle">Mã lỗi: {digest}</p>}
    </StatusScreen>
  );
}
