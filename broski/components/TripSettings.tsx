"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import type { TripStore } from "@/lib/useTrip";

// Who has answered, and a ready-made WhatsApp message for the stage the trip is in.
export function Progress({ store, inviteUrl }: { store: TripStore; inviteUrl: string }) {
  const d = store.trip.details;
  const answered = new Set(store.responses.map((r) => r.userId));
  const waiting = store.members.filter((m) => !answered.has(m.id));
  const stage = d.locked ? "locked" : d.stage === "shortlist" ? "shortlist" : "survey";
  const vetoed = new Set(Object.keys(d.vetoes || {}).filter((k) => (d.vetoes as any)[k]));
  const text =
    stage === "survey" ? `Ski trip "${store.trip.name}": answer the 2-minute survey so we can pick a resort 🏂 ${inviteUrl}`
    : stage === "shortlist" ? `Ski trip "${store.trip.name}": the shortlist is ready. Everyone gets one veto ⛷️ ${inviteUrl}`
    : `Ski trip "${store.trip.name}" is locked in! Check flights and lodging 🎿 ${inviteUrl}`;
  const pending = stage === "survey" ? waiting : stage === "shortlist" ? store.members.filter((m) => !vetoed.has(m.id)) : [];
  if (!store.live || !store.members.length) return null;
  return (
    <div className="progress">
      <span>
        {stage === "survey" && <><b>{store.members.length - waiting.length} of {store.members.length}</b> answered the survey</>}
        {stage === "shortlist" && <><b>{vetoed.size} of {store.members.length}</b> used their veto</>}
        {stage === "locked" && <b>Resort locked</b>}
        {pending.length > 0 && <span className="hint"> · waiting on {pending.map((m) => m.name).join(", ")}</span>}
      </span>
      <a className="btn ghost small" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Nudge on WhatsApp</a>
    </div>
  );
}

// Trip and account settings: rename, remove riders, leave or delete the trip; add an email or sign out.
export default function TripSettings({ store }: { store: TripStore }) {
  const sb = browserClient();
  const isOwner = store.members.find((m) => m.id === store.meId)?.role === "owner";
  const [name, setName] = useState(store.trip.name);
  const [user, setUser] = useState<{ email?: string; anon: boolean } | null>(null);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { setName(store.trip.name); }, [store.trip.name]);
  useEffect(() => { sb?.auth.getUser().then(({ data }) => data.user && setUser({ email: data.user.email || undefined, anon: !!(data.user as any).is_anonymous })); }, [sb]);
  if (!store.live) return null;
  const act = async (fn: () => Promise<void>, ok: string) => { setMsg(""); try { await fn(); setMsg(ok); } catch (e: any) { setMsg(e?.message || "That didn't work. Try again."); } };

  const addEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !/^\S+@\S+\.\S+$/.test(email)) return;
    const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(location.pathname)}` });
    setMsg(error ? (/rate|limit/i.test(error.message) ? "Too many emails right now. Try again later." : error.message) : `Check ${email} and tap the link. After that, sign in with that email on any device.`);
  };
  const signOut = async () => {
    if (user?.anon && !confirm("You signed in with just a name, so signing out loses your place in this trip unless you add an email first. Sign out anyway?")) return;
    await sb?.auth.signOut(); location.href = "/";
  };

  return (
    <details className="panel settings">
      <summary><b>Trip & account</b></summary>
      {isOwner ? (
        <>
          <form className="row" onSubmit={(e) => { e.preventDefault(); act(() => store.renameTrip(name), "Renamed."); }}>
            <label className="fld" style={{ flex: 1 }}><span>Trip name</span><input className="field" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
            <button className="btn ghost small" type="submit" disabled={!name.trim() || name === store.trip.name}>Rename</button>
          </form>
          <div className="fld"><span>Riders</span>
            {store.members.map((m) => (
              <div className="xrow" key={m.id}><span>{m.name}{m.role === "owner" ? " (organizer)" : ""}{m.id === store.meId ? " · you" : ""}</span><span />
                {m.id !== store.meId ? <button type="button" aria-label={`Remove ${m.name}`} onClick={() => confirm(`Remove ${m.name} from the trip? Their survey answers go too.`) && act(() => store.removeMember(m.id), `${m.name} removed.`)}>Remove</button> : <span />}
              </div>
            ))}
          </div>
          <button className="btn ghost small danger" type="button" onClick={() => confirm(`Delete "${store.trip.name}" for everyone? This can't be undone.`) && act(async () => { await store.deleteTrip(); location.href = "/"; }, "Deleted.")}>Delete trip</button>
        </>
      ) : (
        <button className="btn ghost small danger" type="button" onClick={() => confirm("Leave this trip? Your survey answers go too.") && act(async () => { await store.leaveTrip(); location.href = "/"; }, "Left.")}>Leave trip</button>
      )}
      <div className="fld"><span>Your account</span>
        <div className="hint">{user?.anon ? "You joined with just your name, so you're signed in on this device only." : user?.email ? `Signed in as ${user.email}. Use this email to sign in on any device.` : ""}</div>
      </div>
      {user?.anon && (
        <form className="row" onSubmit={addEmail}>
          <input className="field" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1 }} />
          <button className="btn ghost small" type="submit" disabled={!email}>Use on other devices</button>
        </form>
      )}
      <button className="btn ghost small" type="button" onClick={signOut}>Sign out</button>
      {msg && <div className="hint" role="status">{msg}</div>}
    </details>
  );
}
