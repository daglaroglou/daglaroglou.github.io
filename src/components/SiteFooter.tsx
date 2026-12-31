import { useEffect, useState } from "react";
import LedWall from "@/components/LedWall";
import { athensTime, useNow } from "@/live/clock";
import { useResource } from "@/live/resource";
import { describeWeather, weather } from "@/live/weather";

const { commitShort, commitFull, builtAt, repository } = __BUILD_INFO__;

const repoUrl = `https://github.com/${repository}`;
const commitUrl =
  commitFull.length >= 7 ? `${repoUrl}/commit/${commitFull}` : null;

const builtDate = new Date(builtAt);
const builtDisplay = Number.isNaN(builtDate.getTime())
  ? builtAt
  : builtDate.toLocaleDateString(undefined, { dateStyle: "medium" });

type BuildStatus = "unknown" | "running";

const SiteFooter = () => {
  const [buildStatus, setBuildStatus] = useState<BuildStatus>("unknown");

  const { h, m } = athensTime(useNow());
  const outside = useResource(weather).data;

  useEffect(() => {
    if (!commitFull || commitFull.length < 7) {
      return;
    }

    const controller = new AbortController();

    const fetchBuildStatus = async () => {
      try {
        const response = await fetch(
          `https://api.github.com/repos/${repository}/actions/runs?head_sha=${commitFull}&per_page=10`,
          {
            signal: controller.signal,
            headers: {
              Accept: "application/vnd.github+json",
            },
          },
        );

        if (!response.ok) {
          setBuildStatus("unknown");
          return;
        }

        const data = (await response.json()) as {
          workflow_runs?: Array<{ status?: string }>;
        };
        const hasRunningBuild = data.workflow_runs?.some(
          (run) => run.status === "queued" || run.status === "in_progress",
        );

        setBuildStatus(hasRunningBuild ? "running" : "unknown");
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setBuildStatus("unknown");
        }
      }
    };

    fetchBuildStatus();
    const interval = window.setInterval(fetchBuildStatus, 60_000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, []);

  return (
    <footer className="matrix mt-auto">
      <LedWall />
      <div className="shell pb-10 pt-10 md:pt-12">
        {/* The caption to the view above */}
        <div className="flex flex-wrap items-center justify-between gap-x-16 gap-y-6">
          <p className="dots flex gap-[0.45em] text-[clamp(4rem,9vw,8.5rem)] leading-[0.8] tracking-[-0.04em]">
            <time>
              {h}:{m}
            </time>
            {outside && <span>{Math.round(outside.temperature)}°</span>}
          </p>
          <p className="slab slab-md max-w-[27ch] text-balance">
            {outside ? describeWeather(outside) : "The Thessaloniki waterfront, as it is right now."}
          </p>
        </div>
        <div className="mt-12 flex flex-wrap justify-between gap-x-12 gap-y-3 text-[0.95rem] text-muted-foreground md:mt-16">
          <p>Designed after the Nothing Phone (3). A fan tribute, not affiliated with Nothing.</p>
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            {buildStatus === "running" && (
              <span className="inline-flex items-center gap-2 text-foreground">
                <span className="rec rec-live" aria-hidden />
                New version deploying
              </span>
            )}
            {outside && (
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="link">
                Weather by Open-Meteo
              </a>
            )}
            <a href={commitUrl ?? repoUrl} target="_blank" rel="noopener noreferrer" className="link" title={`Version ${commitShort}`}>
              Updated {builtDisplay}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
