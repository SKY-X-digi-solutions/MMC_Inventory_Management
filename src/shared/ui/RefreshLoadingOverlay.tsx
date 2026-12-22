"use client";

import React, { useEffect, useState } from "react";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import {
  RefreshLoadingSource,
  STOCK_YARD_FULL_MOBILE_SOURCES,
} from "@/shared/ui/refreshLoadingSources";

const TABLET_FALLBACK_IMAGE =
  "/stock-yard-refresh-background-mobile-v2.webp";

function findResponsiveSource(
  sources: RefreshLoadingSource[],
  width: number,
  height: number
) {
  return sources.find(
    ({ width: sourceWidth, height: sourceHeight }) =>
      Math.abs(width - sourceWidth) <= 8 &&
      Math.abs(height - sourceHeight) <= 8
  );
}

function ResponsiveBackgroundPicture({
  fallbackSrc,
  sources,
  className,
}: {
  fallbackSrc: string;
  sources?: RefreshLoadingSource[];
  className: string;
}) {
  return (
    <picture style={{ display: "contents" }}>
      {sources?.map(({ src, width, height }) => (
        <source
          key={src}
          media={`(min-width: ${width - 8}px) and (max-width: ${width + 8}px) and (min-height: ${height - 8}px) and (max-height: ${height + 8}px)`}
          srcSet={src}
        />
      ))}
      <img
        aria-hidden="true"
        src={fallbackSrc}
        alt=""
        draggable={false}
        className={className}
      />
    </picture>
  );
}

interface RefreshLoadingOverlayProps {
  backgroundImage?: string;
  mobileBackgroundImage?: string;
  mobileBackgroundSources?: RefreshLoadingSource[];
  contained?: boolean;
  backgroundSize?: "cover" | "100% 100%";
}

export function RefreshLoadingOverlay({
  backgroundImage = "/dashboard-refresh-background.webp",
  mobileBackgroundImage,
  mobileBackgroundSources,
  contained = false,
  backgroundSize = "cover",
}: RefreshLoadingOverlayProps) {
  const [responsiveMobileImage, setResponsiveMobileImage] = useState(
    mobileBackgroundImage
  );
  const [responsiveTabletImage, setResponsiveTabletImage] = useState(
    TABLET_FALLBACK_IMAGE
  );

  useEffect(() => {
    const updateResponsiveImages = () => {
      const width = window.innerWidth || window.screen.width;
      const height = window.innerHeight || window.screen.height;
      const responsiveSources =
        mobileBackgroundSources ??
        (mobileBackgroundImage === TABLET_FALLBACK_IMAGE
          ? STOCK_YARD_FULL_MOBILE_SOURCES
          : undefined);

      if (mobileBackgroundImage && responsiveSources) {
        const source = findResponsiveSource(
          responsiveSources,
          width,
          height
        );
        setResponsiveMobileImage(source?.src ?? mobileBackgroundImage);
      } else {
        setResponsiveMobileImage(mobileBackgroundImage);
      }

      const tabletSource = findResponsiveSource(
        STOCK_YARD_FULL_MOBILE_SOURCES,
        width,
        height
      );
      setResponsiveTabletImage(tabletSource?.src ?? TABLET_FALLBACK_IMAGE);
    };

    updateResponsiveImages();
    window.addEventListener("resize", updateResponsiveImages);

    return () =>
      window.removeEventListener("resize", updateResponsiveImages);
  }, [mobileBackgroundImage, mobileBackgroundSources]);

  return (
    <div
      className={`${
        contained ? "absolute inset-0" : "fixed inset-0"
      } z-[100] overflow-hidden bg-[#eaf4ff]`}
    >
      {/* Static blurred dashboard background */}
      <div
        aria-hidden="true"
        className="refresh-desktop-background pointer-events-none absolute inset-0 bg-center bg-no-repeat blur-[5.6px]"
        style={{
          backgroundImage: `url('${backgroundImage}')`,
          backgroundSize,
        }}
      />

      {mobileBackgroundImage && (
        <>
          <ResponsiveBackgroundPicture
            fallbackSrc={responsiveMobileImage ?? mobileBackgroundImage}
            sources={mobileBackgroundSources}
            className="refresh-mobile-cover-background pointer-events-none absolute inset-0 h-full w-full object-cover blur-[5.6px]"
          />
          <ResponsiveBackgroundPicture
            fallbackSrc={responsiveMobileImage ?? mobileBackgroundImage}
            sources={mobileBackgroundSources}
            className="refresh-mobile-background pointer-events-none absolute inset-0 h-full w-full object-contain blur-[5.6px]"
          />
        </>
      )}

      {!mobileBackgroundImage && (
        <ResponsiveBackgroundPicture
          fallbackSrc={responsiveTabletImage}
          sources={STOCK_YARD_FULL_MOBILE_SOURCES}
          className="refresh-tablet-background pointer-events-none absolute inset-0 h-full w-full object-cover blur-[5.6px]"
        />
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-white/45"
      />

      <div className="relative z-10 h-full">
        <CircleSegmentLoader
          fullScreen={!contained}
          fillContainer={contained}
          delayMs={0}
          label="Loading..."
        />
      </div>
    </div>
  );
}