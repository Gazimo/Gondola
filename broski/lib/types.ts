export type Ratings = Record<string, number>;

export type Card = {
  pos?: string;
  portrait?: { background?: string; light?: string; gear?: string; kit?: string };
  meta?: string;
  badges?: string[];
  r?: Ratings;
  avatar?: string;
  flight?: { airport?: string; land?: string; takeoff?: string; note?: string };
};

export type Member = { id: string; name: string; role: string; card: Card };

export type Answers = {
  name: string;
  budget: number;
  skill: number;
  ride: string;
  gear: string;
  prio: Record<string, number>;
  weeks: string[];
  nights: number;
  lodging: string[];
  novelty: string;
  /** When this rider can go: date ranges [from, to] (YYYY-MM-DD) and whole months (YYYY-MM) where any dates work. */
  avail: { ranges: [string, string][]; months: string[] };
  /** Resorts this rider likes and dislikes (up to 5 each). Both move the resort in the crew's ranking. */
  likes: string[];
  dislikes?: string[];
  /** Older answers: a single veto, read as a dislike. */
  veto: string;
  /** Set after the lock: this rider can't make it. Holds the lock it's about ("resort|week"), so a new lock starts clean. */
  cantGo?: string;
};

export type Response = Answers & { userId: string };

export type Expense = {
  id: string;
  what: string;
  amount: number;
  cur: string;
  paidBy: string;
  split: string[];
  createdAt: string;
  kind?: "expense" | "payment";
};

export type Booking = {
  id: string;
  kind: "flight" | "car" | "lodging" | "pass" | "other";
  title: string;
  place?: string;
  when?: string;
  price?: number;
  cur?: string;
  url?: string;
  status: "booked" | "hold" | "option";
  notes?: string;
  removed?: boolean;
  /** Member who booked and paid. */
  by?: string;
  /** Members it covers. Empty or missing means the whole crew. */
  for?: string[];
  /** Confirmation number from the booking site. */
  ref?: string;
  /** Flights: arrival airport and times, so the flight is logged once and feeds both the arrivals and the costs. */
  airport?: string;
  land?: string;
  takeoff?: string;
};

export type TripDetails = {
  stage?: "survey" | "shortlist" | "locked";
  home?: string;
  weeks?: string[];
  /** When the trip could happen, set by the captain: whole months (YYYY-MM), or one date range. */
  window?: { months?: string[]; from?: string; to?: string };
  shortlist?: string[];
  vetoes?: Record<string, string>;
  locked?: string;
  week?: string;
  /** The captain named the trip during setup. */
  named?: boolean;
  /** Trip length in nights, fixed when the captain locks, so every screen shows the same dates. */
  nights?: number;
  history?: Record<string, string[]>;
  bookings?: Booking[];
  /** Parts of the trip the crew doesn't need (no car, passes bought on the spot, a place already sorted). */
  notNeeded?: ("lodging" | "car" | "pass")[];
  anthem?: string;
  crewKit?: string;
  poster?: string;
  travel?: { outLand?: string; backTakeoff?: string };
};

export type Trip = { id: string; name: string; joinCode?: string; ownerId?: string; details: TripDetails };

export type Peer = { key: string; name: string; tab?: string; me?: boolean };
