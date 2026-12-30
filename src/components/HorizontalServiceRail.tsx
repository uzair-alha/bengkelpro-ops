"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  animate,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { Reveal } from "@/components/Reveal";

export interface EditorialServiceItem {
  title: string;
  duration: string;
  startingPrice: string;
  image: string;
  description: string;
}

interface HorizontalServiceRailProps {
  items: EditorialServiceItem[];
}

function ServiceSlideCard({
  item,
  index,
  containerRef,
  isDraggingRef,
}: {
  item: EditorialServiceItem;
  index: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  isDraggingRef: React.MutableRefObject<boolean>;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollXProgress } = useScroll({
    target: cardRef,
    container: containerRef,
    axis: "x",
    offset: ["start end", "end start"],
  });

  const smoothX = useSpring(scrollXProgress, {
    stiffness: 90,
    damping: 24,
    mass: 0.75,
  });

  const imageShift = useTransform(smoothX, [0, 1], ["-10%", "10%"]);
  const cardLift = useTransform(smoothX, [0, 0.24, 0.76, 1], [20, 0, 0, 20]);
  const cardScale = useTransform(smoothX, [0, 0.24, 0.76, 1], [0.96, 1, 1, 0.96]);
  const cardOpacity = useTransform(smoothX, [0, 0.2, 0.8, 1], [0.6, 1, 1, 0.6]);

  return (
    <motion.article
      ref={cardRef}
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 42 }}
      whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: prefersReduced ? 0.2 : 0.9,
        delay: index * 0.14,
        ease: [0.16, 1, 0.3, 1],
      }}
      style={
        prefersReduced
          ? undefined
          : { y: cardLift, scale: cardScale, opacity: cardOpacity }
      }
      className="group flex w-[84vw] shrink-0 snap-start flex-col border border-[var(--border-hairline)] bg-white transition-colors duration-300 hover:border-[var(--border-strong)] sm:w-[420px] lg:w-[468px]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-raised)]">
        <motion.div
          style={prefersReduced ? undefined : { x: imageShift }}
          className="h-full w-full scale-[1.22]"
        >
          <img
            src={item.image}
            alt={item.title}
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        </motion.div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
        <div>
          <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-3.5">
            <span className="text-xs text-[var(--fg-muted)]">Estimasi {item.duration}</span>
            <span className="tabular-nums text-sm font-medium text-[var(--fg-ink)]">
              Mulai {item.startingPrice}
            </span>
          </div>

          <h3 className="mt-4 text-xl font-medium leading-snug tracking-[-0.015em] text-[var(--fg-ink)]">
            {item.title}
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg-sec)]">{item.description}</p>
        </div>

        <div className="mt-6 border-t border-[var(--border-hairline)] pt-4">
          <Link
            href="/booking"
            onClick={(e) => {
              if (isDraggingRef.current) {
                e.preventDefault();
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--fg-ink)] transition-colors duration-300 group-hover:text-[var(--accent-brake)]"
          >
            <span>Booking layanan</span>
            <ChevronRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

export function HorizontalServiceRail({ items }: HorizontalServiceRailProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const pointerDownRef = useRef(false);
  const scrollAnimRef = useRef<ReturnType<typeof animate> | null>(null);

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [isAnimatingScroll, setIsAnimatingScroll] = useState(false);

  const { scrollXProgress } = useScroll({ container: railRef });
  const smoothProgress = useSpring(scrollXProgress, {
    stiffness: 100,
    damping: 26,
    mass: 0.65,
  });
  const minFraction = 1 / Math.max(items.length, 1);
  const barScaleX = useTransform(smoothProgress, [0, 1], [minFraction, 1]);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    const syncScrollState = () => {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      setCanPrev(el.scrollLeft > 8);
      setCanNext(el.scrollLeft < maxScroll - 8);

      if (maxScroll <= 0) {
        setActiveIndex(0);
      } else {
        const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
        setActiveIndex(Math.round(ratio * (items.length - 1)));
      }
    };

    syncScrollState();
    el.addEventListener("scroll", syncScrollState, { passive: true });
    window.addEventListener("resize", syncScrollState, { passive: true });
    return () => {
      scrollAnimRef.current?.stop();
      el.removeEventListener("scroll", syncScrollState);
      window.removeEventListener("resize", syncScrollState);
    };
  }, [items.length]);

  function scrollByCard(direction: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    scrollAnimRef.current?.stop();

    const firstCard = el.querySelector("article");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 24 : 468;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, el.scrollLeft + direction * step));

    setIsAnimatingScroll(true);
    scrollAnimRef.current = animate(el.scrollLeft, target, {
      duration: 0.85,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        el.scrollLeft = latest;
      },
      onComplete: () => {
        setIsAnimatingScroll(false);
      },
    });
  }

  function handleMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = railRef.current;
    if (!el) return;
    scrollAnimRef.current?.stop();
    setIsAnimatingScroll(false);
    pointerDownRef.current = true;
    isDraggingRef.current = false;
    dragStartXRef.current = e.pageX;
    dragStartScrollRef.current = el.scrollLeft;
    setIsGrabbing(true);
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = railRef.current;
    if (!pointerDownRef.current || !el) return;
    const delta = e.pageX - dragStartXRef.current;
    if (Math.abs(delta) > 6) {
      isDraggingRef.current = true;
    }
    el.scrollLeft = dragStartScrollRef.current - delta;
  }

  function endDrag() {
    pointerDownRef.current = false;
    setIsGrabbing(false);
    window.setTimeout(() => {
      isDraggingRef.current = false;
    }, 60);
  }

  return (
    <section
      id="layanan"
      className="mx-auto max-w-7xl scroll-mt-24 overflow-x-clip px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
    >
      {/* Balanced Top Header + Sharp 0px Scroll Controls */}
      <Reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h2 className="text-3xl font-medium leading-[1.15] tracking-[-0.02em] text-[var(--fg-ink)] sm:text-[34px]">
            Layanan berdasarkan kebutuhan mesin
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-sec)] sm:text-base">
            Setiap kendaraan melewati pemeriksaan fisik 9 titik bersama Service Advisor sebelum naik
            lift pit.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <span className="tabular-nums text-xs font-medium text-[var(--fg-muted)]">
            {activeIndex + 1} / {items.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Layanan sebelumnya"
              className="inline-flex h-11 w-11 items-center justify-center border border-[var(--border-hairline)] bg-white text-[var(--fg-ink)] transition-colors duration-300 hover:border-[var(--fg-ink)] hover:bg-[var(--fg-ink)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--border-hairline)] disabled:hover:bg-white disabled:hover:text-[var(--fg-ink)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Layanan berikutnya"
              className="inline-flex h-11 w-11 items-center justify-center border border-[var(--border-hairline)] bg-white text-[var(--fg-ink)] transition-colors duration-300 hover:border-[var(--fg-ink)] hover:bg-[var(--fg-ink)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--border-hairline)] disabled:hover:bg-white disabled:hover:text-[var(--fg-ink)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Reveal>

      {/* Single-Row Horizontal Scrollable Rail with Scroll-Linked Parallax */}
      <div
        ref={railRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        className={`mt-10 flex gap-6 overflow-x-auto pb-4 pt-1 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isGrabbing
            ? "cursor-grabbing snap-none"
            : isAnimatingScroll
              ? "cursor-grab snap-none"
              : "cursor-grab snap-x snap-mandatory"
        }`}
      >
        {items.map((srv, idx) => (
          <ServiceSlideCard
            key={srv.title}
            item={srv}
            index={idx}
            containerRef={railRef}
            isDraggingRef={isDraggingRef}
          />
        ))}
      </div>

      {/* Live Scroll-Synced 0px Progress Track */}
      <div className="mt-6 flex items-center gap-4">
        <div className="relative h-[2px] flex-1 overflow-hidden bg-[var(--border-hairline)]">
          <motion.div
            style={{ scaleX: barScaleX, transformOrigin: "left" }}
            className="h-full w-full bg-[var(--accent-brake)]"
          />
        </div>
        <span className="hidden text-xs text-[var(--fg-muted)] sm:inline">
          Geser ke samping untuk melihat seluruh layanan
        </span>
      </div>
    </section>
  );
}
