// Sections loading inside an open page: grey placeholders in the section's shape that shimmer,
// replaced directly by the real content.
const B = ({ w = "100%", h = 14, r = 8, className = "" }: { w?: number | string; h?: number; r?: number; className?: string }) =>
  <i className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />;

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
