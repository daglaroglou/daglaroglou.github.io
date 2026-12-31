import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Fixed per position, so a heading always lights up the same way. */
const delay = (i: number) => {
  const r = Math.sin(i * 12.9898) * 43758.5453;
  return Math.round((r - Math.floor(r)) * 420 + i * 9);
};

/** A heading whose letters switch on like LEDs, in no particular order, when it scrolls into view. */
const Headline = ({
  children,
  as: Tag = "h2",
  className,
}: {
  children: string;
  as?: "h1" | "h2" | "h3";
  className?: string;
}) => {
  const ref = useRef<HTMLHeadingElement>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const view = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setLit(true);
        view.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    view.observe(el);
    return () => view.disconnect();
  }, []);

  let n = 0;
  return (
    <Tag ref={ref} className={cn("slab", lit && "lit", className)}>
      <span className="sr-only">{children}</span>
      <span aria-hidden>
        {children.split(" ").map((word, w) => (
          <span key={w}>
            {w > 0 && " "}
            <span className="inline-block whitespace-nowrap">
              {Array.from(word).map((c, i) => (
                <span key={i} className="lamp" style={{ animationDelay: `${delay(n++)}ms` }}>
                  {c}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
};

export default Headline;
