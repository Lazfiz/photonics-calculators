/** A drawn warning triangle in the text colour, in place of the ⚠️ emoji. Decorative: the text beside it says why. */
export default function WarningIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 align-[-0.125em] ${className}`}
    >
      <path d="M8 1.6 15 14.2H1Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="12.1" r="0.95" fill="currentColor" />
    </svg>
  );
}
