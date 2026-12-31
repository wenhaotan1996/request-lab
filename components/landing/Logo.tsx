/** The app's mark and name. Colors follow the surrounding text, so it works on any ground. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-semibold ${className}`}>
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="currentColor" />
        <path d="M8 7h5a3 3 0 010 6H8m4 0l4 4" fill="none" stroke="var(--logo-cut, var(--bg))" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      Request Lab
    </span>
  );
}
