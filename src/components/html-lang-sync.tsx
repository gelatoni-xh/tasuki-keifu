"use client";

import { useEffect, useLayoutEffect } from "react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

type HtmlLangSyncProps = {
  lang: string;
};

export function HtmlLangSync({ lang }: HtmlLangSyncProps) {
  useIsomorphicLayoutEffect(() => {
    if (document.documentElement.lang !== lang) {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  return null;
}
