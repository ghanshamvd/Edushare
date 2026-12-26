"use client";
import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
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
    [paused, pause] = useState(false),
    [hover, setHover] = useState(false);
  const x = useRef<number | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => pause(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (hover || paused) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % quotes.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [paused, hover, index]);
  const shift = (by: number) =>
    setIndex((i) => (i + by + quotes.length) % quotes.length);
  const [line, Art] = quotes[index];
  return (
    <section
      className="inspiration"
      aria-label="Study quotes"
      aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => (x.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x.current !== null) {
          const dx = e.changedTouches[0].clientX - x.current;
          if (Math.abs(dx) > 45) shift(dx > 0 ? -1 : 1);
          x.current = null;
          setHover(false);
        }
      }}
    >
      <div className="thought-mark">
        <Quote size={25} fill="currentColor" /> Study break
      </div>
      <div className="thought-space" aria-live={paused ? "polite" : "off"}>
        {quotes.map(([text]) => (
          <span aria-hidden="true" key={text}>
            {text}
          </span>
        ))}
        <h1 key={index}>{line}</h1>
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
        <button
          className="pause-quote"
          aria-label={paused ? "Play quotes" : "Pause quotes"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
    </section>
  );
}
