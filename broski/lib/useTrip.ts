"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserClient } from "./supabase/client";
import { clean } from "./engine";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES, DEMO_EXPENSES, TOUR_TRIP, TOUR_MEMBERS, TOUR_RESPONSES } from "./demo";
import type { Trip, Member, Response, Expense, TripDetails, Card, Answers, Peer } from "./types";

export type TripStore = {
  live: boolean;
  /** False until the live trip's members and answers have loaded once. */
  loaded?: boolean;
  trip: Trip;
  members: Member[];
  responses: Response[];
  expenses: Expense[];
  meId: string | null;
  peers: Peer[];
  saveAnswers: (a: Answers) => Promise<void>;
  addExpense: (e: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateDetails: (fn: (d: TripDetails) => TripDetails) => Promise<void>;
  updateCard: (memberId: string, card: Card) => Promise<void>;
  renameMember: (memberId: string, name: string) => Promise<void>;
  renameTrip: (name: string) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  /** The captain hands the captaincy to another rider. */
  handCaptain: (memberId: string) => Promise<void>;
  leaveTrip: () => Promise<void>;
  deleteTrip: () => Promise<void>;
  setTab: (tab: string) => void;
};

/* ---------------- Demo: everything stays in this browser tab ---------------- */
function useDemoTrip(tour = false): TripStore {
  // Preview only: ?as=m2 (see the trip as a rider), ?lock=1 (after the lock), ?fresh=1 (a new rider, survey first).
  const __q = typeof window !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  const __done = __q.get("done") ? { bookings: ["m1", "m2", "m3"].map((id, i) => ({ id: "f" + i, kind: "flight" as const, title: "Flight", status: "booked" as const, by: id, for: [id], price: 420, cur: "EUR", airport: "TRN", takeoff: "2027-02-20T06:10", land: "2027-02-20T09:40" }))
    .concat([{ id: "l1", kind: "lodging", title: "Chalet Le Ski", place: "Val Claret", status: "booked", by: "m1", price: 2400, cur: "EUR" } as any, { id: "c1", kind: "car", title: "Sixt, 7 seats", status: "booked", by: "m2", price: 390, cur: "EUR" } as any, { id: "p1", kind: "pass", title: "6-day passes", status: "booked", by: "m3", for: ["m1", "m2", "m3"], price: 990, cur: "EUR" } as any]) } : {};
  const __lock = __q.get("lock") ? { stage: "locked" as const, locked: "tignes-val-d-isere-fr", week: "2027-02-20", nights: 4, ...__done } : {};
  const [trip, setTrip] = useState<Trip>(tour ? TOUR_TRIP : { ...DEMO_TRIP, name: __q.get("fresh") ? "Max's ski trip" : DEMO_TRIP.name, details: { ...DEMO_TRIP.details, ...__lock } });
  const [members, setMembers] = useState<Member[]>(tour ? TOUR_MEMBERS : DEMO_MEMBERS);
  const [responses, setResponses] = useState<Response[]>(tour ? TOUR_RESPONSES : DEMO_RESPONSES.filter((r) => !(__q.get("fresh") && r.userId === (__q.get("as") || "m1"))));
  const [expenses, setExpenses] = useState<Expense[]>(DEMO_EXPENSES);
  const meId = __q.get("as") || "m1";
  return {
    live: false, loaded: true, trip, members, responses, expenses, meId,
    peers: [{ key: "me", name: tour ? "Omri" : "Max", me: true }],
    saveAnswers: async (a) => setResponses((rs) => [...rs.filter((r) => r.userId !== meId), { ...clean(a), userId: meId }]),
    addExpense: async (e) => setExpenses((xs) => [...xs, { ...e, id: "e" + Date.now(), createdAt: new Date().toISOString() }]),
    deleteExpense: async (id) => setExpenses((xs) => xs.filter((x) => x.id !== id)),
    updateDetails: async (fn) => setTrip((t) => ({ ...t, details: fn(t.details) })),
    updateCard: async (id, card) => setMembers((ms) => ms.map((m) => (m.id === id ? { ...m, card } : m))),
    renameMember: async (id, name) => { const n = name.trim().slice(0, 40); if (n) setMembers((ms) => ms.map((m) => (m.id === id ? { ...m, name: n } : m))); },
    renameTrip: async (name) => setTrip((t) => ({ ...t, name })),
    removeMember: async (mid) => { setMembers((ms) => ms.filter((m) => m.id !== mid)); setResponses((rs) => rs.filter((r) => r.userId !== mid)); },
    handCaptain: async (mid) => { setMembers((ms) => ms.map((m) => ({ ...m, role: m.id === mid ? "owner" : "member" }))); setTrip((t) => ({ ...t, ownerId: mid })); },
    leaveTrip: async () => {},
    deleteTrip: async () => {},
    setTab: () => {},
  };
}

/* ---------------- Live: Supabase tables + realtime ---------------- */
function useLiveTrip(initial: Trip, userId: string): TripStore {
  const sb = browserClient()!;
  const [trip, setTrip] = useState<Trip>(initial);
  const [members, setMembers] = useState<Member[]>([]);
  const [responses, setResponses] = useState<Response[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const channel = useRef<any>(null);
  const tabRef = useRef("survey");
  const id = initial.id;

  const load = useCallback(async () => {
    const [t, m, r, e] = await Promise.all([
      sb.from("trips").select("id,name,join_code,owner,details").eq("id", id).single(),
      sb.from("trip_members").select("user_id,display_name,role,card").eq("trip_id", id),
      sb.from("responses").select("user_id,data").eq("trip_id", id),
      sb.from("expenses").select("*").eq("trip_id", id).order("created_at"),
    ]);
    if (t.data) setTrip({ id: t.data.id, name: t.data.name, joinCode: t.data.join_code, ownerId: t.data.owner, details: t.data.details || {} });
    if (m.data) setMembers(m.data.map((x: any) => ({ id: x.user_id, name: x.display_name, role: x.role, card: x.card || {} })));
    if (r.data) setResponses(r.data.map((x: any) => ({ ...clean(x.data), userId: x.user_id })));
    if (e.data) setExpenses(e.data.map((x: any) => ({ id: x.id, what: x.what, amount: Number(x.amount), cur: x.cur, paidBy: x.paid_by, split: x.split, createdAt: x.created_at, kind: x.kind === "payment" ? "payment" : "expense" })));
    setLoaded(true);
  }, [id, sb]);

  useEffect(() => {
    load();
    const me = { name: "", tab: tabRef.current };
    const ch = sb.channel(`trip:${id}`, { config: { presence: { key: userId } } });
    ["trips", "trip_members", "responses", "expenses"].forEach((table) =>
      ch.on("postgres_changes", { event: "*", schema: "public", table, filter: table === "trips" ? `id=eq.${id}` : `trip_id=eq.${id}` }, () => load())
    );
    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState() as Record<string, any[]>;
      setPeers(Object.entries(st).map(([key, metas]) => ({ key, name: metas[0]?.name || "Rider", tab: metas[0]?.tab, me: key === userId })));
    });
    ch.subscribe(async (status: string) => {
      if (status === "SUBSCRIBED") {
        const { data } = await sb.from("trip_members").select("display_name").eq("trip_id", id).eq("user_id", userId).single();
        me.name = data?.display_name || "Rider";
        ch.track({ name: me.name, tab: tabRef.current });
      }
    });
    channel.current = ch;
    return () => { sb.removeChannel(ch); };
  }, [id, userId, sb, load]);

  return {
    live: true, loaded, trip, members, responses, expenses, meId: userId, peers,
    saveAnswers: async (a) => {
      const { error } = await sb.from("responses").upsert({ trip_id: id, user_id: userId, data: clean(a), updated_at: new Date().toISOString() });
      if (error) throw error; await load();
    },
    addExpense: async (e) => {
      const { error } = await sb.from("expenses").insert({ trip_id: id, what: e.what, amount: e.amount, cur: e.cur, paid_by: e.paidBy, split: e.split, kind: e.kind || "expense" });
      if (error) throw error; await load();
    },
    deleteExpense: async (eid) => { await sb.from("expenses").delete().eq("id", eid); await load(); },
    updateDetails: async (fn) => {
      const next = fn(trip.details); setTrip((t) => ({ ...t, details: next }));
      await sb.from("trips").update({ details: next }).eq("id", id);
    },
    updateCard: async (mid, card) => {
      setMembers((ms) => ms.map((m) => (m.id === mid ? { ...m, card } : m)));
      await sb.from("trip_members").update({ card }).eq("trip_id", id).eq("user_id", mid);
    },
    renameMember: async (mid, name) => {
      const n = name.trim().slice(0, 40); if (!n) return;
      setMembers((ms) => ms.map((m) => (m.id === mid ? { ...m, name: n } : m)));
      const { error } = await sb.from("trip_members").update({ display_name: n }).eq("trip_id", id).eq("user_id", mid);
      if (error) { await load(); throw error; }
    },
    renameTrip: async (name) => {
      const n = name.trim().slice(0, 80); if (!n) return;
      const { error } = await sb.from("trips").update({ name: n }).eq("id", id); if (error) throw error; await load();
    },
    removeMember: async (mid) => { const { error } = await sb.rpc("remove_member", { tid: id, uid: mid }); if (error) throw error; await load(); },
    handCaptain: async (mid) => { const { error } = await sb.rpc("hand_captain", { tid: id, uid: mid }); if (error) throw error; await load(); },
    leaveTrip: async () => { const { error } = await sb.rpc("leave_trip", { tid: id }); if (error) throw error; },
    deleteTrip: async () => {
      // Remove the portraits and photos you made for this trip first, while you can still list them.
      try {
        const { data: files } = await sb.storage.from("portraits").list(id, { limit: 1000 });
        if (files?.length) await sb.storage.from("portraits").remove(files.map((f: any) => `${id}/${f.name}`));
      } catch {}
      const { error } = await sb.from("trips").delete().eq("id", id); if (error) throw error;
    },
    setTab: (tab) => { tabRef.current = tab; channel.current?.track?.({ name: peers.find((p) => p.me)?.name || "Rider", tab }); },
  };
}

export function useTrip(opts: { mode: "demo"; tour?: boolean } | { mode: "live"; trip: Trip; userId: string }): TripStore {
  // Hooks must run unconditionally; the mode never changes for a mounted page.
  const isDemo = opts.mode === "demo";
  const demo = isDemo ? useDemoTrip(!!(opts as any).tour) : null; // eslint-disable-line react-hooks/rules-of-hooks
  const live = !isDemo ? useLiveTrip((opts as any).trip, (opts as any).userId) : null; // eslint-disable-line react-hooks/rules-of-hooks
  return useMemo(() => (demo || live)!, [demo, live]);
}
