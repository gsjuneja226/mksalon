"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import { HeroSvgFallback } from "./hero-svg-fallback";

const HeroSparkleCanvas = dynamic(() => import("./hero-sparkle-canvas"), {
  ssr: false,
  loading: () => <HeroSvgFallback />,
});

export function Hero3D() {
  return (
    <React.Suspense fallback={<HeroSvgFallback />}>
      <HeroSparkleCanvas />
    </React.Suspense>
  );
}
