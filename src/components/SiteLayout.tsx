import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Motes from "@/components/Motes";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useSound } from "@/hooks/use-sound";
import { pageArrived, pageThrough } from "@/lib/transitions";
import { holdTarget, scrollToTarget, startSmoothScroll } from "@/lib/scroll";

const SiteLayout = () => {
  const { playClick } = useSound();
  const reduced = usePrefersReducedMotion();
  const { pathname, hash } = useLocation();

  useEffect(() => (reduced ? undefined : startSmoothScroll()), [reduced]);

  useEffect(() => {
    if (!hash) {
      scrollToTarget(0, true);
      return;
    }
    return holdTarget(hash);
  }, [pathname, hash]);

  useLayoutEffect(() => pageArrived(), [pathname]);

  // Every internal link to another page goes through the pixel transition
  const navigate = useNavigate();
  useEffect(() => {
    const go = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target || a.download || a.origin !== location.origin || a.pathname === location.pathname) return;
      // Files served next to the app, such as the resume, are not routes
      if (/\.\w+$/.test(a.pathname)) return;
      e.preventDefault();
      pageThrough(() => navigate(a.pathname + a.search + a.hash));
    };
    document.addEventListener("click", go, true);
    return () => document.removeEventListener("click", go, true);
  }, [navigate]);

  useEffect(() => {
    const press = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, summary")) playClick();
    };
    document.addEventListener("mousedown", press);
    return () => document.removeEventListener("mousedown", press);
  }, [playClick]);

  return (
    <div className="isolate flex min-h-svh flex-col">
      <Motes base />
      <a
        href="#main"
        className="btn btn-solid fixed left-4 top-4 z-[60] -translate-y-24 focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
};

export default SiteLayout;
