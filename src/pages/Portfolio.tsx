import Headline from "@/components/Headline";
import { ArrowUpRight } from "lucide-react";
import { Chassis, Panel, type Tone } from "@/components/Chassis";
import { ProjectGlyph } from "@/components/home/ProjectGlyph";
import projects from "@/data/portfolio-websites.json";

const list = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const Portfolio = () => (
  <div className="shell pb-24 pt-32 md:pb-36 md:pt-44">
    <Headline as="h1" className="slab-2xl">Portfolio</Headline>
    <p className="mt-5 max-w-[48ch] text-lg text-muted-foreground">Websites I have designed, built and put online.</p>
    <div className="mt-12 space-y-8 md:mt-16">
      {projects.map((p, i) => (
        <Chassis key={p.id}>
          <Panel tone={([2, 3, 6] as Tone[])[i % 3]} className="grid place-items-center">
            <ProjectGlyph id={p.id} className="w-56 md:w-[80%]" />
          </Panel>
          <Panel tone={([4, 1, 4] as Tone[])[i % 3]} screws={["tr"]} className="flex flex-col md:col-span-2">
            <Headline className="slab-xl">{p.title}</Headline>
            <p className="mt-6 max-w-[48ch] text-lg">{p.description}</p>
            <p className="mt-3 text-muted-foreground">
              Built in {p.year} with {list(p.tags.filter((t) => !["E-Commerce", "Suites"].includes(t)))}.
            </p>
            {p.url && p.url !== "#" && (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn btn-solid mt-10 self-start md:mt-auto">
                Visit {p.title.replace(/\.$/, "")}
                <ArrowUpRight className="size-5" strokeWidth={1.75} aria-hidden />
              </a>
            )}
          </Panel>
        </Chassis>
      ))}
    </div>
  </div>
);

export default Portfolio;
