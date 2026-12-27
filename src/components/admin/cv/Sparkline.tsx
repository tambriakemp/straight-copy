import { sparkPoints } from "@/lib/dashboardKpis";

/**
 * A trend line, hand-rolled in SVG rather than pulled from a chart
 * library. Recharts is already in the bundle (372 kB of it) and is the
 * right tool for the charts with axes further down the page; for a
 * 72x22 line with no axes, no labels, no tooltip and no legend it is
 * several hundred times the code of the polyline it would draw.
 *
 * aria-hidden on purpose: the number above it and the delta beside it
 * already say everything this shows, and a screen reader reading out
 * eight unlabelled coordinates is noise, not an alternative.
 */
export default function Sparkline({
  series, width = 72, height = 22, tone = "accent",
}: {
  series: number[];
  width?: number;
  height?: number;
  tone?: "accent" | "invert";
}) {
  if (series.length < 2) return null;
  // --cv-hero-ink, not --cv-card: the invert tone draws on the hero fill,
  // and --cv-card in dark mode is a near-black that vanishes on it.
  const stroke = tone === "invert" ? "var(--cv-hero-ink)" : "var(--cv-accent)";
  return (
    <svg
      className="cv-spark"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      <polyline
        points={sparkPoints(series, width, height)}
        fill="none"
        stroke={stroke}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
