import Headline from "@/components/Headline";
import { useMemo } from "react";
import { Chassis, Panel } from "@/components/Chassis";
import GlyphDisc from "@/components/GlyphDisc";
import { drawAsleep, drawLevel, drawLoading } from "@/glyph/toys";
import { formatAgo, useNow } from "@/live/clock";
import { desktop, isFresh, laptop, type MachineStats } from "@/live/feeds";
import { useResource, type Resource } from "@/live/resource";

interface Labels {
  os: string;
  display: string;
  cpu: string;
  ram: string;
  gpu: string;
  gpu2?: string;
}

const DESKTOP: Labels = {
  os: "Windows 11 Pro",
  display: "MSI 24″, 144 Hz",
  cpu: "i5-11600K",
  ram: "Corsair 32GB",
  gpu: "NVIDIA GTX 1660 Super",
  gpu2: "NVIDIA RTX 3060",
};

const LAPTOP: Labels = {
  os: "Debian 13 Trixie",
  display: "Built-in 15.6″, 60 Hz",
  cpu: "i3-1215U",
  ram: "Kingston 32GB",
  gpu: "Intel UHD Graphics",
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

/** The desktop reports its own part names; anything missing falls back to the defaults. */
function withMeta(base: Labels, meta: Record<string, unknown> | null | undefined): Labels {
  if (!meta) return base;
  const out = { ...base };
  for (const k of ["os", "display", "cpu", "ram", "gpu", "gpu2"] as const) out[k] = str(meta[k]) ?? out[k];
  return out;
}

const gb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(2)} TB` : `${Math.round(n)} GB`);

interface Gauge {
  name: string;
  detail: string;
  value: number;
}

const Level = ({ name, detail, value }: Gauge) => {
  const rounded = Math.round(value);
  const draw = useMemo(() => drawLevel(rounded, detail.length), [rounded, detail]);
  return (
    <li className="min-w-0">
      <GlyphDisc draw={draw} className="max-w-28" label={`${rounded}%`} />
      <h4 className="mt-3.5 text-[0.95rem] font-medium leading-snug">{name}</h4>
      <p className="text-[0.95rem] leading-snug text-muted-foreground">{detail}</p>
    </li>
  );
};

const Machine = ({
  name,
  feed,
  base,
  fixedLabels,
  first,
}: {
  name: string;
  feed: Resource<MachineStats>;
  base: Labels;
  fixedLabels?: boolean;
  first?: boolean;
}) => {
  const { data, status } = useResource(feed);
  const now = useNow();
  const on = isFresh(data, now);
  const labels = fixedLabels ? base : withMeta(base, data?.stats_meta);
  const meta = data?.stats_meta;
  const battery = meta?.battery_percent != null ? Number(meta.battery_percent) : null;
  const total = data?.storage_total_gb ?? 0;
  const used = data?.storage_used_gb ?? 0;

  const charge = battery != null && `Battery ${Math.round(battery)}%`;
  const parts = [
    ["Processor", labels.cpu],
    ["Memory", labels.ram],
    ["Graphics", [labels.gpu, labels.gpu2].filter(Boolean).join(" and ")],
  ];

  const gauges: Gauge[] = [];
  if (on && data) {
    gauges.push({ name: "Processor", detail: labels.cpu, value: data.cpu_usage });
    gauges.push({ name: "Memory", detail: labels.ram, value: data.ram_usage });
    if (total > 0) gauges.push({ name: "Storage", detail: `${gb(used)} of ${gb(total)}`, value: (used / total) * 100 });
    const gpu = (n: string, load: number | null, temp: number | null) =>
      load != null &&
      gauges.push({ name: "Graphics", detail: n.replace(/^NVIDIA /, "") + (temp != null ? `, ${Math.round(temp)}°C` : ""), value: load });
    gpu(labels.gpu, data.gpu_usage, data.gpu_temp);
    if (labels.gpu2) gpu(labels.gpu2, data.gpu2_usage, data.gpu2_temp);
  }

  const headline = on
    ? "Awake"
    : status === "loading"
      ? "Checking"
      : data
        ? `Asleep, last seen ${formatAgo(Math.floor((now - new Date(data.timestamp).getTime()) / 1000))}`
        : "Asleep";

  return (
    <>
      <Panel tone={first ? 2 : 5} screws={first ? ["tr"] : undefined}>
        <h3 className="slab slab-md">{name}</h3>
        <p className="mt-2.5 flex items-center gap-2.5 font-medium" role="status">
          {on && <span className="rec rec-live" aria-hidden />}
          {headline}
        </p>
        <p className="mt-3 text-[0.95rem] text-muted-foreground">
          {[labels.os, labels.display, on && charge].filter(Boolean).map((line) => (
            <span key={String(line)} className="block">
              {line}
            </span>
          ))}
        </p>
      </Panel>
      <Panel tone={first ? 4 : 1} className="min-[900px]:col-span-2">
        {on ? (
          <ul className="grid grid-cols-3 gap-x-5 gap-y-6 sm:grid-cols-5">
            {gauges.map((g, i) => (
              <Level key={i} {...g} />
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-3 items-center gap-x-5 gap-y-6 sm:grid-cols-5">
            <GlyphDisc draw={status === "loading" ? drawLoading : drawAsleep} className="max-w-28" />
            <dl className="col-span-2 grid gap-x-8 gap-y-3 sm:col-span-4 sm:grid-cols-3">
              {parts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.95rem] font-medium">{k}</dt>
                  <dd className="text-[0.95rem] text-muted-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Panel>
    </>
  );
};

const Rigs = () => (
  <section id="rigs" className="pb-24 md:pb-36">
    <div className="shell">
      <Headline className="slab-2xl">My machines, live</Headline>
      <p className="mt-5 max-w-[64ch] text-lg text-muted-foreground">
        Both computers report their load every few seconds while they are switched on.
      </p>
      <div className="mt-10 md:mt-12">
        <Chassis>
          <Machine name="Desktop" feed={desktop} base={DESKTOP} first />
          <Machine name="Laptop" feed={laptop} base={LAPTOP} fixedLabels />
        </Chassis>
      </div>
    </div>
  </section>
);

export default Rigs;
