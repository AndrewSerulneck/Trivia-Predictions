const DIGITS = "0123456789";

/** A number whose digits roll to their new value. Reduced motion: they jump. */
export const TvCsOdometer = ({ value, size, color }: { value: number; size: number; color: string }) => (
  <span className="inline-flex tabular-nums" style={{ fontSize: size, lineHeight: 1, fontWeight: 900, color }} aria-label={`${value}`}>
    {[...String(value)].map((digit, i, all) => (
      <span key={all.length - i} aria-hidden="true" className="inline-block overflow-hidden" style={{ height: "1em" }}>
        <span
          // A class, not a style: a style would beat the reduced-motion class.
          className="block [transition:transform_.9s_cubic-bezier(.16,1,.3,1)] motion-reduce:[transition:none]"
          style={{ transform: `translateY(${-Number(digit) * 10}%)` }}
        >
          {[...DIGITS].map((d) => (
            <span key={d} className="block" style={{ height: "1em", lineHeight: "1em" }}>
              {d}
            </span>
          ))}
        </span>
      </span>
    ))}
  </span>
);
