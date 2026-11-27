export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="3" y="9" width="20" height="16" rx="3" fill="var(--color-accent-2)" transform="rotate(-8 13 17)" />
      <rect x="9" y="7" width="20" height="16" rx="3" fill="var(--color-primary)" />
      <path d="M15 12l6 3-6 3z" fill="var(--color-primary-foreground)" />
    </svg>
  );
}
