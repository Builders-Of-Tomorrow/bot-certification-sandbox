import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const getHashId = (hash) => {
  try { return decodeURIComponent(hash.slice(1)); } catch { return hash.slice(1); }
};

export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map());

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    const key = location.key;
    const getMain = () => document.getElementById("main-content");
    const saved = navigationType === "POP" ? positions.current.get(key) : null;
    let restoring = !!saved;
    let resizeObserver = null;
    let mutationObserver = null;
    let observedContent = null;
    const scroll = (top, left, mainTop, mainLeft) => {
      window.scrollTo({ top, left, behavior: "instant" });
      getMain()?.scrollTo({ top: mainTop, left: mainLeft, behavior: "instant" });
    };
    const save = () => {
      if (restoring) return;
      const main = getMain();
      positions.current.set(key, {
        top: window.scrollY, left: window.scrollX,
        mainTop: main?.scrollTop || 0, mainLeft: main?.scrollLeft || 0,
      });
      if (positions.current.size > 100) positions.current.delete(positions.current.keys().next().value);
    };
    const stopRestoring = () => {
      restoring = false;
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
    const cancelRestoration = () => { stopRestoring(); save(); };
    const restore = () => {
      if (!restoring || !saved) return;
      const main = getMain();
      if (!main) return; // Auth/client loading may not have mounted the shell yet.
      if (main.firstElementChild !== observedContent) {
        observedContent = main.firstElementChild;
        resizeObserver?.disconnect();
        if (observedContent) {
          resizeObserver = new ResizeObserver(restore);
          resizeObserver.observe(observedContent);
        }
      }
      scroll(saved.top, saved.left, saved.mainTop, saved.mainLeft);
      if (main.scrollHeight - main.clientHeight >= saved.mainTop) {
        stopRestoring();
        save();
      }
    };

    if (saved) {
      mutationObserver = new MutationObserver(restore);
      mutationObserver.observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
      restore();
    } else scroll(0, 0, 0, 0);

    // Capture scroll even when the main container mounts after this effect.
    // Back restoration stops as soon as the user chooses a new position.
    window.addEventListener("scroll", save, { passive: true });
    document.addEventListener("scroll", save, true);
    document.addEventListener("touchstart", cancelRestoration, { passive: true });
    document.addEventListener("wheel", cancelRestoration, { passive: true });
    document.addEventListener("pointerdown", cancelRestoration, { passive: true });
    document.addEventListener("keydown", cancelRestoration);
    const frame = requestAnimationFrame(() => {
      if (saved) restore();
      else if (location.hash) document.getElementById(getHashId(location.hash))?.scrollIntoView({ block: "start" });
    });
    return () => {
      stopRestoring();
      if (!positions.current.has(key)) save();
      window.removeEventListener("scroll", save);
      document.removeEventListener("scroll", save, true);
      document.removeEventListener("touchstart", cancelRestoration);
      document.removeEventListener("wheel", cancelRestoration);
      document.removeEventListener("pointerdown", cancelRestoration);
      document.removeEventListener("keydown", cancelRestoration);
      cancelAnimationFrame(frame);
    };
  }, [location.key, location.pathname, location.hash, navigationType]);

  return null;
}
