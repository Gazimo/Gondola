"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// On a phone, outside a trip: Home, Trips and a new trip one tap away, like a travel app's bottom bar.
const TABS: [string, string, string][] = [
  ["/", "Home", "m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
  ["/trips", "Trips", "m3 20 6-10 4 6 3-4 5 8z"],
  ["/new", "New trip", "M12 5v14M5 12h14"],
];
export default function AppTabs() {
  const path = usePathname();
  return (
    <nav className="tabbar apptabs" aria-label="Gondola"><div className="in">
      {TABS.map(([href, label, d]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{label}
        </Link>
      ))}
    </div></nav>
  );
}
