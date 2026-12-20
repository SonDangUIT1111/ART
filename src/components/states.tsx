import Link from "next/link";
import { ui } from "@/components/ui";

/** Full-width message used by the 404 and error pages. */
export function StatusScreen({
  tone = "neutral",
  code,
  title,
  children,
  actions,
}: {
  tone?: "neutral" | "error";
  code?: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-14 text-center md:py-24">
      <div
        className={`flex size-14 items-center justify-center rounded-2xl ${
          tone === "error" ? "bg-debt-soft text-debt" : "bg-accent-soft text-accent"
        }`}
      >
        {tone === "error" ? (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3 2.5 20h19L12 3Z" />
            <path d="M12 10v4.5M12 17.5h.01" />
          </svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5M8.5 11h5" />
          </svg>
        )}
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        {code && <span className="text-[13px] font-semibold tracking-wide text-subtle">{code}</span>}
        <h1 className="text-[22px] leading-tight font-bold tracking-tight">{title}</h1>
        {children && <div className="text-[15px] text-muted md:text-sm">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-2 pt-1">{actions}</div>}
    </div>
  );
}

export function NotFoundScreen({
  title = "Không tìm thấy trang",
  text = "Đường dẫn này không có hoặc đã bị đổi.",
  back = { href: "/", label: "Về tổng quan" },
}: {
  title?: string;
  text?: string;
  back?: { href: string; label: string };
}) {
  return (
    <StatusScreen
      code="404"
      title={title}
      actions={
        <Link href={back.href} className={ui.btnPrimary}>
          {back.label}
        </Link>
      }
    >
      {text}
    </StatusScreen>
  );
}

/* ---------- Loading skeletons ---------- */

function Bone({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-zinc-200/70 ${className}`} />;
}

function Header({ withEyebrow }: { withEyebrow?: boolean }) {
  return (
    <div className="flex flex-col gap-2 md:border-b md:border-line-soft md:pb-5">
      {withEyebrow && <Bone className="h-3.5 w-24" />}
      <Bone className="h-8 w-44" />
    </div>
  );
}

function Rows({ n }: { n: number }) {
  return (
    <div className={`${ui.card} divide-y divide-line-soft`}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Bone className="size-9 flex-none rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Bone className="h-3.5 w-2/5" />
            <Bone className="h-3 w-1/4" />
          </div>
          <Bone className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function Tiles({ n }: { n: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`${ui.card} flex flex-col gap-2.5 p-3.5 md:p-[18px]`}>
          <Bone className="h-3 w-16" />
          <Bone className="h-6 w-28" />
        </div>
      ))}
    </div>
  );
}

/**
 * Placeholder shown while a page's data loads. `header` adds a title bar for
 * pages whose title is inside the loading part.
 */
export function PageSkeleton({
  variant,
  header = false,
}: {
  variant: "list" | "dashboard" | "detail" | "form" | "stats" | "card";
  header?: boolean;
}) {
  return (
    <div role="status" aria-label="Đang tải" className="flex flex-col gap-4 md:gap-5">
      {header && <Header withEyebrow={variant === "dashboard" || variant === "detail"} />}
      {variant === "list" && (
        <>
          <div className="flex gap-2">
            <Bone className="h-9 w-24 rounded-full" />
            <Bone className="h-9 w-24 rounded-full" />
            <Bone className="h-9 w-24 rounded-full" />
          </div>
          <Rows n={6} />
        </>
      )}
      {variant === "dashboard" && (
        <>
          <Tiles n={4} />
          <Rows n={4} />
        </>
      )}
      {variant === "stats" && (
        <>
          <Tiles n={4} />
          <div className={`${ui.card} p-4`}>
            <Bone className="h-48 w-full md:h-64" />
          </div>
        </>
      )}
      {variant === "detail" && (
        <div className="grid gap-4 md:grid-cols-[1fr_340px] md:gap-6">
          <div className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
            <Bone className="h-10 w-full" />
            {Array.from({ length: 6 }, (_, i) => (
              <Bone key={i} className="h-4 w-full" />
            ))}
          </div>
          <div className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
            <Bone className="h-4 w-24" />
            <Bone className="h-8 w-40" />
            <Bone className="h-11 w-full" />
          </div>
        </div>
      )}
      {variant === "form" && (
        <div className="grid gap-4 md:grid-cols-[1fr_340px] md:gap-6">
          <div className={`${ui.card} flex flex-col gap-4 p-4 md:p-5`}>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <Bone className="h-3.5 w-24" />
                <Bone className="h-11 w-full md:h-10" />
              </div>
            ))}
          </div>
          <div className={`${ui.card} hidden flex-col gap-3 p-5 md:flex`}>
            <Bone className="h-4 w-24" />
            <Bone className="h-8 w-40" />
          </div>
        </div>
      )}
      {variant === "card" && (
        <div className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
          <Bone className="h-4 w-32" />
          <Bone className="h-3.5 w-48" />
        </div>
      )}
      <span className="sr-only">Đang tải…</span>
    </div>
  );
}
