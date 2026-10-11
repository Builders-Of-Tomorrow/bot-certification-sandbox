import React from "react";
import { useLocation, useNavigationType, useOutlet } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * MobileRouteTransition — native-feeling card-stack route transitions on
 * mobile (<768px). Desktop and reduced-motion users get a plain outlet.
 *
 * Direction is derived from useNavigationType():
 *   PUSH  (forward navigation) → new card enters from the right, current shifts left.
 *   POP / REPLACE              → a neutral cross-fade (no horizontal slide).
 *
 * POP is kept neutral because useNavigationType() reports POP for BOTH browser
 * Back and Forward — they cannot be distinguished without unreliable history
 * indexing, so we don't claim a Back/Forward direction for POP.
 *
 * useOutlet() captures the current route element so the exiting card keeps
 * rendering its original content during the exit animation (no content swap).
 * mode="popLayout" pops the exiting card out of flow so the entering card takes
 * its place without layout jumping. The exiting card has pointer-events:none so
 * only the active (entering) page accepts interaction. Browser history, query
 * strings, and hashes are untouched. Desktop rendering is unchanged.
 */
export default function MobileRouteTransition() {
  const isMobile = useIsMobile();
  const reduce = useReducedMotion();
  const location = useLocation();
  const navType = useNavigationType();
  const outlet = useOutlet();

  if (!isMobile || reduce) {
    return outlet;
  }

  const isPush = navType === "PUSH";

  const variants = {
    enter: (push) => ({
      x: push ? "100%" : 0,
      opacity: push ? 1 : 0,
    }),
    center: { x: 0, opacity: 1, pointerEvents: "auto" },
    exit: (push) => ({
      x: push ? "-25%" : 0,
      opacity: push ? 1 : 0,
      pointerEvents: "none",
    }),
  };

  return (
    <div className="bot-route-frame relative w-full min-w-0 max-w-full">
      <AnimatePresence mode="popLayout" initial={false} custom={isPush}>
        <motion.div
          className="w-full min-w-0 max-w-full"
          key={location.pathname}
          custom={isPush}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.26, ease: [0.4, 0, 0.2, 1] }}
        >
          {outlet}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}