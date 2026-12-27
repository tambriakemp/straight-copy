import { ReactNode } from "react";
import Card from "./Card";
import Sparkline from "./Sparkline";
import { formatDelta, type Delta } from "@/lib/dashboardKpis";

function DeltaTag({ delta, invert }: { delta: Delta; invert: boolean }) {
  const text = formatDelta(delta);
  if (!text) return null;
  // Up is not automatically good. Money going up and blocked tasks going
  // up are both "up", and colouring them the same green is how a
  // dashboard teaches you to stop reading it. So the caller says which
  // direction is good by passing `invert`.
  const good = invert ? delta.direction === "down" : delta.direction === "up";
  return (
    <span className={`cv-kpi__delta ${good ? "cv-kpi__delta--good" : "cv-kpi__delta--bad"}`}>
      {text}
    </span>
  );
}

function KpiInner({
  label, value, hint, series, delta, invertDelta, dark,
}: {
  label: string; value: ReactNode; hint?: ReactNode;
  series?: number[]; delta?: Delta; invertDelta?: boolean; dark?: boolean;
}) {
  return (
    <>
      <div className="cv-kpi__label">{label}</div>
      <div className="cv-kpi__row">
        <div className="cv-kpi__value">{value}</div>
        {delta && <DeltaTag delta={delta} invert={!!invertDelta} />}
        {series && series.length > 1 && (
          <Sparkline series={series} tone={dark ? "invert" : "accent"} />
        )}
      </div>
      {hint && <div className="cv-kpi__hint">{hint}</div>}
    </>
  );
}

export default function KpiCard({
  label, value, hint, onClick, series, delta, invertDelta, dark = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
  /** Oldest first. Fewer than two points draws nothing. */
  series?: number[];
  delta?: Delta;
  /** True where DOWN is the good direction — blocked work, money owed. */
  invertDelta?: boolean;
  /** The hero card: ink fill, inverted text. One per row. */
  dark?: boolean;
}) {
  const cls = `cv-card cv-kpi${dark ? " cv-kpi--dark" : ""}`;
  const inner = (
    <KpiInner label={label} value={value} hint={hint}
      series={series} delta={delta} invertDelta={invertDelta} dark={dark} />
  );
  if (onClick) {
    return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
  }
  return <Card className={`cv-kpi${dark ? " cv-kpi--dark" : ""}`}>{inner}</Card>;
}
