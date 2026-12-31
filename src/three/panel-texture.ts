/** Everything flat on the back of the phone: tonal panels, seams, grooves, print. */

export interface PhonePalette {
  dark: boolean;
  frame: string;
  midframe: string;
  display: string;
  antenna: string;
  pcb: string;
  chip: string;
  can: string;
  battery: string;
  batteryInk: string;
  ferrite: string;
  coil: string;
  button: string;
  steel: string;
  flash: string;
  glassEdge: string;
  red: string;
  redLit: string;
  ink: string;
  seam: string;
  shine: string;
  panels: Record<
    | "top" | "l1" | "l2" | "l3" | "l4" | "l5" | "m1" | "battery" | "strip" | "low" | "foot"
    | "disc" | "right" | "nook" | "teardrop" | "flashBase",
    string
  >;
}

export const WHITE: PhonePalette = {
  dark: false,
  frame: "#f3f2f2",
  midframe: "#9b9b9d",
  display: "#0b0b0d",
  antenna: "#d9d9da",
  pcb: "#26252b",
  chip: "#111114",
  can: "#c9c9cc",
  battery: "#2f2e35",
  batteryInk: "#e8e8e6",
  ferrite: "#3c3b41",
  coil: "#d6d6d8",
  button: "#f0f0ee",
  steel: "#cfcfd1",
  flash: "#d9d5c6",
  glassEdge: "#ffffff",
  red: "#c4201f",
  redLit: "#ff2a1f",
  ink: "#2a292d",
  seam: "rgba(40,40,46,.62)",
  shine: "rgba(255,255,255,.95)",
  panels: {
    top: "#e4e4e3", l1: "#d5d3cf", l2: "#d8d7d4", l3: "#dcddde", l4: "#e1e1df", l5: "#e8e8e8",
    m1: "#e5e5e3", battery: "#e0e0de", strip: "#dbd8d9", low: "#dad9d6", foot: "#dcdbd8",
    disc: "#e6e6e6", right: "#e3e3e2", nook: "#dddbde", teardrop: "#d3d1cd", flashBase: "#dededd",
  },
};

export const BLACK: PhonePalette = {
  dark: true,
  frame: "#2b2a31",
  midframe: "#5b5a63",
  display: "#232229",
  antenna: "#4c4b53",
  pcb: "#2f2e36",
  chip: "#15141a",
  can: "#a3a2aa",
  battery: "#403f49",
  batteryInk: "#e4e3ea",
  ferrite: "#141317",
  coil: "#9b9aa2",
  button: "#4a4952",
  steel: "#a3a2a9",
  flash: "#c9c5b8",
  glassEdge: "#8d8c96",
  red: "#b3201c",
  redLit: "#ff2a1f",
  ink: "#121115",
  seam: "rgba(8,8,10,.85)",
  shine: "rgba(255,255,255,.13)",
  panels: {
    top: "#3b3a42", l1: "#38373f", l2: "#35343c", l3: "#393840", l4: "#35343d", l5: "#3a3942",
    m1: "#3d3c45", battery: "#37363e", strip: "#3f3e46", low: "#33323a", foot: "#36353d",
    disc: "#414049", right: "#35343c", nook: "#3d3c42", teardrop: "#45444d", flashBase: "#34333b",
  },
};

/** Panel area in photo pixels. */
export const PANEL = { x0: 75, y0: 85, x1: 997, y1: 2165 };
const SCALE = 1.6;

