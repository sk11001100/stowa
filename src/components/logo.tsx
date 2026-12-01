export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 2.5 20.5 7.25 12 12 3.5 7.25Z" fill="currentColor" />
      <path
        d="M3.5 7.25v9.5L12 21.5l8.5-4.75v-9.5M12 12v9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        opacity="0.55"
      />
    </svg>
  );
}
