import Headline from "@/components/Headline";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import GlyphDisc from "@/components/GlyphDisc";
import type { Draw } from "@/glyph/screen";

/** 404, and a face that blinks. */
const drawLost: Draw = (s, t) => {
  s.bitmapDigits("404", 6, 4);
  const blink = t % 3.4 > 3.2;
  for (const x of [7, 16]) {
    if (blink) s.bitmap(["##"], x, 15);
    else s.bitmap(["##", "##"], x, 14);
  }
  s.bitmap(["..####..", ".#....#.", "#......#"], 8, 18);
};

const NotFound = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", pathname);
  }, [pathname]);

  return (
    <div className="shell grid min-h-[88svh] items-center gap-x-[6vw] gap-y-12 pb-16 pt-32 md:grid-cols-[2fr_3fr]">
      <GlyphDisc draw={drawLost} className="max-w-64 md:max-w-none" label="404" />
      <div>
        <Headline as="h1" className="slab-xl">Nothing here</Headline>
        <p className="mt-6 max-w-[42ch] text-lg text-muted-foreground">
          There is no page at <span className="break-all text-foreground">{pathname}</span>. The link may be old, or
          mistyped.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
          <Link to="/" className="btn btn-solid">
            Go home
          </Link>
          <Link to="/portfolio" className="link">
            Portfolio
          </Link>
          <Link to="/blog" className="link">
            Blog
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
