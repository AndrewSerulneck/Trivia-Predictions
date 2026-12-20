/** One player, head and shoulders. Coloured by a `fill-…` class. */
export const Person = ({ className = "h-7 w-5" }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 20 28" className={`shrink-0 ${className}`}>
    <circle cx="10" cy="7" r="6" />
    <path d="M1 28v-6c0-5 4-8 9-8s9 3 9 8v6z" />
  </svg>
);
