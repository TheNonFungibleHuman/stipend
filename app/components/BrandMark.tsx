/**
 * Stipend mark: a metered aperture cut into a vault coin.
 * Six radial blade marks around a two-ring coin, split by a vertical seam.
 * Drawn in currentColor so it inherits nav ink or accent ink on dark ground.
 */
export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <path d="M12 3v3.6" />
      <path d="M12 17.4v3.6" />
      <path d="M15.54 8.46 18.36 5.64" />
      <path d="M8.46 8.46 5.64 5.64" />
      <path d="M8.46 15.54 5.64 18.36" />
      <path d="M15.54 15.54 18.36 18.36" />
    </svg>
  );
}
