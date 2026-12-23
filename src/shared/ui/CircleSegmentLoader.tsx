"use client";

import React, { useEffect, useId, useState } from "react";

interface CircleSegmentLoaderProps {
  label?: string;
  fullScreen?: boolean;
  compact?: boolean;
  delayMs?: number;
  className?: string;
  fillContainer?: boolean;
}

interface SpokedGearSpec {
  teeth: number;
  outerR: number;
  rootR: number;
  rimInnerR: number;
  hubOuterR: number;
  hubInnerR: number;
  spokeWidth: number;
  phaseDeg: number;
  spokeStartDeg: number;
}

const DEG = Math.PI / 180;
const fmt = (n: number) => n.toFixed(2);

/**
 * Generates a single watertight even-odd SVG path for a 3-spoke spur gear
 * centered at (0, 0) so CSS rotation around the center has zero wobble.
 */
function buildSpokedGearPath(spec: SpokedGearSpec): string {
  const {
    teeth,
    outerR,
    rootR,
    rimInnerR,
    hubOuterR,
    hubInnerR,
    spokeWidth,
    phaseDeg,
    spokeStartDeg,
  } = spec;

  const pitch = (Math.PI * 2) / teeth;
  const phase = phaseDeg * DEG;
  const halfBase = pitch * 0.255;
  const halfTip = pitch * 0.172;

  const pt = (r: number, angle: number): [number, number] => [
    r * Math.cos(angle),
    r * Math.sin(angle),
  ];

  // 1. Outer spur-gear contour
  const parts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const center = phase + i * pitch;
    const [b1x, b1y] = pt(rootR, center - halfBase);
    const [t1x, t1y] = pt(outerR, center - halfTip);
    const [t2x, t2y] = pt(outerR, center + halfTip);
    const [b2x, b2y] = pt(rootR, center + halfBase);

    if (i === 0) {
      parts.push(`M ${fmt(b1x)} ${fmt(b1y)}`);
    } else {
      parts.push(`A ${fmt(rootR)} ${fmt(rootR)} 0 0 1 ${fmt(b1x)} ${fmt(b1y)}`);
    }
    parts.push(`L ${fmt(t1x)} ${fmt(t1y)}`);
    parts.push(`A ${fmt(outerR)} ${fmt(outerR)} 0 0 1 ${fmt(t2x)} ${fmt(t2y)}`);
    parts.push(`L ${fmt(b2x)} ${fmt(b2y)}`);
  }
  const [firstX, firstY] = pt(rootR, phase - halfBase);
  parts.push(`A ${fmt(rootR)} ${fmt(rootR)} 0 0 1 ${fmt(firstX)} ${fmt(firstY)} Z`);

  // 2. Three cutout windows creating 3 uniform parallel radial spokes
  const halfSpoke = spokeWidth / 2;
  const rimOffset = Math.asin(halfSpoke / rimInnerR);
  const hubOffset = Math.asin(halfSpoke / hubOuterR);
  const spokeStep = (Math.PI * 2) / 3;
  const spokeBase = spokeStartDeg * DEG;

  for (let k = 0; k < 3; k++) {
    const aStart = spokeBase + k * spokeStep;
    const aEnd = aStart + spokeStep;

    const [o1x, o1y] = pt(rimInnerR, aStart + rimOffset);
    const [o2x, o2y] = pt(rimInnerR, aEnd - rimOffset);
    const [i2x, i2y] = pt(hubOuterR, aEnd - hubOffset);
    const [i1x, i1y] = pt(hubOuterR, aStart + hubOffset);

    parts.push(
      `M ${fmt(o1x)} ${fmt(o1y)} ` +
        `A ${fmt(rimInnerR)} ${fmt(rimInnerR)} 0 0 1 ${fmt(o2x)} ${fmt(o2y)} ` +
        `L ${fmt(i2x)} ${fmt(i2y)} ` +
        `A ${fmt(hubOuterR)} ${fmt(hubOuterR)} 0 0 0 ${fmt(i1x)} ${fmt(i1y)} Z`
    );
  }

  // 3. Center hub bore hole
  parts.push(
    `M ${fmt(hubInnerR)} 0 ` +
      `A ${fmt(hubInnerR)} ${fmt(hubInnerR)} 0 1 0 ${fmt(-hubInnerR)} 0 ` +
      `A ${fmt(hubInnerR)} ${fmt(hubInnerR)} 0 1 0 ${fmt(hubInnerR)} 0 Z`
  );

  return parts.join(" ");
}