export function paintPanel(p: PhonePalette, mode: "color" | "height") {
  const c = document.createElement("canvas");
  c.width = Math.round((PANEL.x1 - PANEL.x0) * SCALE);
  c.height = Math.round((PANEL.y1 - PANEL.y0) * SCALE);
  const g = c.getContext("2d")!;
  g.scale(SCALE, SCALE);
  g.translate(-PANEL.x0, -PANEL.y0);
  const color = mode === "color";
  g.lineCap = "round";
  g.lineJoin = "round";

  const fill = (x0: number, y0: number, x1: number, y1: number, k: keyof PhonePalette["panels"]) => {
    g.fillStyle = color ? p.panels[k] : "#808080";
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  /** A groove: dark line, lit lower edge. */
  const seam = (draw: () => void, width = 2.4) => {
    if (color) {
      g.save();
      g.translate(1.6, 1.8);
      g.strokeStyle = p.shine;
      g.lineWidth = width;
      g.beginPath();
      draw();
      g.stroke();
      g.restore();
    }
    g.strokeStyle = color ? p.seam : "#1c1c1c";
    g.lineWidth = color ? width : width + 1.5;
    g.beginPath();
    draw();
    g.stroke();
  };
  const line = (...pts: number[]) =>
    seam(() => {
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    });

  fill(75, 85, 997, 2165, "right");
  fill(75, 85, 997, 405, "top");
  fill(75, 405, 379, 715, "l1");
  fill(75, 715, 379, 1020, "l2");
  fill(75, 1020, 379, 1322, "l3");
  fill(75, 1322, 379, 1625, "l4");
  fill(75, 1625, 379, 2165, "l5");
  fill(379, 405, 690, 715, "m1");
  fill(379, 715, 690, 1625, "battery");
  fill(379, 1625, 690, 1700, "strip");
  fill(379, 1700, 690, 1925, "low");
  fill(379, 1925, 690, 2165, "foot");
  fill(800, 1005, 997, 1338, "nook");

  // Brushed grain, horizontal on the top strip
  g.globalAlpha = 0.05;
  for (let i = 0; i < 260; i++) {
    const r = Math.abs((Math.sin(i * 91.7) * 9301) % 1);
    g.strokeStyle = r > 0.5 ? "#fff" : "#000";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(75, 88 + i * 1.22);
    g.lineTo(997, 88 + i * 1.22);
    g.stroke();
  }
  g.globalAlpha = 1;

  // Record-groove half disc
  g.save();
  g.beginPath();
  g.rect(690, 400, 310, 640);
  g.clip();
  g.beginPath();
  g.arc(690, 712, 306, 0, Math.PI * 2);
  if (color) {
    const sheen = g.createConicGradient(-Math.PI / 2, 690, 712);
    const hi = p.dark ? "rgba(255,255,255,.10)" : "rgba(255,255,255,.75)";
    const lo = p.dark ? "rgba(0,0,0,.18)" : "rgba(0,0,0,.055)";
    sheen.addColorStop(0, lo);
    sheen.addColorStop(0.12, hi);
    sheen.addColorStop(0.24, lo);
    sheen.addColorStop(0.36, hi);
    sheen.addColorStop(0.5, lo);
    sheen.addColorStop(1, lo);
    g.fillStyle = p.panels.disc;
    g.fill();
    g.fillStyle = sheen;
    g.fill();
  }
  for (let r = 18; r < 300; r += 6.4) {
    g.strokeStyle = color ? (p.dark ? "rgba(0,0,0,.28)" : "rgba(70,70,80,.13)") : "#4a4a4a";
    g.lineWidth = color ? 1.4 : 2.6;
    g.beginPath();
    g.arc(690, 712, r, 0, Math.PI * 2);
    g.stroke();
  }
  seam(() => g.arc(690, 712, 306, -Math.PI / 2, Math.PI / 2));
  g.restore();
  line(697, 711, 848, 711);

  // Structure
  line(75, 405, 300, 405);
  line(382, 405, 997, 405);
  line(75, 715, 690, 715);
  line(379, 372, 379, 2165);
  line(690, 405, 690, 2165);
  line(696, 125, 696, 400);
  line(379, 1625, 690, 1625);
  line(379, 1700, 690, 1700);
  line(379, 1925, 690, 1925);
  // Connector tab
  seam(() => g.roundRect(303, 369, 76, 28, 12));
  // Left ribbon with its test pad
  seam(() => {
    g.moveTo(75, 855);
    g.lineTo(126, 855);
    g.arc(126, 881, 26, -Math.PI / 2, Math.PI / 2 - 0.5);
    g.lineTo(75, 962);
  });
  seam(() => {
    g.moveTo(75, 1371);
    g.lineTo(114, 1371);
    g.lineTo(114, 1694);
    g.arcTo(114, 1728, 80, 1728, 34);
    g.lineTo(75, 1728);
  });
  seam(() => {
    g.moveTo(997, 1371);
    g.arcTo(956, 1371, 956, 1412, 41);
    g.lineTo(956, 1694);
    g.arcTo(956, 1728, 990, 1728, 34);
    g.lineTo(997, 1728);
  });
  seam(() => g.roundRect(329, 1711, 20, 56, 10));
  line(350, 1731, 379, 1731);
  for (const cx of [419, 469]) seam(() => g.arc(cx, 1739, 14, 0, Math.PI * 2), 1.8);
  // Button nook, second round part, and the trace that leaves it
  line(800, 1006, 800, 1322, 792, 1338);
  seam(() => g.arc(787, 1350, 13, 0, Math.PI * 2), 1.8);
  line(806, 1337, 997, 1337);
  line(800, 1146, 997, 1146);
  seam(() => g.arc(900, 1240, 85, 0, Math.PI * 2), 1.8);
  seam(() => g.roundRect(836, 1176, 24, 16, 7), 1.6);
  seam(() => g.roundRect(938, 1284, 24, 16, 7), 1.6);
  seam(() => g.arc(975, 940, 15, 0, Math.PI * 2), 1.6);
  // Top right bracket
  seam(() => {
    g.moveTo(920, 492);
    g.lineTo(976, 492);
    g.arcTo(988, 492, 988, 480, 12);
    g.lineTo(988, 424);
  });
  line(972, 580, 997, 580);
  // Foot plate
  seam(() => {
    g.moveTo(415, 2165);
    g.lineTo(415, 2010);
    g.arcTo(415, 1960, 470, 1960, 52);
    g.lineTo(600, 1960);
    g.arcTo(655, 1960, 655, 2010, 52);
    g.lineTo(655, 2165);
  });
  line(502, 2130, 502, 2124, 568, 2124);
  seam(() => g.arc(625, 2125, 19, 0, Math.PI * 2), 1.6);
  // Bottom right tile
  seam(() => {
    g.moveTo(997, 1762);
    g.lineTo(798, 1762);
    g.lineTo(798, 1932);
    g.arc(824, 1998, 66, -1.97, 1.97, true);
    g.lineTo(798, 2165);
  });
  seam(() => g.arc(975, 1800, 12, 0, Math.PI * 2), 1.6);

  if (color) {
    // Vertical print, where the wordmark and regulatory text live
    g.fillStyle = p.ink;
    g.save();
    g.translate(143, 1938);
    g.rotate(-Math.PI / 2);
    g.font = "900 33px 'Doto Variable', monospace";
    g.fillText("daglaroglou", 0, 0);
    g.restore();
    g.save();
    g.translate(884, 2110);
    g.rotate(-Math.PI / 2);
    g.font = "900 20px 'Doto Variable', monospace";
    ["Portfolio (3)", "Model: DAG 2005", "Applied Informatics, UoM", "Thessaloniki, Greece"].forEach((s, i) =>
      g.fillText(s, 0, i * 20),
    );
    g.restore();
  }
  return c;
}
