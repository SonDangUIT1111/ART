import { brandInitials, type Brand } from "@/lib/brand";

/**
 * The shop's logo: the uploaded image, or the default green square with the
 * name's initials. `inverted` is the white version for the green login panel.
 */
export function BrandMark({
  brand,
  size = 34,
  inverted = false,
}: {
  brand: Pick<Brand, "name" | "logo">;
  size?: number;
  inverted?: boolean;
}) {
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.26) };
  if (brand.logo) {
    return (
      // A plain img: the file is already sized for icons, no optimisation needed.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={brand.logo.icon192} alt="" style={style} className="flex-none bg-surface object-cover" />
    );
  }
  return (
    <div
      aria-hidden="true"
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className={`flex flex-none items-center justify-center font-bold tracking-tight ${
        inverted ? "bg-surface text-accent" : "bg-accent text-white"
      }`}
    >
      {brandInitials(brand.name)}
    </div>
  );
}
