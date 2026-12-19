import Link from "next/link";

/** Shared class names for the v2 design. Kept as strings so server and client components can share them. */
export const ui = {
  btnPrimary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-semibold text-white hover:bg-accent-strong disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-muted md:h-10 md:rounded-[10px] md:text-sm",
  btnSecondary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-400 md:h-10 md:rounded-[10px] md:text-sm",
  btnDanger:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-debt-line bg-surface px-4 text-[15px] font-semibold text-debt hover:bg-debt-soft md:h-10 md:rounded-[10px] md:text-sm",
  input:
    "h-12 w-full rounded-xl border border-zinc-300 bg-surface px-3.5 text-base text-ink outline-accent placeholder:text-zinc-400 md:h-10 md:rounded-[10px] md:text-sm",
  label: "flex flex-col gap-1.5 text-sm font-medium",
  card: "rounded-[14px] border border-line bg-surface md:rounded-xl",
  cardTitle: "text-base font-semibold",
  link: "font-semibold text-accent hover:text-accent-strong",
  empty: "rounded-[14px] border border-dashed border-zinc-300 p-8 text-center text-sm text-muted",
};

export function PageHeader({
  title,
  eyebrow,
  back,
  actions,
}: {
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2 md:border-b md:border-line-soft md:pb-5">
      {back && (
        <Link
          href={back.href}
          className="-ml-1.5 inline-flex min-h-10 items-center gap-1 self-start px-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          {eyebrow && <span className="text-[13px] text-muted">{eyebrow}</span>}
          <h1 className="text-[26px] leading-tight font-bold tracking-tight">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function PlusIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ChevronRight({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/** Round "+" button above the phone tab bar. Hidden on desktop, where the header has the button. */
export function Fab({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="fixed right-4 bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-[18px] bg-accent text-white shadow-lg shadow-emerald-900/20 hover:bg-accent-strong md:hidden"
    >
      <PlusIcon size={24} />
    </Link>
  );
}

const AVATAR_TONES = [
  "bg-emerald-100 text-emerald-800",
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-green-100 text-green-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
];

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const pick = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
  return pick.map((w) => w[0]!.toUpperCase()).join("");
}

export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const tone = AVATAR_TONES[h % AVATAR_TONES.length];
  const box = size === "lg" ? "size-14 text-lg" : "size-9 text-xs";
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center rounded-full font-semibold ${box} ${tone}`}>
      {initials(name)}
    </span>
  );
}
