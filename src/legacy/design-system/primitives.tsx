// GFH Corp unified design system — core primitives (§4.6)
import { Fragment, useState, type ReactNode, type CSSProperties } from "react";
import { color, radius, shadow, font, motion, statusColors, type StatusTone } from "./tokens";
import { IconChevron, IconInfo, IconTrendUp, IconTrendDown, IconExport, IconStar, IconCheck } from "./icons";
import { useToast } from "./toast";

// ─── Card ───────────────────────────────────────────────────────────────

export function Card({ children, style, padded = true }: { children: ReactNode; style?: CSSProperties; padded?: boolean }) {
  return (
    <div
      style={{
        background: color.white,
        border: `1px solid ${color.gfa100}`,
        borderRadius: radius.card,
        boxShadow: shadow.rest,
        padding: padded ? 22 : 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16, gap: 12 }}>
      <div>
        <h3 style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 600, color: color.gfa800, margin: 0 }}>{title}</h3>
        {subtitle && <p style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, margin: "3px 0 0" }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── KPI Card ───────────────────────────────────────────────────────────

// ─── Sparkline (tiny inline trend line) ──────────────────────────────────

export function Sparkline({ data, width = 84, height = 26, stroke = color.gfa500 }: { data: number[]; width?: number; height?: number; stroke?: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ display: "block" }}>
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KPICard({
  label,
  value,
  deltaPct,
  caption,
  icon,
  alertLabel,
  spark,
  info,
  lowerIsBetter = false,
}: {
  label: string;
  value: string;
  deltaPct?: number;
  caption?: string;
  icon?: ReactNode;
  alertLabel?: string;
  spark?: number[];
  info?: string;
  lowerIsBetter?: boolean;
}) {
  const trendUp = (deltaPct ?? 0) >= 0;
  const good = lowerIsBetter ? !trendUp || deltaPct === 0 : trendUp;
  return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 10.5, fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase", color: color.gfa300 }}>
          {label}
          {info && <InfoTooltip text={info} />}
        </span>
        {icon && <span style={{ color: color.gfa300 }}>{icon}</span>}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
        <div style={{ fontFamily: font.serif, fontSize: 30, fontWeight: 600, color: color.gfa800, lineHeight: 1.1 }}>{value}</div>
        {spark && <Sparkline data={spark} />}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
        {deltaPct !== undefined && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              fontFamily: font.sans,
              fontSize: 12,
              fontWeight: 600,
              color: good ? color.statusGreen : color.statusRed,
            }}
          >
            {trendUp ? <IconTrendUp /> : <IconTrendDown />}
            {Math.abs(deltaPct)}%
          </span>
        )}
        {caption && <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{caption}</span>}
      </div>
      {alertLabel && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
          <span style={{ width: 6, height: 6, borderRadius: 999, background: color.statusRed, flexShrink: 0 }} />
          <span style={{ fontFamily: font.sans, fontSize: 11, color: color.statusRed }}>{alertLabel}</span>
        </div>
      )}
    </Card>
  );
}

// ─── Badge / Pill ───────────────────────────────────────────────────────

export function Badge({ label, tone = "neutral" }: { label: string; tone?: StatusTone }) {
  const c = statusColors(tone);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        fontFamily: font.sans,
        fontSize: 11.5,
        fontWeight: 600,
        color: c.text,
        background: c.bg,
        border: `1px solid ${c.ring}`,
        borderRadius: radius.pill,
        padding: "3px 10px",
        lineHeight: 1.3,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 999, background: c.text, flexShrink: 0 }} />
      {label}
    </span>
  );
}

// ─── Tag (neutral category / type label) ─────────────────────────────────

export function Tag({ label }: { label: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        fontFamily: font.sans,
        fontSize: 10.5,
        fontWeight: 600,
        letterSpacing: 0.4,
        textTransform: "uppercase",
        padding: "2px 8px",
        borderRadius: 4,
        background: color.gfa50,
        color: color.gfa500,
        border: `1px solid ${color.gfa100}`,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

// ─── Button ─────────────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary" | "destructive";
type ButtonSize = "default" | "small";

export function Button({
  children,
  onClick,
  variant = "primary",
  size = "default",
  disabled = false,
  type = "button",
  icon,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  type?: "button" | "submit";
  icon?: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const base: CSSProperties = {
    fontFamily: font.sans,
    fontWeight: 500,
    fontSize: size === "small" ? 12.5 : 13.5,
    padding: size === "small" ? "6px 12px" : "9px 18px",
    borderRadius: radius.control,
    cursor: disabled ? "not-allowed" : "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
    transition: `background ${motion.fast}, border-color ${motion.fast}`,
    opacity: disabled ? 0.5 : 1,
  };
  const styles: Record<ButtonVariant, CSSProperties> = {
    primary: { background: hover ? color.gfa800 : color.gfa500, color: color.white, border: "1px solid transparent" },
    secondary: { background: hover ? color.gfa50 : color.white, color: color.gfa800, border: `1.5px solid ${color.gfa100}` },
    destructive: { background: hover ? "#b91c1c" : color.statusRed, color: color.white, border: "1px solid transparent" },
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ ...base, ...styles[variant] }}
    >
      {icon}
      {children}
    </button>
  );
}

// ─── Tabs (underline style) ─────────────────────────────────────────────

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div style={{ display: "flex", gap: 22, borderBottom: `1px solid ${color.gfa100}` }}>
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "10px 2px 12px",
              fontFamily: font.sans,
              fontSize: 13.5,
              fontWeight: 600,
              color: isActive ? color.gfa800 : color.gfa300,
              borderBottom: isActive ? `2px solid ${color.gfa500}` : "2px solid transparent",
              marginBottom: -1,
              transition: `color ${motion.fast}`,
            }}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                style={{
                  marginLeft: 7,
                  fontSize: 11,
                  fontWeight: 600,
                  borderRadius: 10,
                  padding: "1px 7px",
                  background: isActive ? color.gfa500 : color.gfa100,
                  color: isActive ? color.white : color.gfa800,
                }}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── Star rating ────────────────────────────────────────────────────────

