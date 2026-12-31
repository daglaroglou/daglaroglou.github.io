import Headline from "@/components/Headline";
import { Link } from "react-router-dom";
import { Chassis, Panel, type Tone } from "@/components/Chassis";
import posts from "@/data/blog-posts.json";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export const PostDate = ({ date }: { date: string }) => (
  <time dateTime={date} className="text-muted-foreground">
    {day.format(new Date(date))}
  </time>
);

const Journal = () => (
  <section id="blog" className="pb-24 md:pb-36">
    <div className="shell">
      <Chassis>
        <Panel tone={1} screws={["tl"]} className="flex flex-col justify-between gap-12 pt-16">
          <Headline className="slab-xl">Writing</Headline>
          <Link to="/blog" className="btn btn-solid self-start">
            All posts
          </Link>
        </Panel>
        {posts.slice(0, 2).map((p, i) => (
          <Panel key={p.id} as="article" tone={([2, 4] as Tone[])[i]} className="group !p-0">
            <Link to={`/blog/${p.id}`} className="flex h-full flex-col">
              {p.image && (
                <img src={p.image} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />
              )}
              <div className="flex flex-1 flex-col p-[clamp(1.25rem,2.2vw,2.25rem)]">
                <h3 className="slab slab-md decoration-1 underline-offset-[0.18em] group-hover:underline">{p.title}</h3>
                <p className="mb-6 mt-3 text-muted-foreground">{p.excerpt}</p>
                <p className="mt-auto text-[0.95rem]">
                  <PostDate date={p.date} />
                </p>
              </div>
            </Link>
          </Panel>
        ))}
      </Chassis>
    </div>
  </section>
);

export default Journal;
