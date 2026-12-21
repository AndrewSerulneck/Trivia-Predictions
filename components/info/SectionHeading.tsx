import type { ReactNode } from "react";

/** The page's only gradient: a few words in a heading (D6). */
export const GradientText = ({ children }: { children: ReactNode }) => (
  <span className="bg-gradient-to-br from-cyan-400 to-indigo-400 bg-clip-text text-transparent">{children}</span>
);

/** Every /info section opens the same way: small cyan eyebrow, one heading, optional line under it. */
export const SectionHeading = ({
  eyebrow,
  title,
  subtitle,
  centered = false,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  centered?: boolean;
}) => (
  <div className={`mb-10 sm:mb-12 ${centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}`}>
    <p className="mb-3 text-caption font-black uppercase tracking-widest text-cyan-400">{eyebrow}</p>
    <h2 className="text-3xl font-black leading-tight text-white sm:text-4xl">{title}</h2>
    {subtitle ? <p className="mt-4 text-lg leading-relaxed text-slate-400">{subtitle}</p> : null}
  </div>
);
