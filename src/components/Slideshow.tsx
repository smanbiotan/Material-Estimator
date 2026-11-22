"use client";

import { useEffect, useState } from "react";

export interface Slide {
  src: string;
  alt: string;
  label: string;
}

/**
 * Hero slideshow: each image slides in from the right every few seconds with a slow zoom.
 * No controls. Pauses while hovered, and stays on the first slide for users who prefer reduced motion.
 */
export function Slideshow({ slides, interval = 3500, children }: { slides: Slide[]; interval?: number; children?: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      setIndex((i) => {
        setPrev(i);
        return (i + 1) % slides.length;
      });
    }, interval);
    return () => clearInterval(t);
  }, [paused, interval, slides.length]);

  return (
    <section
      className="relative isolate overflow-hidden rounded-2xl bg-slate-900"
      aria-roledescription="carousel"
      aria-label="Highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative h-[440px] sm:h-[500px] lg:h-[560px]">
        {slides.map((s, i) => {
          const state = i === index ? "current" : i === prev ? "leaving" : "waiting";
          return (
            <div
              key={s.src}
              aria-hidden={i !== index}
              className={`absolute inset-0 overflow-hidden ${
                state === "current"
                  ? "z-10 translate-x-0 transition-transform duration-[900ms] ease-out"
                  : state === "leaving"
                    ? "z-0 -translate-x-1/4 transition-transform duration-[900ms] ease-out"
                    : "z-0 translate-x-full"
              }`}
            >
              <img
                src={s.src}
                alt={s.alt}
                className={`h-full w-full object-cover ${state === "current" ? "animate-kenburns" : ""}`}
              />
            </div>
          );
        })}
        <div className="absolute inset-0 z-20 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/5" />
      </div>

      <div className="absolute inset-0 z-30 flex flex-col justify-end p-6 sm:p-10">
        <div className="animate-fadeup">{children}</div>
      </div>

      <div key={index} className="absolute right-4 top-4 z-30 animate-fadeup rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-white backdrop-blur">
        {slides[index].label}
      </div>
    </section>
  );
}
