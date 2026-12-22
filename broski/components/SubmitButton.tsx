"use client";
import { useFormStatus } from "react-dom";

// A submit button that shows the form is working, so Enter or a tap never looks ignored.
export default function SubmitButton({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn" type="submit" disabled={pending} aria-busy={pending}>
      {pending ? busy : label}
    </button>
  );
}
