import type { Feedback } from "@/components/owner/account/accountUi";

const toneClass: Record<Feedback["kind"], string> = {
  success: "bg-ht-emerald-500/15 text-ht-emerald-300",
  error: "bg-ht-rose-500/15 text-ht-rose-300",
};

export const FeedbackNote = ({ feedback }: { feedback: Feedback | null }) =>
  feedback ? (
    <p role="status" className={`rounded-xl px-4 py-3 text-sm font-bold ${toneClass[feedback.kind]}`}>
      {feedback.text}
    </p>
  ) : null;
