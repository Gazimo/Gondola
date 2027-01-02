"use client";
import Icon from "./Icon";
import { useState } from "react";
import { Modal } from "./Modal";
import { track } from "@/lib/track";
import type { TripStore } from "@/lib/useTrip";

// Inviting works at every step: one button in the trip's top bar (and on the Crew tab) opens this.
export function InviteSheet({ store, url, onClose }: { store: TripStore; url: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const locked = !!store.trip.details.locked;
  const text = locked
    ? `Ski trip "${store.trip.name}" is on. Join the crew on Gondola and book your flight: ${url}`
    : `Ski trip "${store.trip.name}": join the crew and answer the 2-minute survey so we can pick a resort: ${url}`;
  const copy = async () => {
    track("invite_copied", { crew: store.members.length });
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  return (
    <Modal title="Invite the crew" onClose={onClose}>
      <div className="invite2">
        {url ? <a className="btn wa" data-autofocus href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("invite_whatsapp", { crew: store.members.length })}>Invite on WhatsApp</a>
          : <p className="hint">The invite link shows up once the trip is saved.</p>}
        {url && <div className="linkbox">
          <input className="inv-link" readOnly value={url.replace(/^https?:\/\//, "")} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        </div>}
        <ul className="wholist slim">
          {store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}{m.role === "owner" ? " · captain" : ""}</span><span className="tag ok">Joined</span></li>)}
        </ul>
        <p className="hint">Anyone with the link sees the trip first and joins with their Google account or email.</p>
      </div>
    </Modal>
  );
}
