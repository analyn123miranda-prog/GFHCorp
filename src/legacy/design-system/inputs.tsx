// GFH Corp unified design system — form controls (§4.6)
// One visual treatment for every input across all three apps: 1.5px
// gfa-100 border at rest, gfa-500 on focus, 8px radius, Inter 13px.
import { useState, type ReactNode, type CSSProperties } from "react";
import { color, radius, font, motion } from "./tokens";

const fieldFont: CSSProperties = { fontFamily: font.sans, fontSize: 13 };

function fieldBorder(focused: boolean): CSSProperties {
  return {
    border: `1.5px solid ${focused ? color.gfa500 : color.gfa100}`,
    borderRadius: radius.control,
    transition: `border-color ${motion.fast}`,
    outline: "none",
  };
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} style={{ display: "block", fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 6 }}>
      {children}
    </label>
  );
}

type BaseFieldProps = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
};

export function TextInput({ value, onChange, placeholder, id, disabled, type = "text" }: BaseFieldProps & { type?: "text" | "email" | "tel" }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      id={id}
      type={type}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...fieldFont, ...fieldBorder(focused), width: "100%", padding: "9px 12px", background: disabled ? color.gfa50 : color.white, color: color.ink }}
    />
  );
}

export function NumberInput({ value, onChange, placeholder, id, disabled, min, max }: Omit<BaseFieldProps, "value" | "onChange"> & { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      id={id}
      type="number"
      value={Number.isFinite(value) ? value : ""}
      disabled={disabled}
      placeholder={placeholder}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.valueAsNumber)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...fieldFont, ...fieldBorder(focused), width: "100%", padding: "9px 12px", background: disabled ? color.gfa50 : color.white, color: color.ink }}
    />
  );
}

export function DateInput({ value, onChange, id, disabled }: BaseFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      id={id}
      type="date"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...fieldFont, ...fieldBorder(focused), width: "100%", padding: "8px 12px", background: disabled ? color.gfa50 : color.white, color: color.ink }}
    />
  );
}

export function Textarea({ value, onChange, placeholder, id, disabled, rows = 4 }: BaseFieldProps & { rows?: number }) {
  const [focused, setFocused] = useState(false);
  return (
    <textarea
      id={id}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      rows={rows}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...fieldFont, ...fieldBorder(focused), width: "100%", padding: "9px 12px", resize: "vertical", background: disabled ? color.gfa50 : color.white, color: color.ink }}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  id,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  id?: string;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...fieldFont, ...fieldBorder(focused), width: "100%", padding: "9px 12px", background: disabled ? color.gfa50 : color.white, color: color.ink, cursor: "pointer" }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; id?: string }) {
  return (
    <label htmlFor={id} style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontFamily: font.sans, fontSize: 13, color: color.ink }}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 16, height: 16, accentColor: color.gfa500, cursor: "pointer" }} />
      {label}
    </label>
  );
}

export function Radio({ checked, onChange, label, name, id }: { checked: boolean; onChange: () => void; label?: ReactNode; name: string; id?: string }) {
  return (
    <label htmlFor={id} style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontFamily: font.sans, fontSize: 13, color: color.ink }}>
      <input id={id} type="radio" name={name} checked={checked} onChange={onChange} style={{ width: 15, height: 15, accentColor: color.gfa500, cursor: "pointer" }} />
      {label}
    </label>
  );
}

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; id?: string }) {
  return (
    <label htmlFor={id} style={{ display: "inline-flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
      <span
        onClick={() => onChange(!checked)}
        style={{
          width: 34,
          height: 19,
          borderRadius: radius.pill,
          background: checked ? color.gfa500 : color.gfa100,
          position: "relative",
          transition: `background ${motion.fast}`,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: checked ? 17 : 2,
            width: 15,
            height: 15,
            borderRadius: "50%",
            background: color.white,
            transition: `left ${motion.fast}`,
            boxShadow: "0 1px 2px rgba(0,0,0,0.2)",
          }}
        />
      </span>
      {label && <span style={{ fontFamily: font.sans, fontSize: 13, color: color.ink }}>{label}</span>}
    </label>
  );
}
