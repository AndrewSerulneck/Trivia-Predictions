import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";

// One line of the Account Settings list. `!` beats app/globals.css's bare-button border, radius and
// weight; the height and layout sit on the child so the small-phone button rule can't shrink them.
const hitClass = "block w-full !rounded-none !border-0 text-left [&:not(:disabled)]:!px-0";
const lineClass = "flex min-h-14 items-center gap-3";
const nameClass = "shrink-0 text-base font-black text-ht-primary";
const iconClass = "h-5 w-5 shrink-0 text-ht-muted";

export const AccountRow = ({
  label,
  value,
  open,
  onToggle,
  children,
}: {
  label: string;
  value?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => {
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={onToggle} className={hitClass}>
        <span className={lineClass}>
          <span className={nameClass}>{label}</span>
          <span className="min-w-0 flex-1 truncate text-right text-sm font-semibold text-ht-muted">{value}</span>
          <Chevron className={iconClass} aria-hidden />
        </span>
      </button>
      {/* Unmounted when closed, so typed passwords and messages are gone. */}
      {open ? <div className="pb-4">{children}</div> : null}
    </div>
  );
};

export const AccountLinkRow = ({ label, href }: { label: string; href: string }) => (
  <Link href={href} className={`${lineClass} w-full`}>
    <span className={`${nameClass} flex-1`}>{label}</span>
    <ChevronRight className={iconClass} aria-hidden />
  </Link>
);
