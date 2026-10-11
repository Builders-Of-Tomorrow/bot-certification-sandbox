import { useEffect, useRef, useState } from "react";

const PULL_THRESHOLD = 70; // px of damped pull before a refresh triggers
const MAX_PULL = 120; // visual cap for the indicator
const DAMPING = 0.5; // resist the pull so it feels deliberate

/**
 * usePullToRefresh — lightweight touch hook for mobile pull-to-refresh.
 *
 * Active only below 768px. Attaches passive touch listeners to the scroll
 * element returned by `getScrollElement()`. Triggers `refetch()` once per
 * gesture when the container is at its top and the user pulls downward past
 * a threshold.
 *
 * Ignores: multi-touch, touchcancel, horizontal-dominant gestures, gestures
 * starting on form controls, and gestures starting inside a nested scroll
 * area (a scrollable descendant of the main element). Drawers/dialogs are
 * portaled outside the main element, so their touches never reach these
 * listeners. Never calls preventDefault (no conflict with native scrolling).
 *
 * Returns { pullDistance, refreshing, refreshError }. `refreshError` is set
 * if `refetch` rejects; pages show a concise error so data stays visible.
 */
export function usePullToRefresh(refetch, { getScrollElement = () => null, disabled = false } = {}) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const pullingRef = useRef(false);
  const pullDistRef = useRef(0);
  const refreshingRef = useRef(false);
  const horizontalRef = useRef(false);

  const refetchRef = useRef(refetch);
  useEffect(() => { refetchRef.current = refetch; }, [refetch]);

  const getElRef = useRef(getScrollElement);
  useEffect(() => { getElRef.current = getScrollElement; }, [getScrollElement]);

  useEffect(() => {
    if (disabled) return;
    const el = getElRef.current?.();
    if (!el) return;

    const isMobile = () =>
      typeof window !== "undefined" && window.innerWidth < 768;

    // Form controls / drag-interactive elements where a vertical drag means
    // something other than a scroll/refresh. Buttons and links are excluded
    // from this list — a downward pull past the threshold is clearly a
    // refresh intent, not a tap.
    const isInteractive = (target) =>
      !!target?.closest?.(
        'input, textarea, select, [contenteditable], [role="slider"], [role="listbox"], [data-no-pull-refresh]'
      );

    // Returns true if the touch began inside a scrollable descendant of `el`
    // (a nested scroll area), so we don't hijack its scrolling. `el` itself
    // is excluded — a touch directly on the main scroller is a valid pull
    // origin. Drawers/dialogs are portaled outside `el`, so they never reach
    // these listeners.
    const isInsideNestedScroll = (target) => {
      let node = target;
      while (node && node !== el) {
        const cls = node.classList;
        if (cls && (cls.contains("overflow-y-auto") || cls.contains("overflow-y-scroll") || cls.contains("overflow-auto") || cls.contains("bot-scrollbar"))) {
          return true;
        }
        if (node.dataset && node.dataset.noPullRefresh !== undefined) return true;
        node = node.parentElement;
      }
      return false;
    };

    const reset = () => {
      pullingRef.current = false;
      pullDistRef.current = 0;
      horizontalRef.current = false;
      setPullDistance(0);
    };

    const onStart = (e) => {
      if (!isMobile() || refreshingRef.current) return;
      if (e.touches.length > 1) { reset(); return; }
      if (el.scrollTop > 0) return;
      if (isInteractive(e.target)) return;
      if (isInsideNestedScroll(e.target)) return;
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = true;
      horizontalRef.current = false;
      pullDistRef.current = 0;
    };

    const onMove = (e) => {
      if (!isMobile() || !pullingRef.current || refreshingRef.current) return;
      if (e.touches.length > 1) { reset(); return; }
      const dy = e.touches[0].clientY - startYRef.current;
      const dx = e.touches[0].clientX - startXRef.current;
      if (!horizontalRef.current && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
        horizontalRef.current = true;
        pullDistRef.current = 0;
        setPullDistance(0);
        return;
      }
      if (horizontalRef.current) return;
      if (dy <= 0) { pullDistRef.current = 0; setPullDistance(0); return; }
      if (el.scrollTop > 0) { reset(); return; }
      const damped = Math.min(dy * DAMPING, MAX_PULL);
      pullDistRef.current = damped;
      setPullDistance(damped);
    };

    const onEnd = () => {
      if (!pullingRef.current) { reset(); return; }
      const dist = pullDistRef.current;
      pullingRef.current = false;
      pullDistRef.current = 0;
      setPullDistance(0);
      if (dist >= PULL_THRESHOLD && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshing(true);
        setRefreshError("");
        Promise.resolve(refetchRef.current?.())
          .catch((err) => { setRefreshError(err?.message || "Refresh failed."); })
          .finally(() => {
            refreshingRef.current = false;
            setRefreshing(false);
          });
      }
    };

    const onCancel = () => reset();

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onCancel, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [disabled]);

  return { pullDistance, refreshing, refreshError };
}