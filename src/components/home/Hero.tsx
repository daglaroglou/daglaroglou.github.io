import GlyphDisc from "@/components/GlyphDisc";
import { SOCIALS } from "@/components/icons/Social";
import { drawCover, drawRecord, drawStatus } from "@/glyph/cover";
import type { Draw } from "@/glyph/screen";
import { drawWave, glyphSelection, TOYS, useGlyphToy } from "@/glyph/toys";
import { formatElapsed, useNow } from "@/live/clock";
import { contributions, desktop, presence } from "@/live/feeds";
import { useResource } from "@/live/resource";
import { cn } from "@/lib/utils";
import DotName from "./DotName";

const STATUS: Record<string, string> = {
  online: "Online on Discord",
  idle: "Idle on Discord",
  dnd: "Heads down, do not disturb",
  offline: "Offline right now",
};

/** A run of square LEDs: how far along, or which one of several. */
const LedRow = ({ count, lit, at }: { count: number; lit: (i: number) => boolean; at?: number }) => (
  <span className="led-row" aria-hidden>
    {Array.from({ length: count }, (_, i) => (
      <i key={i} data-on={lit(i) || undefined} data-now={i === at || undefined} />
    ))}
  </span>
);

const SONG_LEDS = 24;

/** This very moment: song, then game or editor, then status. */
const RightNow = () => {
  const { data } = useResource(presence);
  const now = useNow();
  if (!data) return null;

  const { spotify } = data;
  const activity = data.activities.find((a) => a.type === 0);

  let draw: Draw = drawStatus(data.discord_status);
  let title: string;
  let detail: string;
  let song: { at: number; text: string } | undefined;
  if (data.listening_to_spotify && spotify) {
    const { start, end } = spotify.timestamps;
    const played = Math.max(0, Math.min(end - start, now - start));
    draw = drawRecord(spotify.album_art_url, drawWave);
    title = spotify.song;
    detail = spotify.artist.split("; ").join(", ");
    song = {
      at: Math.min(SONG_LEDS - 1, Math.floor((played / (end - start)) * SONG_LEDS)),
      text: `${formatElapsed(played)} of ${formatElapsed(end - start)}`,
    };
  } else if (activity) {
    const art = activity.assets?.large_image;
    const image = art?.startsWith("mp:")
      ? `https://media.discordapp.net/${art.slice(3)}`
      : art && `https://cdn.discordapp.com/app-assets/${activity.application_id}/${art}.png`;
    if (image) draw = drawCover(image, draw);
    title = activity.name;
    detail =
      [activity.details, activity.timestamps?.start && `${formatElapsed(now - activity.timestamps.start)} in`]
        .filter(Boolean)
        .join(", ") || STATUS[data.discord_status];
  } else {
    title = STATUS[data.discord_status] ?? STATUS.offline;
    detail = "Usually around after 20:00 Athens time";
  }

  return (
    <div className="now-item max-w-[min(24rem,calc(58vw-20.5rem))]">
      <div className="now-disc">
        <GlyphDisc draw={draw} />
      </div>
      <p className="now-text">
        <span className="block truncate font-medium">{title}</span>
        <span className={cn("text-muted-foreground tabular-nums", song ? "block truncate" : "line-clamp-2")}>{detail}</span>
        {song && (
          <>
            <LedRow count={SONG_LEDS} lit={(i) => i < song.at} at={song.at} />
            <span className="sr-only">{song.text}</span>
          </>
        )}
      </p>
    </div>
  );
};

const drawSelected: Draw = (s, t) => TOYS[glyphSelection.get()].draw(s, t);

/** The Glyph Button, wearing a small copy of what the phone is showing. */
const GlyphControl = () => {
  const toy = useGlyphToy();
  // The label quotes live feeds, so follow them
  useResource(presence);
  useResource(contributions);
  useResource(desktop);
  return (
    <div className="now-item max-[899px]:w-max max-[899px]:max-w-full max-[899px]:rounded-full max-[899px]:bg-[hsl(var(--background)/0.92)] max-[899px]:p-2 max-[899px]:pr-7 min-[900px]:w-[17.25rem]">
      <button type="button" className="now-disc glyph-key" onClick={() => glyphSelection.next()} aria-label="Next glyph">
        <GlyphDisc draw={drawSelected} />
      </button>
      <p className="now-text">
        <span className="block truncate font-medium" aria-live="polite">{toy.label()}</span>
        <span className="block text-muted-foreground">Press to change the glyph</span>
        <LedRow count={TOYS.length} lit={(i) => TOYS[i] === toy} />
      </p>
    </div>
  );
};

const Hero = () => (
  <section id="hero" className="relative min-h-svh">
    <div className="shell flex min-h-svh flex-col justify-between gap-10 pb-[max(2rem,4svh)] pt-28 md:pt-[17svh]">
      <div>
        <DotName />
        <p className="slab slab-md mt-5 max-w-[22ch] md:mt-7 md:max-w-[26ch]">
          Christos, a developer in Thessaloniki building dev tools, Android kernels and websites.
        </p>
        <div className="mt-7 flex max-w-[23rem] flex-wrap gap-2.5 md:mt-9 md:max-w-none">
          <a className="btn btn-solid max-md:mr-[40%]" href="https://dag.is-a.dev/resume.pdf" target="_blank" rel="noopener noreferrer">
            Read my resume
          </a>
          {SOCIALS.map(({ name, href, Icon }) => (
            <a
              key={name}
              className="btn btn-round"
              href={href}
              aria-label={name}
              title={name}
              {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
            >
              <Icon className="size-[1.15rem]" />
            </a>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8 xl:gap-12">
        <GlyphControl />
        <div className="max-[899px]:hidden">
          <RightNow />
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
