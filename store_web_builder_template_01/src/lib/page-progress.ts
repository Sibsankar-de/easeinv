const NAVIGATION_TIMEOUT_MS = 7000;

const listeners = new Set<() => void>();
let isNavigating = false;
let pendingViews = 0;
let navigationTimeout: ReturnType<typeof setTimeout> | undefined;

const notify = (): void => listeners.forEach((listener) => listener());

export const isPageLoading = (): boolean => isNavigating || pendingViews > 0;

export function subscribeToPageLoading(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call before a programmatic navigation. Link clicks are detected by the progress bar. */
export function startNavigation(): void {
  clearTimeout(navigationTimeout);
  // A cancelled navigation never reports its end.
  navigationTimeout = setTimeout(finishNavigation, NAVIGATION_TIMEOUT_MS);
  isNavigating = true;
  notify();
}

export function finishNavigation(): void {
  clearTimeout(navigationTimeout);
  isNavigating = false;
  notify();
}

/** Keeps the page loading until the returned function is called. */
export function trackPendingView(): () => void {
  pendingViews += 1;
  notify();
  return () => {
    pendingViews -= 1;
    notify();
  };
}
