export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="#top"
      className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
      aria-label="NEXORA AI home"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 42 42"
        className="size-10 shrink-0"
        fill="none"
      >
        <defs>
          <linearGradient id="nexora-mark" x1="5" y1="4" x2="37" y2="39">
            <stop stopColor="#9b7bff" />
            <stop offset="1" stopColor="#42e8dc" />
          </linearGradient>
        </defs>
        <path
          d="M21 3.5 37.5 13v16L21 38.5 4.5 29V13L21 3.5Z"
          stroke="url(#nexora-mark)"
          strokeWidth="2"
        />
        <path
          d="M13 28V14l16 14V14"
          stroke="url(#nexora-mark)"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        />
      </svg>
      {!compact && (
        <span className="text-[0.98rem] font-semibold tracking-[0.16em] text-white">
          NEXORA<span className="text-cyan-300"> AI</span>
        </span>
      )}
    </a>
  );
}
