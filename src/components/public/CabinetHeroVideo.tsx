"use client";

import { useEffect, useRef } from "react";

export function CabinetHeroVideo() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const element = video.current;
      if (!element) return;
      if (preference.matches) element.pause();
      else void element.play().catch(() => {});
    };
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return <>
    <video ref={video} className="hero-cabinet-video absolute inset-0 -z-20 h-full w-full object-cover object-[65%_center]"
      poster="/media/cabinet-renaissance.webp" muted loop playsInline autoPlay preload="auto" aria-hidden="true">
      <source src="/media/cabinet-renaissance.mp4" type="video/mp4" />
    </video>
  </>;
}
