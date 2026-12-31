// Loading, the standard way: the page's own layout in grey placeholders that shimmer, with a thin
// bar at the top, replaced directly by the real content. One pattern everywhere.
const B = ({ w = "100%", h = 14, r = 8, className = "" }: { w?: number | string; h?: number; r?: number; className?: string }) =>
  <i className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />;

export function TopBar() { return <div className="sk-top" aria-hidden="true"><i /></div>; }

// The trip page: top bar, the mountain header, the title, and a couple of panels.
export function TripSkeleton() {
  return (
    <div className="wrap wz" role="status" aria-live="polite" aria-label="Opening the trip">
      <TopBar />
      <header>
        <div className="topbar">
          <span className="brand">Gon<span>dola</span></span>
          <span className="sk-tabs">{[56, 52, 64, 52, 52].map((w, i) => <B key={i} w={w} h={28} r={999} />)}</span>
          <B w={40} h={40} r={999} />
        </div>
        <nav className="climb sk-climb" aria-hidden="true" />
        <div className="tn sk-col"><B w="62%" h={30} /><B w="38%" h={14} /></div>
      </header>
      <main id="main" className="sk-col" aria-hidden="true">
        <B w="48%" h={26} />
        <div className="panel sk-col"><B w="34%" h={16} /><B /><B w="86%" /><B w="72%" /></div>
        <div className="panel sk-col"><B w="40%" h={16} /><B w="92%" /><B w="64%" /></div>
      </main>
      <nav className="tabbar" aria-hidden="true"><div className="in">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="sk-tab"><B w={22} h={22} r={6} /><B w={34} h={10} /></span>)}</div></nav>
    </div>
  );
}

// Snow rows while the forecast loads.
export function SnowSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="snowlist" role="status" aria-label="Loading the snow report">
      {Array.from({ length: n }, (_, i) => (
        <div className="srow sk-col" key={i} style={{ padding: 16 }}>
          <B w="55%" h={18} />
          <div className="sk-row"><B w={110} h={40} /><B w={112} h={28} /></div>
          <B w="40%" h={12} />
        </div>
      ))}
    </div>
  );
}
