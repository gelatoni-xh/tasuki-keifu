import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { TasukiGridGame } from "@/components/tasuki-grid-game";
import { isLocale, type Locale } from "@/lib/i18n";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";
import { getTasukiGridPuzzle } from "@/lib/tasuki-grid";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ practice?: string }>;
};

const META_BY_LOCALE: Record<Locale, { title: string; description: string; keywords: string[] }> = {
  ja: {
    title: "襷グリッド | 毎日更新・駅伝選手3×3系譜クイズ",
    description: "高校・大学・実業団・持ちタイムの2条件から駅伝選手を当てる3×3デイリークイズ「襷グリッド」。結果をXでシェアして箱根駅伝ファンと競おう！",
    keywords: ["襷グリッド", "箱根駅伝 クイズ", "大学駅伝 ゲーム", "駅伝 3x3", "襷の系譜"],
  },
  zh: {
    title: "襷グリッド | 每日日本驿传选手 3×3 九宫格猜人挑战",
    description: "结合出身高中、大学、实业团与个人最好成绩的每日 3×3 驿传九宫格猜人小游戏，支持一键分享战绩到 X。",
    keywords: ["箱根驿传 小游戏", "日本长跑 九宫格", "襷グリッド", "驿传猜人"],
  },
  "zh-Hant": {
    title: "襷グリッド | 每日日本驛傳選手 3×3 九宮格猜人挑戰",
    description: "結合出身高中、大學、實業團與個人最佳成績的每日 3×3 驛傳九宮格猜人遊戲。",
    keywords: ["箱根驛傳 遊戲", "日本長跑 九宮格", "襷グリッド"],
  },
  ko: {
    title: "타스키 그리드 | 매일 업데이트 일본 역전 선수 3×3 퀴즈",
    description: "출신 고교, 대학, 실업단, 최고 기록 조건으로 역전 선수를 맞추는 3×3 데일리 그리드 퀴즈.",
    keywords: ["하코네 역전 퀴즈", "일본 역전 게임", "타스키 그리드"],
  },
  en: {
    title: "Tasuki Grid | Daily 3×3 Japanese Ekiden Genealogy Quiz",
    description: "Match Japanese Ekiden runners across High School, University, Corporate teams, and PB milestones in a daily 3×3 grid challenge.",
    keywords: ["Tasuki Grid", "Hakone Ekiden game", "Ekiden Immaculate Grid", "Japanese distance running quiz"],
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = META_BY_LOCALE[locale];
  return buildPageMetadata({
    locale,
    path: "/play/grid",
    title: copy.title,
    description: copy.description,
    keywords: copy.keywords,
    useDynamicOgImage: true,
  });
}

export default async function TasukiGridPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const sp = await searchParams;
  const practiceSeed = sp.practice && /^[a-zA-Z0-9_-]{1,24}$/.test(sp.practice) ? `practice:${sp.practice}` : undefined;
  const puzzle = await getTasukiGridPuzzle(practiceSeed);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <SiteHeader locale={locale} path="/play/grid" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <TasukiGridGame
          locale={locale}
          puzzle={puzzle}
          shareUrl={buildLocalizedUrl(locale, "/play/grid")}
        />
      </main>
    </div>
  );
}
