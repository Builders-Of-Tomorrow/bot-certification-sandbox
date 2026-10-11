import React from "react";

const PARTICLES = [
  [6, 12, 3, 0.28, 0],
  [14, 32, 2, 0.44, 1.8],
  [21, 18, 2, 0.34, 3.4],
  [29, 48, 3, 0.52, 0.7],
  [37, 24, 2, 0.38, 2.6],
  [45, 9, 2, 0.32, 4.1],
  [52, 35, 3, 0.58, 1.2],
  [61, 16, 2, 0.4, 3.1],
  [69, 43, 2, 0.35, 0.3],
  [76, 20, 3, 0.5, 2.2],
  [84, 37, 2, 0.42, 4.4],
  [93, 14, 2, 0.3, 1.5],
  [11, 67, 2, 0.32, 3.7],
  [24, 78, 3, 0.46, 0.9],
  [41, 62, 2, 0.36, 2.9],
  [58, 74, 2, 0.4, 1.1],
  [73, 66, 3, 0.48, 4.8],
  [89, 81, 2, 0.34, 2.1],
];

export default function CommandDeckBackdrop() {
  return (
    <div className="cc-environment" aria-hidden="true">
      <div className="cc-arch cc-arch-outer" />
      <div className="cc-arch cc-arch-inner" />
      <div className="cc-light-rail cc-light-rail-left" />
      <div className="cc-light-rail cc-light-rail-right" />
      <div className="cc-depth-haze" />

      <div className="cc-star-field">
        {PARTICLES.map(([left, top, size, opacity, delay], index) => (
          <span
            key={index}
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: `${size}px`,
              height: `${size}px`,
              opacity,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </div>

      <div className="cc-horizon-core">
        <span className="cc-horizon-ring cc-horizon-ring-1" />
        <span className="cc-horizon-ring cc-horizon-ring-2" />
        <span className="cc-horizon-ring cc-horizon-ring-3" />
        <span className="cc-horizon-light" />
      </div>

      <div className="cc-floor-plane">
        <span className="cc-floor-beam cc-floor-beam-1" />
        <span className="cc-floor-beam cc-floor-beam-2" />
        <span className="cc-floor-beam cc-floor-beam-3" />
      </div>

      <div className="cc-vignette" />
    </div>
  );
}
