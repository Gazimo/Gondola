export type Ratings = Record<string, number>;

export type Card = {
  pos?: string;
  meta?: string;
  badges?: string[];
  r?: Ratings;
  avatar?: string;
};

export type Member = { id: string; name: string; role: string; card: Card };

export type Answers = {
  name: string;
  budget: number;
  skill: number;
  ride: string;
  offday: string;
  prio: Record<string, number>;
  weeks: string[];
  nights: number;
  lodging: string;
  novelty: string;
  vetoes: string[];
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
  locked?: string;
  history?: Record<string, string[]>;
  bookings?: Booking[];
};

export type Trip = { id: string; name: string; joinCode?: string; ownerId?: string; details: TripDetails };

export type Peer = { key: string; name: string; tab?: string; me?: boolean };
