"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  finishNavigation,
  isPageLoading,
  startNavigation,
  subscribeToPageLoading,
  trackPendingView,
} from "@/lib/page-progress";
import { cn } from "@/lib/utils";

const FADE_OUT_MS = 400;

const PHASE_CLASSES = {
  loading: "scale-x-90 duration-[8000ms] starting:scale-x-0",
  completing: "scale-x-100 opacity-0 duration-300",
};

function isPageLink(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
    return false;
  }
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link?.href || link.hasAttribute("download") || (link.target && link.target !== "_self")) {
    return false;
  }
  const url = new URL(link.href);
  const { origin, pathname, search } = window.location;
  return url.origin === origin && (url.pathname !== pathname || url.search !== search);
}

function NavigationTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (isPageLink(event)) startNavigation();
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  // The new page is committed once these change; its skeletons then keep the bar running.
  React.useEffect(finishNavigation, [pathname, search]);

  return null;
}

/** Thin bar at the top of the window, shown during navigation and while a page skeleton is visible. */
export function PageProgress() {
  const [phase, setPhase] = React.useState<keyof typeof PHASE_CLASSES | "idle">("idle");

  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      // Waits for the commit in which a skeleton replaces the navigation as the reason to load.
      timer = setTimeout(() => {
        if (isPageLoading()) {
          setPhase("loading");
          return;
        }
        setPhase((current) => (current === "loading" ? "completing" : current));
        timer = setTimeout(() => setPhase("idle"), FADE_OUT_MS);
      }, 0);
    };
    update();
    const unsubscribe = subscribeToPageLoading(update);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  return (
    <>
      <React.Suspense fallback={null}>
        <NavigationTracker />
      </React.Suspense>
      {phase !== "idle" && (
        <div
          role="progressbar"
          aria-label="Page loading"
          className={cn(
            "pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-brand transition-[scale,opacity] ease-out",
            PHASE_CLASSES[phase]
          )}
        />
      )}
    </>
  );
}

/** Render inside the skeleton of a page-level Suspense boundary to keep the progress bar running. */
export function PendingView() {
  React.useEffect(trackPendingView, []);
  return null;
}
