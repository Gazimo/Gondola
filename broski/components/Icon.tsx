import {
  Plane, House, Hotel, Bath, Car, Ticket, Receipt, Wallet, Banknote, Coins, CalendarDays, Users, ThumbsUp, ThumbsDown, Vote, Lock, Star,
  Sparkles, Heart, Dices, Backpack, Store, Beer, PartyPopper, Music, Shirt, Settings, Compass, ShieldCheck, ChefHat, Moon, Laugh, Camera,
  Crown, Map, Trees, Route, Snowflake, CloudSnow, Cloud, CloudRain, CloudFog, CloudSun, Sun, CloudLightning, Check, CheckCircle2, X,
  ArrowLeftRight, MessageCircle, Mountain, MountainSnow, CableCar, SignalLow, SignalMedium, SignalHigh, Signal, Filter, RotateCcw, CircleAlert, ChevronDown, Plus,
  type LucideIcon,
} from "lucide-react";

// One icon set for the whole app (Lucide, plus skis and a snowboard drawn in the same style), in place of emoji.
function Skis(p: any) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 3l14 18" /><path d="M9 3l10 13" /><path d="M4.5 2.5c-.8.5-.9 1.3-.2 2" /><path d="M8.5 2.5c-.8.5-.9 1.3-.2 2" /><path d="M7 10h4" /><path d="M10 14h3.5" /></svg>;
}
function Board(p: any) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="9" y="1.5" width="6" height="21" rx="3" transform="rotate(35 12 12)" /><path d="M9.2 9.6l2.6 1.8" /><path d="M12.2 12.6l2.6 1.8" /></svg>;
}
const MAP: Record<string, LucideIcon | ((p: any) => React.ReactElement)> = {
  flight: Plane, plane: Plane, lodging: House, house: House, hotel: Hotel, bath: Bath, car: Car, pass: Ticket, other: Receipt,
  wallet: Wallet, money: Banknote, coins: Coins, dates: CalendarDays, users: Users, like: ThumbsUp, veto: ThumbsDown, vote: Vote,
  lock: Lock, star: Star, sparkles: Sparkles, heart: Heart, dice: Dices, backpack: Backpack, store: Store, beer: Beer, party: PartyPopper,
  music: Music, shirt: Shirt, settings: Settings, compass: Compass, shield: ShieldCheck, chef: ChefHat, moon: Moon, laugh: Laugh,
  camera: Camera, crown: Crown, map: Map, trees: Trees, route: Route, snow: Snowflake, snowing: CloudSnow, cloud: Cloud, rain: CloudRain,
  fog: CloudFog, partly: CloudSun, sun: Sun, storm: CloudLightning, check: Check, ok: CheckCircle2, x: X, versus: ArrowLeftRight,
  chat: MessageCircle, mountain: Mountain, peak: MountainSnow, lift: CableCar, l1: SignalLow, l2: SignalMedium, l3: SignalHigh, l4: Signal,
  filter: Filter, undo: RotateCcw, alert: CircleAlert, chevron: ChevronDown, plus: Plus, ski: Skis, board: Board,
};
export default function Icon({ name, size = 18, className, label }: { name: string; size?: number; className?: string; label?: string }) {
  const C: any = MAP[name] || MAP.star;
  return <C width={size} height={size} className={`ic${className ? " " + className : ""}`} data-i={name} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} strokeWidth={2} />;
}
