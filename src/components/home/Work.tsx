import Motes from "@/components/Motes";
import Showcase from "./Showcase";
import YearStrip from "./YearStrip";

const Work = () => (
  <section id="work" className="matrix relative isolate overflow-x-clip pb-24 pt-[12svh] md:pb-36">
    <Motes />
    <div className="shell">
      <YearStrip />
      <div className="mt-28 md:mt-40">
        <Showcase />
      </div>
    </div>
  </section>
);

export default Work;