export function Stars({ rating }: { rating: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 2, color: color.gfa500 }} aria-label={`${rating.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconStar key={i} size={13} filled={rating >= i - 0.25} />
      ))}
      <span style={{ marginLeft: 5, fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800 }}>{rating.toFixed(1)}</span>
    </span>
  );
}

// ─── Status pipeline (PO pipeline, order pipeline) ──────────────────────

export function StatusPipeline<T extends string>({ steps, current }: { steps: T[]; current: T }) {
  const idx = steps.indexOf(current);
  // Steps are flex siblings of the connectors (not nested inside them) so the
  // connectors can shrink: a six-step pipeline (Furniture & Decor's made-to-order
  // orders) then still fits a 500px drawer instead of scrolling sideways.
  return (
    <div style={{ display: "flex", alignItems: "center", overflowX: "auto", padding: "2px 0" }}>
      {steps.map((s, i) => {
        const done = i <= idx;
        return (
          <Fragment key={s}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 56, flex: "0 0 auto" }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: done ? color.gfa500 : color.white,
                  border: `2px solid ${done ? color.gfa500 : color.gfa100}`,
                  color: color.white,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {done && <IconCheck size={12} />}
              </div>
              <span style={{ fontFamily: font.sans, fontSize: 11, marginTop: 4, whiteSpace: "nowrap", color: done ? color.gfa800 : color.gfa300, fontWeight: i === idx ? 700 : done ? 500 : 400 }}>{s}</span>
            </div>
            {i < steps.length - 1 && <div style={{ height: 2, flex: "0 1 28px", minWidth: 4, marginBottom: 16, background: i < idx ? color.gfa500 : color.gfa100 }} />}
          </Fragment>
        );
      })}
    </div>
  );
}

// ─── Info tooltip ───────────────────────────────────────────────────────

export function InfoTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      style={{ position: "relative", display: "inline-flex", color: color.gfa300, cursor: "help" }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <IconInfo />
      {open && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            bottom: "130%",
            left: "50%",
            transform: "translateX(-50%)",
            background: color.gfa800,
            color: color.white,
            fontFamily: font.sans,
            fontSize: 11.5,
            fontWeight: 400,
            lineHeight: 1.4,
            padding: "8px 10px",
            borderRadius: 6,
            width: 220,
            boxShadow: shadow.overlay,
            zIndex: 40,
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

// ─── Page header ────────────────────────────────────────────────────────
// Every module's content starts with this same pattern (§4.5, and the first
// bullet of every module blueprint in §5): serif h1 title + one muted
// description line, with room for a right-aligned control (e.g. a
// date-range selector on the Dashboard).

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 22 }}>
      <div>
        <h1 style={{ fontFamily: font.serif, fontSize: 24, fontWeight: 600, color: color.gfa800, margin: 0 }}>{title}</h1>
        {description && <p style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, margin: "5px 0 0" }}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── Empty state ────────────────────────────────────────────────────────

export function EmptyState({ icon, message, action }: { icon?: ReactNode; message: string; action?: ReactNode }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 20px", color: color.gfa300 }}>
      {icon && <div style={{ display: "flex", justifyContent: "center", marginBottom: 12, color: color.gfa200 }}>{icon}</div>}
      <div style={{ fontFamily: font.sans, fontSize: 13.5, color: color.gfa300, marginBottom: action ? 14 : 0 }}>{message}</div>
      {action}
    </div>
  );
}

// ─── Segmented control (date-range / view toggles) ───────────────────────
// Used by Dashboard's date-range selector and Reports' filter bar (§4.7) —
// one shared toggle-group treatment instead of each module inventing its own.

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div style={{ display: "inline-flex", border: `1px solid ${color.gfa100}`, borderRadius: radius.control, overflow: "hidden" }}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            style={{
              fontFamily: font.sans,
              fontSize: 12.5,
              fontWeight: active ? 600 : 400,
              padding: "6px 14px",
              background: active ? color.gfa500 : color.white,
              color: active ? color.white : color.gfa300,
              border: "none",
              borderRight: i !== options.length - 1 ? `1px solid ${color.gfa100}` : "none",
              cursor: "pointer",
              transition: `background ${motion.fast}, color ${motion.fast}`,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Export button ──────────────────────────────────────────────────────
// Doesn't need to produce a real file yet — just needs to be present and
// give a satisfying, confirmed interaction (§4.6).

export function ExportButton({ label = "Export", what = "report" }: { label?: string; what?: string }) {
  const toast = useToast();
  return (
    <Button variant="secondary" size="small" icon={<IconExport size={13} />} onClick={() => toast(`✓ ${what.charAt(0).toUpperCase() + what.slice(1)} exported`)}>
      {label}
    </Button>
  );
}

// ─── Chevron-based collapse affordance (re-exported for convenience) ─────
export { IconChevron };
