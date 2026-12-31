import { lazy, Suspense } from "react";
import Motes from "@/components/Motes";
import Grades from "@/components/home/Grades";
import Hero from "@/components/home/Hero";
import Inside from "@/components/home/Inside";
import Journal from "@/components/home/Journal";
import Repos from "@/components/home/Repos";
import Rigs from "@/components/home/Rigs";
import Story from "@/components/home/Story";
import Support from "@/components/home/Support";
import Work from "@/components/home/Work";
import { opening } from "@/lib/opening";

// three.js only loads for the home page, after the text is on screen
const HomeStage = lazy(() =>
  import("@/components/home/HomeStage").catch(() => {
    // The page reads fine without the phone, so a failed download must not take it down
    opening.release();
    return { default: () => null };
  }),
);

const Index = () => (
  <>
    <Suspense fallback={null}>
      <HomeStage />
    </Suspense>
    <Hero />
    <Inside />
    <div className="relative bg-background">
      <Work />
      <div className="relative isolate">
        <Motes />
        <Repos />
        <Story />
        <Rigs />
        <Grades />
        <Journal />
        <Support />
      </div>
    </div>
  </>
);

export default Index;
