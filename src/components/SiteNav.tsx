import { useEffect, useRef, useState } from "react";
import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { useTheme } from "next-themes";
import { flushSync } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useSound } from "@/hooks/use-sound";
import { scrollToTarget } from "@/lib/scroll";
import { irisFrom } from "@/lib/transitions";
import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/portfolio", label: "Portfolio" },
  { to: "/blog", label: "Blog" },
  { to: "/#rigs", label: "Machines" },
  { to: "/#grades", label: "Grades" },
  { to: "/#support", label: "Support" },
];

const SiteNav = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const { isMuted, toggleMute } = useSound();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const dark = resolvedTheme === "dark";

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  const follow = (to: string) => {
    setOpen(false);
    // Same-page anchors do not change the route, so scroll by hand
    const hash = to.split("#")[1];
    if (hash && pathname === "/") scrollToTarget(`#${hash}`);
  };

  const pill =
    "bg-[#131214] text-[#f6f4ee] shadow-[0_0_0_1px_rgb(255_255_255/0.16),0_8px_24px_-10px_rgb(0_0_0/0.5)]";
  const icon = "grid size-12 place-items-center rounded-full transition-colors hover:bg-white/15";

  return (
    <header className="site-nav pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="shell flex items-start justify-between pt-4 md:pt-5">
        <Link
          to="/"
          onClick={() => pathname === "/" && scrollToTarget(0)}
          className={cn("dots pointer-events-auto grid h-12 place-items-center rounded-full px-5 text-xl leading-none", pill)}
          aria-label="Home"
        >
          dag
        </Link>
        <nav aria-label="Main" className={cn("pointer-events-auto rounded-[1.5rem]", pill)}>
          <div className="flex items-center justify-end">
            <ul className="hidden pl-3 md:flex">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    onClick={() => follow(l.to)}
                    className={({ isActive }) =>
                      cn(
                        "flex h-12 items-center px-3.5 text-[0.95rem] underline-offset-[0.35em] hover:underline",
                        isActive && !l.to.includes("#") && "underline decoration-[#ff4338] decoration-2",
                      )
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <button type="button" className={icon} onClick={toggleMute} aria-pressed={!isMuted} aria-label="Click sounds">
              {isMuted ? <VolumeX className="size-5 opacity-60" /> : <Volume2 className="size-5" />}
            </button>
            <button
              type="button"
              className={icon}
              onClick={(e) => {
                const next = dark ? "light" : "dark";
                irisFrom(e.currentTarget, () => {
                  // next-themes applies the class in an effect; the snapshot needs it now
                  document.documentElement.classList.toggle("dark", next === "dark");
                  document.documentElement.classList.toggle("light", next === "light");
                  flushSync(() => setTheme(next));
                });
              }}
              aria-label={dark ? "Switch to the white phone" : "Switch to the black phone"}
              title={dark ? "Switch to the white phone" : "Switch to the black phone"}
            >
              {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </button>
            <button
              ref={menuButton}
              type="button"
              className={cn(icon, "md:hidden")}
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="menu"
              aria-label="Menu"
            >
              <span aria-hidden className="grid grid-cols-3 gap-[3px]">
                {Array.from({ length: 9 }, (_, i) => (
                  <span
                    key={i}
                    className={cn("size-1 rounded-full transition-colors", open && i % 2 ? "bg-white/25" : "bg-current")}
                  />
                ))}
              </span>
            </button>
          </div>
          {open && (
            <ul id="menu" className="border-t border-white/15 px-5 py-3 md:hidden">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} onClick={() => follow(l.to)} className="slab flex h-12 items-center text-2xl">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </div>
    </header>
  );
};

export default SiteNav;
