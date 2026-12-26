"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GENERIC_ERROR,
  inputClass,
  labelClass,
  openFormClass,
  readReply,
  saveClass,
  textLinkClass,
  type Feedback,
} from "@/components/owner/account/accountUi";
import { FeedbackNote } from "@/components/owner/account/FeedbackNote";
import { ownerAuthRecoveryPath } from "@/lib/ownerAuthCodes";

const PASSWORD_REQUIRED_ERROR = "Enter your current password to change your password.";
const SHORT_PASSWORD_ERROR = "Password must be at least 8 characters.";
const PASSWORD_MISMATCH_ERROR = "Passwords do not match.";
const RESET_EMAIL_SUCCESS = "Password reset email sent. Check your inbox.";
const RESET_EMAIL_ERROR = "We couldn't send that email right now. Please try again.";
const MIN_PASSWORD_LENGTH = 8;

// The form opens only from its button, so opening the Password row never looks like a change in progress.
export const PasswordForm = () => {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [sending, setSending] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<Feedback | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    if (!current.trim()) {
      setFeedback({ kind: "error", text: PASSWORD_REQUIRED_ERROR });
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setFeedback({ kind: "error", text: SHORT_PASSWORD_ERROR });
      return;
    }
    if (next !== confirm) {
      setFeedback({ kind: "error", text: PASSWORD_MISMATCH_ERROR });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/owner/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const { data, signedOut } = await readReply(response);
      if (signedOut) {
        router.push(ownerAuthRecoveryPath(data.code));
        return;
      }
      if (!response.ok || !data.ok) {
        setFeedback({ kind: "error", text: data.error ?? GENERIC_ERROR });
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setEditing(false);
      setFeedback({ kind: "success", text: "Saved." });
    } catch {
      setFeedback({ kind: "error", text: GENERIC_ERROR });
    } finally {
      setSaving(false);
    }
  };

  const sendResetEmail = async () => {
    setResetFeedback(null);
    setSending(true);
    try {
      const response = await fetch("/api/owner/account/password-reset-email", { method: "POST" });
      const { data, signedOut } = await readReply(response);
      if (signedOut) {
        router.push(ownerAuthRecoveryPath(data.code));
        return;
      }
      setResetFeedback(
        response.ok && data.ok
          ? { kind: "success", text: RESET_EMAIL_SUCCESS }
          : { kind: "error", text: data.error ?? RESET_EMAIL_ERROR }
      );
    } catch {
      setResetFeedback({ kind: "error", text: RESET_EMAIL_ERROR });
    } finally {
      setSending(false);
    }
  };

  const field = (label: string, value: string, set: (value: string) => void, autoComplete: string) => (
    <label className="space-y-1.5">
      <span className={labelClass}>{label}</span>
      <input
        type="password"
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => set(event.target.value)}
        className={inputClass}
        disabled={saving}
      />
    </label>
  );

  if (!editing) {
    return (
      <div className="flex flex-col gap-3">
        <FeedbackNote feedback={feedback} />
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setEditing(true);
          }}
          className={openFormClass}
        >
          Change password
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
        {field("Current password", current, setCurrent, "current-password")}
        {field("New password", next, setNext, "new-password")}
        {field("Confirm new password", confirm, setConfirm, "new-password")}
        <FeedbackNote feedback={feedback} />
        <button type="submit" disabled={saving} className={`${saveClass} self-start`}>
          {saving ? "Saving…" : "Save"}
        </button>
      </form>
      <button type="button" onClick={() => void sendResetEmail()} disabled={sending} className={textLinkClass}>
        {sending ? "Sending…" : "Email me a reset link"}
      </button>
      <FeedbackNote feedback={resetFeedback} />
    </div>
  );
};
