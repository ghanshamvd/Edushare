"use client";
import "./quotes.css";
import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Quote,
  BookOpen,
  Orbit,
  Lightbulb,
  GraduationCap,
} from "lucide-react";
const quotes = [
  ["The best notes are the ones that help someone else.", BookOpen],
  ["A good question can teach a whole room.", Lightbulb],
  ["Every big discovery starts with a little curiosity.", Orbit],
  ["Teach what you just learned. It will stay with you longer.", GraduationCap],
] as const;
export default function Quotes() {
  const [index, setIndex] = useState(0),
    [reduced, setReduced] = useState(false);
  const x = useRef<number | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % quotes.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [reduced, index]);
  const shift = (by: number) =>
    setIndex((i) => (i + by + quotes.length) % quotes.length);
  const [line, Art] = quotes[index];
  return (
    <section
      className="inspiration"
      aria-label="Study quotes"
      aria-roledescription="carousel"
      onTouchStart={(e) => (x.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x.current !== null) {
          const dx = e.changedTouches[0].clientX - x.current;
          if (Math.abs(dx) > 45) shift(dx > 0 ? -1 : 1);
          x.current = null;
        }
      }}
    >
      <div className="thought-mark">
        <Quote size={25} fill="currentColor" /> Study break
      </div>
      <div className="thought-space" aria-live={reduced ? "polite" : "off"}>
        {quotes.map(([text]) => (
          <span aria-hidden="true" key={text}>
            {text}
          </span>
        ))}
        <h1 key={index} aria-label={line}>
          {Array.from(line, (letter, i) => (
            <span
              aria-hidden="true"
              key={i}
              style={{ animationDelay: i * 48 + "ms" }}
            >
              {letter}
            </span>
          ))}
        </h1>
      </div>
      <div className="orbit-art" aria-hidden="true">
        <Art key={index} size={82} strokeWidth={1.35} />
      </div>
      <div className="slide-controls">
        <button aria-label="Previous quote" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        {quotes.map(([q], i) => (
          <button
            key={q}
            className="dot-control"
            aria-label={"Quote " + (i + 1)}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            <i />
          </button>
        ))}
        <button aria-label="Next quote" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
