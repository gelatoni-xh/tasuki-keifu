"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type ShareBarProps = {
  locale: Locale;
  url: string;
  title: string;
  shareText?: string;
};

type ShareAction = {
  id: string;
  label: string;
  href: string;
  accent?: boolean;
};

function buildShareActions(locale: Locale, url: string, title: string, shareText: string): ShareAction[] {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(shareText);

  switch (locale) {
    case "zh":
      return [
        {
          id: "weibo",
          label: "分享到微博",
          href: `https://service.weibo.com/share/share.php?url=${encodedUrl}&title=${encodedText}`,
          accent: true,
        },
        {
          id: "x",
          label: "X",
          href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
        },
      ];
    case "zh-Hant":
      return [
        {
          id: "threads",
          label: "Threads",
          href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${shareText} ${url}`)}`,
          accent: true,
        },
        {
          id: "line",
          label: "LINE",
          href: `https://social-plugins.line.me/lineit/share?url=${encodedUrl}`,
        },
        {
          id: "facebook",
          label: "Facebook",
          href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
        },
      ];
    case "ko":
      return [
        {
          id: "naver",
          label: "Naver 공유",
          href: `https://share.naver.com/web/shareView?url=${encodedUrl}&title=${encodedTitle}`,
          accent: true,
        },
        {
          id: "threads",
          label: "Threads",
          href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${shareText} ${url}`)}`,
        },
        {
          id: "x",
          label: "X",
          href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}&hashtags=${encodeURIComponent("하코네역전,마라톤")}`,
        },
      ];
    case "en":
      return [
        {
          id: "x",
          label: "Share on X",
          href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}&hashtags=HakoneEkiden,Ekiden`,
          accent: true,
        },
        {
          id: "reddit",
          label: "Reddit",
          href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
        },
      ];
    default:
      return [
        {
          id: "x",
          label: "Xでシェア",
          href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}&hashtags=${encodeURIComponent("箱根駅伝,大学駅伝,襷の系譜")}`,
          accent: true,
        },
        {
          id: "line",
          label: "LINE",
          href: `https://social-plugins.line.me/lineit/share?url=${encodedUrl}`,
        },
        {
          id: "hatena",
          label: "はてブ",
          href: `https://b.hatena.ne.jp/entry/panel/?url=${encodedUrl}&btitle=${encodedTitle}`,
        },
      ];
  }
}

const COPY_LABELS: Record<Locale, { idle: string; copied: string; heading: string }> = {
  ja: { idle: "リンクをコピー", copied: "コピーしました", heading: "シェア" },
  zh: { idle: "复制文案与链接（小红书/知乎/微信）", copied: "已复制", heading: "分享" },
  "zh-Hant": { idle: "複製連結", copied: "已複製", heading: "分享" },
  ko: { idle: "링크 복사", copied: "복사됨", heading: "공유" },
  en: { idle: "Copy Link", copied: "Copied", heading: "Share" },
};

export function ShareBar({ locale, url, title, shareText }: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const textToShare = shareText ?? title;
  const actions = buildShareActions(locale, url, title, textToShare);
  const copyLabels = COPY_LABELS[locale];

  async function handleCopy() {
    const payload = locale === "zh" ? `${textToShare} ${url}` : url;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard is unavailable
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        {copyLabels.heading}
      </span>
      {actions.map((action) => (
        <a
          key={action.id}
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className={
            action.accent
              ? "inline-flex items-center rounded-full bg-[#0c1117] px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-700"
              : "inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
          }
        >
          {action.label}
        </a>
      ))}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? copyLabels.copied : copyLabels.idle}
      </button>
    </div>
  );
}
