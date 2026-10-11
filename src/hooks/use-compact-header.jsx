import { useEffect, useState } from "react";

// Match the mobile navigation/tablet boundary and short landscape screens.
const QUERY = "(max-width: 1023px), (max-height: 500px) and (orientation: landscape)";

export function useCompactHeader() {
  const [compact, setCompact] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(QUERY).matches
  );
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return compact;
}
