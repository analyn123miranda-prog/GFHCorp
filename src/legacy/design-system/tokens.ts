// GFH Corp unified design system — design tokens
// JS-side mirror of the CSS custom properties defined in each app's src/index.css
// (@theme block). Import this wherever a component needs a palette/spacing value
// inside an inline style object, instead of redefining a local `const P = {...}`.
// If the palette ever changes, update it here AND in index.css.

export const color = {
  gfa50: "#EFF3FF",
  gfa100: "#C6DBEF",
  gfa200: "#9ECAE1",
  gfa300: "#6BAED6",
  gfa500: "#3182BD",
  gfa800: "#08519C",

  statusGreen: "#16a34a",
  statusGreenBg: "#F0FDF4",
  statusAmber: "#d97706",
  statusAmberBg: "#FFFBEB",
  statusRed: "#dc2626",
  statusRedBg: "#FEF2F2",

  // Near-neutral dark slate for body copy at length — reserve gfa800 for
  // headings and high-emphasis numerals (see §4.1 of the design brief).
  ink: "#1a2a3a",
  white: "#ffffff",
} as const;

export const radius = {
  card: 10,
  control: 8,
  pill: 9999,
} as const;

export const shadow = {
  rest: "0 1px 4px rgba(8,81,156,0.06)",
  overlay: "0 12px 32px rgba(8,81,156,0.18)",
} as const;

// Base spacing unit is 8px; use these multiples rather than arbitrary values.
export const space = [4, 8, 12, 16, 20, 24, 32] as const;

export const font = {
  serif: "'Source Serif 4', Georgia, serif",
  sans: "'Inter', system-ui, sans-serif",
} as const;

export const motion = {
  fast: "150ms ease",
  base: "200ms cubic-bezier(0.4,0,0.2,1)",
  slow: "250ms cubic-bezier(0.4,0,0.2,1)",
} as const;

// Shared Recharts theme — apply to every line/bar/donut/sparkline in the app
// so a chart in one module looks like it came from the same configuration as
// a chart in any other module (§4.6, §4.7).
export const chartTheme = {
  gridColor: color.gfa50,
  axisColor: color.gfa200,
  axisTick: { fontFamily: font.sans, fontSize: 10.5, fill: color.gfa200 },
  tooltipContentStyle: {
    fontFamily: font.sans,
    fontSize: 12,
    borderRadius: radius.control,
    border: `1px solid ${color.gfa100}`,
    boxShadow: shadow.overlay,
  },
  legendStyle: { fontFamily: font.sans, fontSize: 12, color: color.ink },
  // Ordered sequential ramp for neutral/ranked series; reach for the three
  // status colors separately, only when a series specifically means
  // success/warning/critical.
  series: [color.gfa500, color.gfa800, color.gfa300, color.gfa200],
} as const;

export type StatusTone = "green" | "amber" | "red" | "neutral";

export function statusColors(tone: StatusTone): { bg: string; text: string; ring: string } {
  switch (tone) {
    case "green":
      return { bg: color.statusGreenBg, text: color.statusGreen, ring: "#BBF7D0" };
    case "amber":
      return { bg: color.statusAmberBg, text: color.statusAmber, ring: "#FDE68A" };
    case "red":
      return { bg: color.statusRedBg, text: color.statusRed, ring: "#FECACA" };
    default:
      return { bg: color.gfa50, text: color.gfa800, ring: color.gfa100 };
  }
}
