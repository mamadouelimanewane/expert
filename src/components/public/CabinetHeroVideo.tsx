"use client";

import { useEffect, useRef } from "react";

export function CabinetHeroVideo() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const element = video.current;
      if (!element) return;
      // Mode économie de données ou mouvement réduit : l'image fixe suffit, la vidéo n'est jamais téléchargée.
      const economie = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (preference.matches || economie) { element.pause(); return; }
      element.preload = "auto";
      void element.play().catch(() => {});
    };
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return <>
    <video ref={video} className="hero-cabinet-video absolute inset-0 -z-20 h-full w-full object-cover object-[65%_center]"
      poster="/media/cabinet-renaissance.webp" muted loop playsInline preload="none" aria-hidden="true">
      <source src="/media/cabinet-renaissance.mp4" type="video/mp4" />
    </video>
  </>;
}
