import { APP_NAME, BRAND_LOGO } from "@/lib/config";

/** The client's logo, or the first letter of the app's name in a blue square. */
export function AppLogo({ size }: { size: "sm" | "lg" }) {
  const box = size === "sm" ? "size-8" : "size-14";
  if (BRAND_LOGO) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={BRAND_LOGO} alt="" className={`${box} shrink-0 object-contain`} />;
  }
  return (
    <span
      className={`grid ${box} shrink-0 place-items-center bg-primary font-bold text-primary-ink ${
        size === "sm" ? "rounded-lg text-sm" : "rounded-2xl text-2xl"
      }`}
    >
      {APP_NAME.slice(0, 1)}
    </span>
  );
}
