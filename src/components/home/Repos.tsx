import { Fragment, useMemo } from "react";
import { Chassis, Panel, type Tone } from "@/components/Chassis";
import GlyphDisc from "@/components/GlyphDisc";
import Headline from "@/components/Headline";
import { repoGlyph } from "@/glyph/icons";
import { drawIcon } from "@/glyph/morph";
import { drawAsleep, drawLoading } from "@/glyph/toys";
import { repositories, type Repository } from "@/live/feeds";
import { useResource } from "@/live/resource";

const count = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? "" : "s"}` : null);

const Repo = ({ repo, tone }: { repo: Repository; tone: Tone }) => {
  const draw = useMemo(() => drawIcon(repoGlyph(repo.name)), [repo.name]);
  // The glyph says what the emoji in front used to
  const text = repo.description?.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "");
  const facts = [repo.language, count(repo.stargazers_count, "star"), count(repo.forks_count, "fork")].filter(Boolean);
  return (
    <Panel as="article" tone={tone} className="group !p-0">
      <a
        href={repo.html_url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-full items-center gap-5 p-[clamp(1.1rem,1.7vw,1.6rem)] -outline-offset-4"
      >
        <GlyphDisc draw={draw} className="w-24 flex-none" />
        <div className="min-w-0">
          <h3 className="text-lg font-medium leading-snug decoration-1 underline-offset-[0.18em] [overflow-wrap:anywhere] group-hover:underline">
            {repo.name.split("_").map((part, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <>
                    _<wbr />
                  </>
                )}
                {part}
              </Fragment>
            ))}
          </h3>
          {text && <p className="mt-1 line-clamp-2 text-[0.95rem] leading-snug text-muted-foreground">{text}</p>}
          {facts.length > 0 && <p className="mt-1.5 text-[0.95rem] tabular-nums">{facts.join(", ")}</p>}
        </div>
      </a>
    </Panel>
  );
};

const Repos = () => {
  const { data: repos, status } = useResource(repositories);
  return (
    <section className="pt-24 md:pt-36">
      <div className="shell">
        <Chassis>
          <Panel tone={2} screws={["tl"]} className="flex flex-col justify-between gap-10 pt-14 min-[900px]:row-span-3 min-[900px]:min-h-[27rem]">
            <Headline className="slab-xl">Latest on GitHub</Headline>
            <a
              href="https://github.com/daglaroglou?tab=repositories"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-solid self-start"
            >
              All repositories
            </a>
          </Panel>
          {repos ? (
            repos.map((r, i) => <Repo key={r.id} repo={r} tone={([4, 1, 6, 3, 1, 5] as Tone[])[i % 6]} />)
          ) : (
            <Panel tone={4} className="flex items-center gap-6 min-[900px]:col-span-2 min-[900px]:row-span-3">
              <GlyphDisc draw={status === "error" ? drawAsleep : drawLoading} className="w-24 flex-none" />
              <p className="text-muted-foreground" role="status">
                {status === "error" ? "GitHub is not answering right now." : "Loading repositories"}
              </p>
            </Panel>
          )}
        </Chassis>
      </div>
    </section>
  );
};

export default Repos;