// Exact percentage placement inside the 160×160 box:
// Large gear center (53.97, 97.38) with 100×100 local viewBox (-50..50)
// Small gear center (117.23, 51.42) with 80×80 local viewBox (-40..40)
const LARGE_GEAR_BOX_STYLE: React.CSSProperties = {
  left: "2.48%",
  top: "29.61%",
  width: "62.5%",
  height: "62.5%",
};

const SMALL_GEAR_BOX_STYLE: React.CSSProperties = {
  left: "48.27%",
  top: "7.14%",
  width: "50%",
  height: "50%",
};

const LARGE_GEAR_PATH = buildSpokedGearPath({
  teeth: 16,
  outerR: 49.0,
  rootR: 39.2,
  rimInnerR: 30.8,
  hubOuterR: 13.6,
  hubInnerR: 6.8,
  spokeWidth: 6.2,
  phaseDeg: 0,
  spokeStartDeg: 0,
});

const SMALL_GEAR_PATH = buildSpokedGearPath({
  teeth: 12,
  outerR: 37.8,
  rootR: 28.4,
  rimInnerR: 21.6,
  hubOuterR: 11.4,
  hubInnerR: 5.4,
  spokeWidth: 5.2,
  phaseDeg: -9,
  spokeStartDeg: 20,
});

export const CircleSegmentLoader: React.FC<CircleSegmentLoaderProps> = React.memo(
  function CircleSegmentLoader({
    label = "Loading...",
    fullScreen = false,
    compact = false,
    delayMs,
    className = "",
    fillContainer = false,
  }) {
    const effectiveDelay = delayMs ?? 0;
    const [visible, setVisible] = useState(effectiveDelay <= 0);
    const uid = useId().replace(/:/g, "");
    const largeGradId = `mmc-gear-lg-${uid}`;
    const smallGradId = `mmc-gear-sm-${uid}`;

    useEffect(() => {
      if (effectiveDelay <= 0) {
        setVisible(true);
        return;
      }

      setVisible(false);

      const timer = window.setTimeout(() => {
        setVisible(true);
      }, effectiveDelay);

      return () => window.clearTimeout(timer);
    }, [effectiveDelay]);

    if (!visible) return null;

    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        className={`flex flex-col items-center justify-center text-center ${
          fillContainer
            ? "absolute inset-0"
            : fullScreen
              ? "fixed inset-0 min-h-dvh px-4"
              : compact
                ? "w-full min-h-40 px-4 py-6"
                : "w-full min-h-[calc(100dvh-5rem)] px-4"
        } ${className}`}
      >
        {/* Two independent GPU-composited HTML layers so rotation runs on the compositor thread without main-thread freezing */}
        <div
          aria-hidden="true"
          className={`loading-circle-image relative block shrink-0 select-none ${
            compact ? "h-24 w-24" : "h-40 w-40"
          }`}
        >
          {/* Larger 16-tooth gear (bottom-left) — rotates clockwise */}
          <div
            className="loading-gear-layer loading-gear-cw"
            style={LARGE_GEAR_BOX_STYLE}
          >
            <svg
              viewBox="-50 -50 100 100"
              className="block h-full w-full overflow-visible"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id={largeGradId}
                  x1="-49"
                  y1="32"
                  x2="49"
                  y2="-24"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#9ED8FA" />
                  <stop offset="30%" stopColor="#35C2FA" />
                  <stop offset="65%" stopColor="#2068F4" />
                  <stop offset="100%" stopColor="#1239E0" />
                </linearGradient>
              </defs>
              <path
                d={LARGE_GEAR_PATH}
                fill={`url(#${largeGradId})`}
                fillRule="evenodd"
              />
            </svg>
          </div>

          {/* Smaller 12-tooth gear (top-right) — rotates anticlockwise in exact 4:3 sync */}
          <div
            className="loading-gear-layer loading-gear-ccw"
            style={SMALL_GEAR_BOX_STYLE}
          >
            <svg
              viewBox="-40 -40 80 80"
              className="block h-full w-full overflow-visible"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id={smallGradId}
                  x1="-38"
                  y1="26"
                  x2="38"
                  y2="-20"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#9ED8FA" />
                  <stop offset="30%" stopColor="#35C2FA" />
                  <stop offset="65%" stopColor="#2068F4" />
                  <stop offset="100%" stopColor="#1239E0" />
                </linearGradient>
              </defs>
              <path
                d={SMALL_GEAR_PATH}
                fill={`url(#${smallGradId})`}
                fillRule="evenodd"
              />
            </svg>
          </div>
        </div>

        <span className="mt-4 font-semibold text-blue-700">{label}</span>
      </div>
    );
  }
);
