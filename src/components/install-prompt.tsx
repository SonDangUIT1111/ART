"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ui } from "@/components/ui";

/** Chrome's install event; not in the DOM typings. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/**
 * Chrome fires beforeinstallprompt once per page load, usually before the
 * account page is opened. Mounted in the root layout, this keeps the event so
 * the install button can use it later.
 */
export function InstallPromptCatcher() {
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      window.__installPrompt = e as InstallPromptEvent;
      notify();
    };
    const installed = () => {
      window.__installPrompt = null;
      notify();
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const standalone = window.matchMedia("(display-mode: standalone)");
  standalone.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    standalone.removeEventListener("change", listener);
  };
}

type Mode = "server" | "installed" | "prompt" | "ios" | "other";

function currentMode(): Mode {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return "installed";
  if (window.__installPrompt) return "prompt";
  // iPadOS reports itself as a Mac; touch support tells them apart.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}

/** How to put the app on the home screen, for the device in hand. */
export function InstallApp() {
  const mode = useSyncExternalStore<Mode>(subscribe, currentMode, () => "server");
  const [busy, setBusy] = useState(false);

  async function install() {
    const prompt = window.__installPrompt;
    if (!prompt) return;
    setBusy(true);
    await prompt.prompt();
    await prompt.userChoice;
    // A prompt can be used once; Chrome fires a new one if still installable.
    window.__installPrompt = null;
    notify();
    setBusy(false);
  }

  if (mode === "server") return null;

  return (
    <section className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
      <h2 className={ui.cardTitle}>Cài ứng dụng</h2>
      {mode === "installed" && (
        <p className="text-sm text-muted">Đang mở dạng ứng dụng trên màn hình chính.</p>
      )}
      {mode === "prompt" && (
        <>
          <p className="text-sm text-muted">Đặt ThaiSonArt lên màn hình chính, mở như một ứng dụng.</p>
          <button type="button" onClick={install} disabled={busy} className={`${ui.btnPrimary} md:w-fit`}>
            Cài ứng dụng
          </button>
        </>
      )}
      {mode === "ios" && (
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-zinc-700">
          <li>
            Mở trang này bằng <b>Safari</b>.
          </li>
          <li>
            Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên).
          </li>
          <li>
            Chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.
          </li>
        </ol>
      )}
      {mode === "other" && (
        <p className="text-sm text-zinc-700">
          Trên Chrome: mở menu <b>⋮</b> → <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>. Nếu
          không thấy, ứng dụng có thể đã được cài.
        </p>
      )}
    </section>
  );
}
