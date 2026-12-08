import type { Tier } from "@/lib/engine";

const PATHS = {
  up: "M12 3 3 13h6v8h6v-8h6z",
  equal: "M4 7h16v4H4zM4 14h16v4H4z",
  down: "M12 21 3 11h6V3h6v8h6z",
  skip: "M4 5l10 7-10 7zM16 5h4v14h-4z",
  start: "M7 4l13 8-13 8z",
  warn: "M12 2 1 21h22zM11 9h2v6h-2zm0 8h2v2h-2z",
  check: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.5 14.5-4-4L8 11l2.5 2.5L16 8l1.5 1.5z",
};
export function Icon({ name, size = 16 }: { name: keyof typeof PATHS; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

const TIERS: Record<Tier, { label: string; icon: keyof typeof PATHS }> = {
  push: { label: "Push", icon: "up" }, maintain: { label: "Maintain", icon: "equal" }, reduce: { label: "Reduce", icon: "down" },
  skip: { label: "Skip", icon: "skip" }, start: { label: "Start light", icon: "start" },
};
export function TierBadge({ tier, pct, label }: { tier: Tier; pct?: number; label?: string }) {
  const t = TIERS[tier];
  return <span className={`badge tier-${tier}`}><Icon name={t.icon} size={12} />{label ?? t.label}{tier === "reduce" && pct ? ` ${pct}%` : ""}</span>;
}
export function Tag({ level, children }: { level: "RED" | "AMBER" | "OK"; children: React.ReactNode }) {
  return <span className={`badge tag-${level}`}>{level !== "OK" && <Icon name="warn" size={12} />}{children}</span>;
}
export function NumberField({ label, value, step, onChange }: { label: string; value: number | ""; step: number; onChange: (v: number | "") => void }) {
  return <input className="num" type="number" inputMode="decimal" min={0} step={step} aria-label={label} value={value}
    onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))} />;
}
