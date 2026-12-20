import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/states";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

// URLs that match no route land here, outside the app shell.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <NotFoundScreen />
    </main>
  );
}
