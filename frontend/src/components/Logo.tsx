export default function Logo({ className }: { className?: string }) {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 30 30"
      role="img"
      aria-label="Accountable"
      className={className}
    >
      <rect width="30" height="30" rx="9" className="fill-midnight" />
      <path
        d="M8 15.5l4.8 5L22 10"
        fill="none"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-green"
      />
    </svg>
  )
}
