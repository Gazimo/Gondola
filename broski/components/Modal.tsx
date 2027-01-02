"use client";
import { useEffect, useRef, useState } from "react";

// The app's own dialog, in its own look, instead of the browser's confirm/alert boxes.
export function Modal({ title, children, onClose, label }: { title: string; children: React.ReactNode; onClose: () => void; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    (box.current?.querySelector("[data-autofocus]") as HTMLElement | null)?.focus();
    return () => window.removeEventListener("keydown", k);
  }, []); // eslint-disable-line
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={label || title} ref={box} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export type Ask = { title: string; body?: React.ReactNode; yes: string; no?: string; danger?: boolean };

/** A promise-based confirm: `if (await ask({...})) doIt()`. Render `dialog` somewhere in the component. */
export function useConfirm(): [React.ReactNode, (a: Ask) => Promise<boolean>] {
  const [q, setQ] = useState<(Ask & { done: (v: boolean) => void }) | null>(null);
  const ask = (a: Ask) => new Promise<boolean>((done) => setQ({ ...a, done }));
  const end = (v: boolean) => { q?.done(v); setQ(null); };
  const dialog = q ? (
    <Modal title={q.title} onClose={() => end(false)}>
      {q.body && <div className="modal-b">{q.body}</div>}
      <div className="modal-a">
        <button type="button" className="btn ghost" onClick={() => end(false)}>{q.no || "Cancel"}</button>
        <button type="button" className={`btn${q.danger ? " danger-solid" : ""}`} data-autofocus onClick={() => end(true)}>{q.yes}</button>
      </div>
    </Modal>
  ) : null;
  return [dialog, ask];
}
