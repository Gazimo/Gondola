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
  lodging: string;
  novelty: string;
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
  kind: "flight" | "car" | "lodging";
  title: string;
  place?: string;
  when?: string;
  price?: number;
  cur?: string;
  url?: string;
  status: "booked" | "hold" | "option";
  notes?: string;
  removed?: boolean;
};

export type TripDetails = {
  stage?: "survey" | "shortlist" | "locked";
  home?: string;
  weeks?: string[];
  shortlist?: string[];
  vetoes?: Record<string, string>;
  /** Each rider's thumbs-up, up to two resort ids. */
  votes?: Record<string, string[]>;
  /** Resorts a rider asked to add to the vote: resort id to the rider who suggested it. */
  suggested?: Record<string, string>;
  locked?: string;
  week?: string;
  history?: Record<string, string[]>;
  bookings?: Booking[];
  anthem?: string;
  crewKit?: string;
  poster?: string;
  travel?: { outLand?: string; backTakeoff?: string };
};

export type Trip = { id: string; name: string; joinCode?: string; ownerId?: string; details: TripDetails };

export type Peer = { key: string; name: string; tab?: string; me?: boolean };
