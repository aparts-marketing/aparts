import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { normalizePathname } from "./routes";

const scrollByPath = new Map<string, number>();

/**
 * Manages scroll position across client-side route changes:
 * - Saves scroll position continuously per pathname (ignoring overlay-only state changes).
 * - Restores previous scroll position on POP navigation (Back/Forward/Android back).
 * - Scrolls newly pushed routes to top (0, 0).
 * - Prepares naturally for future /inventory list scroll restoration.
 */
export function useScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const pathname = normalizePathname(location.pathname);
  const prevPathRef = useRef<string>(pathname);
  const activePathRef = useRef<string>(pathname);
  const restoringRef = useRef(false);

  // Continuously save scroll position for the active pathname.
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    activePathRef.current = pathname;

    let frame = 0;
    const handleScroll = () => {
      if (frame || restoringRef.current) return;
      if (
        normalizePathname(window.location.pathname) !== activePathRef.current
      ) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (restoringRef.current) return;
        if (
          normalizePathname(window.location.pathname) !== activePathRef.current
        ) {
          return;
        }
        // Skip recording when an overlay temporarily locks body scrolling.
        if (document.body.style.overflow === "hidden") return;
        scrollByPath.set(activePathRef.current, window.scrollY);
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [pathname]);

  // Apply scroll behavior only when pathname genuinely changes.
  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    if (navigationType === "POP") {
      const saved = scrollByPath.get(pathname) ?? 0;
      restoringRef.current = true;
      window.scrollTo({ top: saved, behavior: "instant" });
      let innerFrame = 0;
      const outerFrame = requestAnimationFrame(() => {
        window.scrollTo({ top: saved, behavior: "instant" });
        innerFrame = requestAnimationFrame(() => {
          restoringRef.current = false;
        });
      });
      return () => {
        cancelAnimationFrame(outerFrame);
        if (innerFrame) cancelAnimationFrame(innerFrame);
        restoringRef.current = false;
      };
    }

    restoringRef.current = true;
    window.scrollTo({ top: 0, behavior: "instant" });
    const frame = requestAnimationFrame(() => {
      restoringRef.current = false;
    });
    return () => {
      cancelAnimationFrame(frame);
      restoringRef.current = false;
    };
  }, [pathname, navigationType]);
}

/**
 * Records the current scroll offset explicitly before navigating away
 * (useful on immediate click before the next rAF scroll tick).
 */
export function saveCurrentScrollPosition(pathname: string) {
  scrollByPath.set(normalizePathname(pathname), window.scrollY);
}
