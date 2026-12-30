"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type HorizontalScrollRegionProps = {
  children: ReactNode;
  locale: Locale;
  className?: string;
  frameClassName?: string;
  scrollClassName?: string;
  hintClassName?: string;
  showHint?: boolean;
};

const SCROLL_HINT_COPY: Record<Locale, string> = {
  ja: "横にスクロールして全列を表示",
  zh: "左右滑动查看完整数据",
  "zh-Hant": "左右滑動查看完整資料",
  ko: "좌우로 스크롤하여 전체 열 보기",
  en: "Scroll horizontally to view all columns",
};

export function HorizontalScrollRegion({
  children,
  locale,
  className,
  frameClassName,
  scrollClassName,
  hintClassName,
  showHint = true,
}: HorizontalScrollRegionProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;

    const sync = () => {
      const overflow = node.scrollWidth - node.clientWidth > 2;
      const moreRight = node.scrollLeft + node.clientWidth < node.scrollWidth - 2;
      setHasOverflow(overflow);
      setCanScrollRight(overflow && moreRight);
    };

    sync();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(node);
    if (node.firstElementChild) {
      observer?.observe(node.firstElementChild);
    }
    node.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });

    return () => {
      observer?.disconnect();
      node.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return (
    <div className={className}>
      {showHint && hasOverflow ? (
        <div
          aria-hidden="true"
          className={`mb-1.5 flex items-center justify-end gap-1 text-[11px] font-medium text-slate-400 ${hintClassName ?? ""}`}
        >
          <ArrowLeftRight className="h-3 w-3 shrink-0" />
          <span>{SCROLL_HINT_COPY[locale]}</span>
        </div>
      ) : null}
      <div className={`relative ${frameClassName ?? ""}`}>
        <div ref={scrollerRef} className={`overflow-x-auto ${scrollClassName ?? ""}`}>
          {children}
        </div>
        {canScrollRight ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-[2] w-8 bg-gradient-to-l from-white via-white/80 to-transparent"
          />
        ) : null}
      </div>
    </div>
  );
}
