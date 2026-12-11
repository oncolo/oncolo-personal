"use client";
import { useEffect, useState } from "react";
import { IconPause, IconPlay } from "@/components/Icons";

const SLIDES = [
  { src: "/images/bg-1.jpg", label: "Beyaynetu & House Stews" },
  { src: "/images/bg-2.jpg", label: "Traditional Doro Wat" },
  { src: "/images/bg-3.jpg", label: "Jebena Coffee Ceremony" },
  { src: "/images/bg-4.jpg", label: "Special Kitfo & Ayib" },
];

export default function HeroBg({ variant = "hero", showControls = true }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [paused]);

  if (variant === "menu") {
    return (
      <>
        <div className="menu-bg-wrap" aria-hidden="true">
          <div className="menu-bg-sticky">
            {SLIDES.map((s, i) => (
              <img
                key={s.src}
                src={s.src}
                alt=""
                className={`menu-bg-img${i === idx ? " active" : ""}`}
              />
            ))}
          </div>
        </div>
        <div className="menu-scrim" aria-hidden="true" />
      </>
    );
  }

  return (
    <>
      <div className="hero-bg" aria-hidden="true">
        {SLIDES.map((s, i) => (
          <img
            key={s.src}
            src={s.src}
            alt=""
            className={`hero-bg-img${i === idx ? " active" : ""}`}
          />
        ))}
      </div>
      <div className="hero-scrim" aria-hidden="true" />

      {showControls && (
        <div className="hero-controls" aria-label="Background image controls" suppressHydrationWarning>
          <span className="bg-caption">{SLIDES[idx].label}</span>
          <div className="bg-dots" role="tablist" aria-label="Background slides">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                role="tab"
                aria-selected={i === idx}
                aria-label={`Slide ${i + 1}: ${s.label}`}
                className={`bg-dot${i === idx ? " active" : ""}`}
                onClick={() => setIdx(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="bg-pause"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume background slideshow" : "Pause background slideshow"}
            title={paused ? "Resume" : "Pause"}
          >
            {paused ? <IconPlay size={12} /> : <IconPause size={12} />}
          </button>
        </div>
      )}
    </>
  );
}
