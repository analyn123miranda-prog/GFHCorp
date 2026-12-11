// GFH Corp unified design system — toast / inline confirmation (§4.6)
// Wrap the app once in <ToastProvider>; any component can then call
// useToast() to fire "✓ Changes saved," "Item archived," etc.
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { color, radius, shadow, font, statusColors, type StatusTone } from "./tokens";
import { IconCheck, IconWarning } from "./icons";

type ToastItem = { id: number; message: string; tone: StatusTone };
type ToastFn = (message: string, tone?: StatusTone) => void;

const ToastContext = createContext<ToastFn>(() => {});

export function useToast(): ToastFn {
  return useContext(ToastContext);
}

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const fire = useCallback<ToastFn>((message, tone = "green") => {
    const id = nextId++;
    setItems((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={fire}>
      {children}
      <div style={{ position: "fixed", bottom: 20, right: 20, display: "flex", flexDirection: "column", gap: 8, zIndex: 200 }}>
        {items.map((t) => {
          const c = statusColors(t.tone);
          return (
            <div
              key={t.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: color.white,
                borderStyle: "solid",
                borderWidth: "1px 1px 1px 3px",
                borderColor: `${c.ring} ${c.ring} ${c.ring} ${c.text}`,
                borderRadius: radius.control,
                boxShadow: shadow.overlay,
                padding: "11px 16px",
                fontFamily: font.sans,
                fontSize: 13,
                fontWeight: 500,
                color: color.ink,
                minWidth: 220,
              }}
            >
              <span style={{ color: c.text, display: "flex" }}>{t.tone === "red" || t.tone === "amber" ? <IconWarning size={16} /> : <IconCheck size={15} />}</span>
              {/* The icon already carries the check mark; strip any "✓ " typed into a message. */}
              {t.message.replace(/^✓\s*/, "")}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
