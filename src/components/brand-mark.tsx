export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#0C1117" />
      {/* Back sash (subtle slate) */}
      <path d="M11 8H16.5L25 28H19.5L11 8Z" fill="#64748B" />
      {/* Front tasuki sash (crisp white, diagonal relay motif) */}
      <path d="M21 8H27L15 28H9L21 8Z" fill="#FFFFFF" />
      {/* Relay baton / accent dot */}
      <circle cx="26.5" cy="24.5" r="2.2" fill="#38BDF8" />
    </svg>
  );
}
