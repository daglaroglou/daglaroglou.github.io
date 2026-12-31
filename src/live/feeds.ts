import { supabase } from "@/integrations/supabase/client";
import { createPoll, createResource } from "./resource";

const GITHUB_USER = "daglaroglou";
const DISCORD_ID = "852825042630475827";

export async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

/* ---------------------------------------------------------------- presence */

export interface Presence {
  discord_status: "online" | "idle" | "dnd" | "offline";
  activities: Array<{
    name: string;
    type: number;
    state?: string;
    details?: string;
    assets?: { large_image?: string; large_text?: string };
    timestamps?: { start?: number; end?: number };
    application_id?: string;
  }>;
  listening_to_spotify: boolean;
  spotify?: {
    song: string;
    artist: string;
    album: string;
    album_art_url: string;
    timestamps: { start: number; end: number };
  };
}

export const presence = createPoll<Presence>(async () => {
  const body = await json<{ success: boolean; data: Presence }>(
    `https://api.lanyard.rest/v1/users/${DISCORD_ID}`,
  );
  return body.success ? body.data : null;
}, 5000);

/* ------------------------------------------------------------------ coding */

export const codingTime = createPoll<string>(async () => {
  const { data, error } = await supabase.functions.invoke("wakatime-stats");
  if (error) throw error;
  return data?.data?.text ?? null;
});

/* ------------------------------------------------------------------ github */

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export interface Contributions {
  total: { lastYear: number };
  contributions: ContributionDay[];
}

export const contributions = createPoll<Contributions>(
  () => json(`https://github-contributions-api.jogruber.de/v4/${GITHUB_USER}?y=last`),
  3_600_000,
);

export interface Repository {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  fork: boolean;
}

export const repositories = createPoll<Repository[]>(async () => {
  const data = await json<unknown>(
    `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=30`,
  );
  if (!Array.isArray(data)) throw new Error("Unexpected GitHub response");
  return (data as Repository[]).filter((r) => !r.fork).slice(0, 6);
}, 600_000);

/* ---------------------------------------------------------------- machines */

export interface MachineStats {
  cpu_usage: number;
  ram_usage: number;
  gpu_usage: number | null;
  gpu_temp: number | null;
  gpu2_usage: number | null;
  gpu2_temp: number | null;
  storage_used_gb: number | null;
  storage_total_gb: number | null;
  stats_meta: Record<string, unknown> | null;
  timestamp: string;
}

function num(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}

function toStats(row: Record<string, unknown>): MachineStats {
  return {
    cpu_usage: num(row.cpu_usage) ?? 0,
    ram_usage: num(row.ram_usage) ?? 0,
    gpu_usage: num(row.gpu_usage),
    gpu_temp: num(row.gpu_temp),
    gpu2_usage: num(row.gpu2_usage),
    gpu2_temp: num(row.gpu2_temp),
    storage_used_gb: num(row.storage_used_gb),
    storage_total_gb: num(row.storage_total_gb),
    stats_meta:
      row.stats_meta && typeof row.stats_meta === "object"
        ? (row.stats_meta as Record<string, unknown>)
        : null,
    timestamp: String(row.timestamp ?? ""),
  };
}

function machine(table: "pc_stats" | "laptop_stats", channelName: string) {
  return createResource<MachineStats>((set, fail) => {
    let live = true;
    const load = async () => {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order("timestamp", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!live) return;
      if (error) fail();
      else set(data ? toStats(data as Record<string, unknown>) : null);
    };
    void load();
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 5000);
    const channel = supabase
      .channel(channelName)
      .on("postgres_changes", { event: "INSERT", schema: "public", table }, (payload) =>
        set(toStats(payload.new as Record<string, unknown>)),
      )
      .subscribe();
    return () => {
      live = false;
      window.clearInterval(id);
      void supabase.removeChannel(channel);
    };
  });
}

export const desktop = machine("pc_stats", "pc-stats-desktop");
export const laptop = machine("laptop_stats", "pc-stats-laptop");

/** Machines report every few seconds; anything older means the machine is off. */
export function isFresh(stats: MachineStats | null, now = Date.now()): boolean {
  return stats != null && now - new Date(stats.timestamp).getTime() <= 10_000;
}
