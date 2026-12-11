// Small presentational helpers shared by the F&D modules (stat boxes, key/value
// rows, empty panels). Kept outside the design-system folder because they are
// layout glue, not part of the cross-division component set.
import type { ReactNode } from "react";
import { color, font } from "./design-system/tokens";
import { Label } from "./design-system/inputs";
import { InfoTooltip } from "./design-system/primitives";

export function StatBox({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", border: `1px solid ${color.gfa100}` }}>
      <div style={{ fontFamily: font.serif, fontSize: 19, fontWeight: 700, color: tone ?? color.gfa800, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginTop: 3 }}>{label}</div>
    </div>
  );
}

export function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <div>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: `1px solid ${color.gfa50}` }}>
          <span style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300, minWidth: 150, flexShrink: 0 }}>{k}</span>
          <span style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, textAlign: "right" }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, padding: "24px 0", textAlign: "center" }}>{children}</div>;
}

export const Hint = ({ children }: { children: ReactNode }) => (
  <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginBottom: 12, lineHeight: 1.5 }}>{children}</div>
);

export const FieldError = ({ children }: { children: ReactNode }) => (
  <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.statusRed, marginTop: 4 }}>{children}</div>
);

export const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n).toLocaleString("en-PH")}`;

export const ClearAll = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} style={{ fontFamily: font.sans, fontSize: 12, color: color.statusRed, background: "none", border: "none", cursor: "pointer", padding: "4px 6px" }}>
    Clear all
  </button>
);

// ─── Form layout (used by the product, PO, order and booking forms) ───────

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h3 style={{ fontFamily: font.serif, fontSize: 14.5, fontWeight: 600, color: color.gfa800, margin: "0 0 12px", paddingBottom: 8, borderBottom: `1px solid ${color.gfa100}` }}>{title}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{children}</div>
    </div>
  );
}

export function Field({ label, htmlFor, children, wide, error }: { label: string; htmlFor?: string; children: ReactNode; wide?: boolean; error?: string }) {
  return (
    <div style={{ gridColumn: wide ? "1 / -1" : undefined }}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}

/** Round colour swatches for a product's finishes. */
export function Swatches({ finishes, size = 14 }: { finishes: { name: string; hex: string }[]; size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {finishes.map((f) => (
        <span key={f.name} title={f.name} style={{ width: size, height: size, borderRadius: "50%", background: f.hex, border: `1px solid ${color.gfa100}`, display: "inline-block" }} />
      ))}
    </span>
  );
}

/** Bordered label/value rows used inside contact and summary panels. */
export function InfoRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "9px 0", borderTop: `1px solid ${color.gfa100}` }}>
          <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{k}</span>
          <span style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, fontWeight: 500, textAlign: "right" }}>{v}</span>
        </div>
      ))}
    </>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 8 }}>
      {children}
      {hint && <InfoTooltip text={hint} />}
    </div>
  );
}
