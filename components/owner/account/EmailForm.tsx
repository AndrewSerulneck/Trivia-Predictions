"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GENERIC_ERROR,
  inputClass,
  labelClass,
  readReply,
  saveClass,
  type Feedback,
  type OwnerAccount,
} from "@/components/owner/account/accountUi";
import { FeedbackNote } from "@/components/owner/account/FeedbackNote";
import { ownerAuthRecoveryPath } from "@/lib/ownerAuthCodes";

const INVALID_EMAIL_ERROR = "Enter a valid email address.";
const PASSWORD_REQUIRED_ERROR = "Enter your current password to change your email.";

const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const EmailForm = ({ onSaved }: { onSaved: (owner: OwnerAccount) => void }) => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextEmail = email.trim().toLowerCase();
    setFeedback(null);

    if (!isValidEmail(nextEmail)) {
      setFeedback({ kind: "error", text: INVALID_EMAIL_ERROR });
      return;
    }
    if (!password.trim()) {
      setFeedback({ kind: "error", text: PASSWORD_REQUIRED_ERROR });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/owner/account/email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, currentPassword: password }),
      });
      const { data, signedOut } = await readReply(response);
      if (signedOut) {
        router.push(ownerAuthRecoveryPath(data.code));
        return;
      }
      if (!response.ok || !data.ok || !data.owner) {
        setFeedback({ kind: "error", text: data.error ?? GENERIC_ERROR });
        return;
      }
      onSaved(data.owner);
      setEmail("");
      setPassword("");
      setFeedback({ kind: "success", text: "Saved." });
    } catch {
      setFeedback({ kind: "error", text: GENERIC_ERROR });
    } finally {
      setSaving(false);
    }
  };

  // noValidate: the page's own messages answer, the same on every browser.
  return (
    <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
      <label className="space-y-1.5">
        <span className={labelClass}>New email</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
          disabled={saving}
        />
      </label>
      <label className="space-y-1.5">
        <span className={labelClass}>Current password</span>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
          disabled={saving}
        />
      </label>
      <FeedbackNote feedback={feedback} />
      <button type="submit" disabled={saving} className={`${saveClass} self-start`}>
        {saving ? "Saving…" : "Save"}
      </button>
    </form>
  );
};
