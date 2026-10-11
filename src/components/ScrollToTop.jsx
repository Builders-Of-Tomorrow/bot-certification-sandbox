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
    const main = document.getElementById("main-content");
    const key = location.key;
    const saved = navigationType === "POP" ? positions.current.get(key) : null;
    const scroll = (top, left, mainTop, mainLeft) => {
      window.scrollTo({ top, left, behavior: "instant" });
      main?.scrollTo({ top: mainTop, left: mainLeft, behavior: "instant" });
    };
    if (saved) scroll(saved.top, saved.left, saved.mainTop, saved.mainLeft);
    else scroll(0, 0, 0, 0);

    let restoring = !!saved;
    const save = () => {
      if (restoring) return;
      positions.current.set(key, {
        top: window.scrollY, left: window.scrollX,
        mainTop: main?.scrollTop || 0, mainLeft: main?.scrollLeft || 0,
      });
      if (positions.current.size > 100) positions.current.delete(positions.current.keys().next().value);
    };
    // Capture actual positions for Back/Forward rather than retaining whichever
    // page happened to last use the shared main container.
    window.addEventListener("scroll", save, { passive: true });
    main?.addEventListener("scroll", save, { passive: true });
    const restore = () => {
      if (!restoring || !saved) return;
      scroll(saved.top, saved.left, saved.mainTop, saved.mainLeft);
      if (!main || main.scrollHeight - main.clientHeight >= saved.mainTop) {
        restoring = false;
        save();
      }
    };
    const stopRestoring = () => { restoring = false; };
    const observer = saved && main?.firstElementChild ? new ResizeObserver(restore) : null;
    if (observer) observer.observe(main.firstElementChild);
    main?.addEventListener("touchstart", stopRestoring, { passive: true });
    main?.addEventListener("wheel", stopRestoring, { passive: true });
    const timeout = saved ? setTimeout(() => { restoring = false; save(); observer?.disconnect(); }, 2000) : null;
    const frame = requestAnimationFrame(() => {
      if (saved) restore();
      else if (location.hash) document.getElementById(getHashId(location.hash))?.scrollIntoView({ block: "start" });
    });
    return () => {
      restoring = false;
      save();
      observer?.disconnect();
      if (timeout) clearTimeout(timeout);
      main?.removeEventListener("touchstart", stopRestoring);
      main?.removeEventListener("wheel", stopRestoring);
      window.removeEventListener("scroll", save);
      main?.removeEventListener("scroll", save);
      cancelAnimationFrame(frame);
    };
  }, [location.key, location.pathname, location.hash, navigationType]);

  return null;
}
