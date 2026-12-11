// GFH Corp unified design system — overlays (§4.6)
// Modal: centered, ~440-520px, header + close, scrollable body, footer with
// Cancel + primary action. Drawer: right-side panel for "click a row to see
// everything about it" (inventory item, supplier, customer).
import { useEffect, type ReactNode } from "react";
import { color, radius, shadow, font, motion } from "./tokens";
import { IconClose } from "./icons";

function useEscToClose(onClose: () => void) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  width = 480,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useEscToClose(onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(8,20,40,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: color.white,
          borderRadius: radius.card,
          boxShadow: shadow.overlay,
          width: "100%",
          maxWidth: width,
          maxHeight: "88vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px", borderBottom: `1px solid ${color.gfa100}` }}>
          <h2 style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800, margin: 0 }}>{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: color.gfa300, padding: 6, display: "flex", minWidth: 32, minHeight: 32, alignItems: "center", justifyContent: "center", borderRadius: radius.control }}
          >
            <IconClose size={16} />
          </button>
        </div>
        <div style={{ padding: 22, overflowY: "auto", flex: 1 }}>{children}</div>
        {footer && <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 22px", borderTop: `1px solid ${color.gfa100}` }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  width = 460,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  useEscToClose(onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(8,20,40,0.35)", zIndex: 100, display: "flex", justifyContent: "flex-end" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: color.white,
          width: "100%",
          maxWidth: width,
          height: "100%",
          boxShadow: shadow.overlay,
          display: "flex",
          flexDirection: "column",
          animation: `slideIn ${motion.base}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "20px 22px", borderBottom: `1px solid ${color.gfa100}` }}>
          <div>
            <h2 style={{ fontFamily: font.serif, fontSize: 17, fontWeight: 700, color: color.gfa800, margin: 0 }}>{title}</h2>
            {subtitle && <p style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, margin: "3px 0 0" }}>{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: color.gfa300, padding: 6, display: "flex", minWidth: 32, minHeight: 32, alignItems: "center", justifyContent: "center", borderRadius: radius.control, flexShrink: 0 }}
          >
            <IconClose size={16} />
          </button>
        </div>
        <div style={{ padding: 22, overflowY: "auto", flex: 1 }}>{children}</div>
      </div>
    </div>
  );
}
