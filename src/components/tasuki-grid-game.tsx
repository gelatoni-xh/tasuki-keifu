"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/app-link";
import { Check, Copy, Eye, RefreshCw, Search, Share2, Sparkles, Trophy, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { localizePersonName } from "@/lib/entity-localization";
import type { GridCriterion, TasukiGridPuzzle } from "@/lib/tasuki-grid";

type SolvedCell = {
  personId: string;
  slug: string;
  displayNameJa: string;
  displayNameKana?: string | null;
  displayNameRoman: string | null;
  primaryColor: string;
  pb10000Mark: string | null;
  matchedHighlight?: string | null;
};

type SearchCandidate = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
};

type AnswerItem = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameKana?: string | null;
  displayNameRoman: string | null;
  pb10000Mark: string | null;
};

type SavedGameState = {
  cells: Array<Array<SolvedCell | null>>;
  guessesLeft: number;
  finished: boolean;
};

const MAX_GUESSES = 9;

const COPY: Record<
  Locale,
  {
    title: string;
    dailyBadge: (num: number, date: string) => string;
    practiceBadge: string;
    subtitle: string;
    guessesLeft: (n: number) => string;
    scoreLabel: (n: number) => string;
    candidatesHint: (n: number) => string;
    modalTitle: string;
    searchPlaceholder: string;
    searching: string;
    noResults: string;
    alreadyUsed: string;
    wrongGuess: (name: string) => string;
    giveUp: string;
    shareOnX: string;
    copyResult: string;
    copied: string;
    practiceNext: string;
    backToDaily: string;
    answersHeading: string;
    perfectClear: string;
    gameFinished: (score: number) => string;
    howToPlay: string;
    kindLabels: Record<GridCriterion["kind"], string>;
    poolBadge: (n: number) => string;
    hubLinkLabel: string;
  }
> = {
  ja: {
    title: "襷グリッド · 第103回箱根駅伝 特別版",
    dailyBadge: (n, d) => `デイリー #${n} · ${d}`,
    practiceBadge: "練習モード",
    subtitle: "第103回箱根駅伝チームエントリー選手の中から、縦と横の2条件をどちらも満たす選手を9マス埋めよう（同じ選手は1回まで・全9回勝負）。",
    guessesLeft: (n) => `残り ${n} 回`,
    scoreLabel: (n) => `${n} / 9 正解`,
    candidatesHint: (n) => `該当 ${n}名`,
    modalTitle: "第103回箱根エントリーから検索",
    searchPlaceholder: "選手名・カナ・ローマ字（例：黒田然 / 野中恒亨）",
    searching: "検索中...",
    noResults: "第103回エントリー内に該当選手が見つかりません",
    alreadyUsed: "この選手はすでに別のマスで使用済みです",
    wrongGuess: (name) => `不正解：${name} はこの2条件を満たしていません`,
    giveUp: "ギブアップして答えを見る",
    shareOnX: "Xで結果をシェア",
    copyResult: "結果をコピー",
    copied: "コピーしました",
    practiceNext: "別の問題で練習する",
    backToDaily: "今日のデイリー問題へ",
    answersHeading: "各マスの正解例（第103回エントリー）",
    perfectClear: "パーフェクト達成！9/9 完全制覇！",
    gameFinished: (s) => `${s} / 9 クリア！結果を X でシェアしよう`,
    howToPlay: "マスをクリックして選手名を入力",
    poolBadge: (n) => `対象：第103回箱根エントリー ${n}名`,
    hubLinkLabel: "全21校エントリー・出身高校を見る →",
    kindLabels: {
      university: "大学",
      grade: "学年",
      region: "出身地域",
      milestone: "記録・実績",
    },
  },
  zh: {
    title: "襷九宫格 · 第103届箱根驿传特别版",
    dailyBadge: (n, d) => `每日挑战 #${n} · ${d}`,
    practiceBadge: "练习模式",
    subtitle: "仅限第103届箱根驿传官方报名选手！填入同时满足行与列条件的选手，9 次机会挑战全清（不可重复）。",
    guessesLeft: (n) => `剩余 ${n} 次`,
    scoreLabel: (n) => `已解 ${n} / 9`,
    candidatesHint: (n) => `符合 ${n} 人`,
    modalTitle: "从第103届箱根名单中搜索",
    searchPlaceholder: "输入汉字、假名或罗马音（如：黒田然 / 野中恒亨）",
    searching: "搜索中...",
    noResults: "第103届箱根名单内未找到匹配选手",
    alreadyUsed: "该选手已在其他格子中使用过",
    wrongGuess: (name) => `答错了：${name} 不满足当前行列条件`,
    giveUp: "放弃并查看答案",
    shareOnX: "分享战绩到 X",
    copyResult: "复制战绩方格",
    copied: "已复制",
    practiceNext: "随机再来一局",
    backToDaily: "返回今日每日题",
    answersHeading: "各格正确答案（第103届箱根名单）",
    perfectClear: "完美通关！9/9 全对！",
    gameFinished: (s) => `通关 ${s} / 9！复制方格去晒战绩吧`,
    howToPlay: "点击任意空格输入选手姓名",
    poolBadge: (n) => `限定池：第103届箱根报名 ${n} 人`,
    hubLinkLabel: "查看全21校名单与高中榜 →",
    kindLabels: {
      university: "大学",
      grade: "年级",
      region: "出身地区",
      milestone: "成绩/履历",
    },
  },
  "zh-Hant": {
    title: "襷九宮格 · 第103屆箱根驛傳特別版",
    dailyBadge: (n, d) => `每日挑戰 #${n} · ${d}`,
    practiceBadge: "練習模式",
    subtitle: "僅限第103屆箱根驛傳官方報名選手！填入同時滿足行與列條件的選手，9 次機會挑戰全清（不可重複）。",
    guessesLeft: (n) => `剩餘 ${n} 次`,
    scoreLabel: (n) => `已解 ${n} / 9`,
    candidatesHint: (n) => `符合 ${n} 人`,
    modalTitle: "從第103屆箱根名單中搜尋",
    searchPlaceholder: "輸入漢字、假名或羅馬音（如：黒田然）",
    searching: "搜尋中...",
    noResults: "第103屆箱根名單內找不到符合選手",
    alreadyUsed: "該選手已在其他格子使用過",
    wrongGuess: (name) => `答錯了：${name} 不滿足目前條件`,
    giveUp: "放棄並查看答案",
    shareOnX: "分享戰績到 X",
    copyResult: "複製戰績方格",
    copied: "已複製",
    practiceNext: "隨機再玩一局",
    backToDaily: "返回今日每日題",
    answersHeading: "各格正確答案（第103回箱根名單）",
    perfectClear: "完美通關！9/9 全對！",
    gameFinished: (s) => `完成 ${s} / 9！把戰績分享出去吧`,
    howToPlay: "點擊任意空格輸入選手姓名",
    poolBadge: (n) => `限定池：第103回箱根報名 ${n} 人`,
    hubLinkLabel: "查看全21校名單與高校榜 →",
    kindLabels: {
      university: "大學",
      grade: "年級",
      region: "出身地區",
      milestone: "成績/履歷",
    },
  },
  ko: {
    title: "타스키 그리드 · 제103회 하코네 특별판",
    dailyBadge: (n, d) => `데일리 #${n} · ${d}`,
    practiceBadge: "연습 모드",
    subtitle: "제103회 하코네 역전 공식 엔트리 선수 중 가로·세로 조건을 모두 만족하는 선수를 9칸에 채워보세요.",
    guessesLeft: (n) => `남은 기회 ${n}회`,
    scoreLabel: (n) => `${n} / 9 정답`,
    candidatesHint: (n) => `해당 ${n}명`,
    modalTitle: "제103회 하코네 엔트리 검색",
    searchPlaceholder: "선수명(한자/가나/로마자) 입력",
    searching: "검색 중...",
    noResults: "제103회 엔트리에서 일치하는 선수가 없습니다",
    alreadyUsed: "이미 다른 칸에 사용한 선수입니다",
    wrongGuess: (name) => `오답: ${name} 선수는 두 조건을 모두 충족하지 않습니다`,
    giveUp: "포기하고 정답 보기",
    shareOnX: "X에 결과 공유",
    copyResult: "결과 복사",
    copied: "복사됨",
    practiceNext: "다른 문제 연습하기",
    backToDaily: "오늘의 데일리 문제로",
    answersHeading: "칸별 정답 예시 (제103회 엔트리)",
    perfectClear: "퍼펙트! 9/9 올클리어!",
    gameFinished: (s) => `${s} / 9 완료! 결과를 공유해보세요`,
    howToPlay: "빈 칸을 클릭해 선수를 검색하세요",
    poolBadge: (n) => `대상: 제103회 하코네 엔트리 ${n}명`,
    hubLinkLabel: "21개교 엔트리·고교 랭킹 보기 →",
    kindLabels: {
      university: "대학",
      grade: "학년",
      region: "출신 지역",
      milestone: "기록/출전",
    },
  },
  en: {
    title: "Tasuki Grid · 103rd Hakone Edition",
    dailyBadge: (n, d) => `Daily #${n} · ${d}`,
    practiceBadge: "Practice Mode",
    subtitle: "Scoped strictly to official 103rd Hakone Ekiden (2027) team entries! Fill all 9 cells in 9 guesses with no repeats.",
    guessesLeft: (n) => `${n} guesses left`,
    scoreLabel: (n) => `${n} / 9 solved`,
    candidatesHint: (n) => `${n} valid`,
    modalTitle: "Search 103rd Hakone Entries",
    searchPlaceholder: "Type runner name (Kanji, Kana, or Romanji)...",
    searching: "Searching...",
    noResults: "No matching runner in 103rd Hakone entries",
    alreadyUsed: "You already used this athlete in another cell",
    wrongGuess: (name) => `Not a match: ${name} does not meet both criteria`,
    giveUp: "Give Up & Show Answers",
    shareOnX: "Share Result on X",
    copyResult: "Copy Grid",
    copied: "Copied",
    practiceNext: "Play Random Practice Grid",
    backToDaily: "Back to Today's Daily",
    answersHeading: "Valid Answers (103rd Hakone Entries)",
    perfectClear: "Immaculate! 9/9 Perfect Grid!",
    gameFinished: (s) => `Finished ${s} / 9! Share your grid on X`,
    howToPlay: "Click any open cell to guess an athlete",
    poolBadge: (n) => `Pool: ${n} Official 103rd Hakone Entries`,
    hubLinkLabel: "View 21-Team Roster & HS Pipeline →",
    kindLabels: {
      university: "University",
      grade: "Year",
      region: "HS Region",
      milestone: "PB / Hakone",
    },
  },
};

function labelFor(c: GridCriterion, locale: Locale): string {
  switch (locale) {
    case "zh":
      return c.labelZh;
    case "zh-Hant":
      return c.labelZhHant;
    case "ko":
      return c.labelKo;
    case "en":
      return c.labelEn;
    default:
      return c.labelJa;
  }
}

function emptyGrid(): Array<Array<SolvedCell | null>> {
  return [
    [null, null, null],
    [null, null, null],
    [null, null, null],
  ];
}

export function TasukiGridGame({
  locale,
  puzzle,
  shareUrl,
}: {
  locale: Locale;
  puzzle: TasukiGridPuzzle;
  shareUrl: string;
}) {
  const router = useRouter();
  const c = COPY[locale];
  const storageKey = `tasuki-grid:v1:${puzzle.seedKey}`;

  const [cells, setCells] = useState<Array<Array<SolvedCell | null>>>(emptyGrid);
  const [guessesLeft, setGuessesLeft] = useState(MAX_GUESSES);
  const [finished, setFinished] = useState(false);
  const [activeCell, setActiveCell] = useState<{ row: number; col: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[][][] | null>(null);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Restore saved progress for daily puzzle (scheduled asynchronously for SSR hydration safety)
  useEffect(() => {
    if (!puzzle.isDaily) return;
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as SavedGameState;
        if (Array.isArray(parsed.cells) && parsed.cells.length === 3) {
          setCells(parsed.cells);
          setGuessesLeft(typeof parsed.guessesLeft === "number" ? parsed.guessesLeft : MAX_GUESSES);
          setFinished(Boolean(parsed.finished));
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [puzzle.isDaily, storageKey]);

  // Persist daily progress
  useEffect(() => {
    if (!puzzle.isDaily) return;
    try {
      const state: SavedGameState = { cells, guessesLeft, finished };
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [cells, guessesLeft, finished, puzzle.isDaily, storageKey]);

  // Fetch answers automatically once game finishes
  useEffect(() => {
    if (!finished || answers) return;
    fetch(`/api/games/tasuki-grid/answers?seedKey=${encodeURIComponent(puzzle.seedKey)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { answers?: AnswerItem[][][] } | null) => {
        if (data?.answers) setAnswers(data.answers);
      })
      .catch(() => {});
  }, [finished, answers, puzzle.seedKey]);

  // Debounced athlete search
  useEffect(() => {
    if (!activeCell) return;
    const q = searchQuery.trim();
    if (!q) return;
    const timer = setTimeout(() => {
      setSearching(true);
      fetch(`/api/games/tasuki-grid/search?q=${encodeURIComponent(q)}`)
        .then((res) => (res.ok ? res.json() : { results: [] }))
        .then((data: { results?: SearchCandidate[] }) => {
          setCandidates(data.results ?? []);
        })
        .catch(() => setCandidates([]))
        .finally(() => setSearching(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, activeCell]);

  useEffect(() => {
    if (activeCell) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [activeCell]);

  const solvedCount = useMemo(
    () => cells.flat().filter(Boolean).length,
    [cells],
  );

  const usedPersonIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of cells) {
      for (const cell of row) {
        if (cell) ids.add(cell.personId);
      }
    }
    return ids;
  }, [cells]);

  async function handleSelectCandidate(cand: SearchCandidate) {
    if (!activeCell || submitting || finished) return;
    if (usedPersonIds.has(cand.id)) {
      setFeedback(c.alreadyUsed);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/games/tasuki-grid/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seedKey: puzzle.seedKey,
          rowIndex: activeCell.row,
          colIndex: activeCell.col,
          personId: cand.id,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        correct: boolean;
        rowMatched?: boolean;
        colMatched?: boolean;
        matchedHighlight?: string | null;
        person: {
          id: string;
          slug: string;
          displayNameJa: string;
          displayNameKana?: string | null;
          displayNameRoman: string | null;
          primaryColor: string;
          pb10000Mark: string | null;
        };
      };

      const nextGuesses = Math.max(0, guessesLeft - 1);
      setGuessesLeft(nextGuesses);

      if (data.correct) {
        const nextCells = cells.map((r, ri) =>
          r.map((cell, ci) =>
            ri === activeCell.row && ci === activeCell.col
              ? {
                  personId: data.person.id,
                  slug: data.person.slug,
                  displayNameJa: data.person.displayNameJa,
                  displayNameKana: data.person.displayNameKana,
                  displayNameRoman: data.person.displayNameRoman,
                  primaryColor: data.person.primaryColor,
                  pb10000Mark: data.person.pb10000Mark,
                  matchedHighlight: data.matchedHighlight ?? null,
                }
              : cell,
          ),
        );
        setCells(nextCells);
        setActiveCell(null);
        setSearchQuery("");
        setCandidates([]);
        const nextSolved = nextCells.flat().filter(Boolean).length;
        if (nextSolved === 9 || nextGuesses === 0) {
          setFinished(true);
        }
      } else {
        const personLabel = localizePersonName(data.person, locale);
        const rowLabel = labelFor(puzzle.rows[activeCell.row], locale);
        const colLabel = labelFor(puzzle.cols[activeCell.col], locale);
        if (typeof data.rowMatched === "boolean" && typeof data.colMatched === "boolean") {
          const rowMark = data.rowMatched ? "○" : "✕";
          const colMark = data.colMatched ? "○" : "✕";
          setFeedback(`${personLabel}：${rowLabel} ${rowMark} / ${colLabel} ${colMark}`);
        } else {
          setFeedback(c.wrongGuess(personLabel));
        }
        if (nextGuesses === 0) {
          setFinished(true);
          setActiveCell(null);
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  function buildShareText(): string {
    const emojiGrid = cells
      .map((row) => row.map((cell) => (cell ? "🟩" : "⬜")).join(""))
      .join("\n");
    const header =
      puzzle.isDaily && puzzle.puzzleNumber
        ? locale === "en"
          ? `Tasuki Grid #${puzzle.puzzleNumber} (${puzzle.dateLabel}) — ${solvedCount}/9`
          : locale === "zh"
            ? `襷九宫格 #${puzzle.puzzleNumber} (${puzzle.dateLabel}) ${solvedCount}/9 通关！`
            : locale === "zh-Hant"
              ? `襷九宮格 #${puzzle.puzzleNumber} (${puzzle.dateLabel}) ${solvedCount}/9 通關！`
              : locale === "ko"
                ? `타스키 그리드 #${puzzle.puzzleNumber} (${puzzle.dateLabel}) ${solvedCount}/9 클리어!`
                : `襷グリッド #${puzzle.puzzleNumber} (${puzzle.dateLabel}) ${solvedCount}/9 クリア！`
        : locale === "en"
          ? `Tasuki Grid Practice — ${solvedCount}/9`
          : locale === "zh"
            ? `襷九宫格 练习模式 ${solvedCount}/9 通关！`
            : locale === "zh-Hant"
              ? `襷九宮格 練習模式 ${solvedCount}/9 通關！`
              : locale === "ko"
                ? `타스키 그리드 연습 모드 ${solvedCount}/9 클리어!`
                : `襷グリッド 練習モード ${solvedCount}/9 クリア！`;

    const tags =
      locale === "en"
        ? "#TasukiGrid #HakoneEkiden"
        : locale === "zh"
          ? "#襷九宫格 #箱根驿传 #大学驿传"
          : locale === "zh-Hant"
            ? "#襷九宮格 #箱根驛傳 #大學驛傳"
            : locale === "ko"
              ? "#타스키그리드 #하코네역전 #대학역전"
              : "#襷グリッド #箱根駅伝 #大学駅伝";
    return `${header}\n\n${emojiGrid}\n\n${tags}\n${shareUrl}`;
  }

  async function handleCopyResult() {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleStartPractice() {
    const rand = Math.random().toString(36).slice(2, 8);
    router.push(`/${locale}/play/grid?practice=${rand}`);
  }

  return (
    <div className="space-y-6">
      {/* Top Status & Controls Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0c1117] px-3 py-1 text-[11px] font-bold tracking-wider tabular-nums text-white">
                <Sparkles className="h-3 w-3 text-emerald-400" />
                {puzzle.isDaily && puzzle.puzzleNumber
                  ? c.dailyBadge(puzzle.puzzleNumber, puzzle.dateLabel)
                  : c.practiceBadge}
              </span>
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
                {c.poolBadge(puzzle.totalPoolSize)}
              </span>
              <Link
                href={`/${locale}/hubs/hakone-2027`}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
              >
                {c.hubLinkLabel}
              </Link>
              {!puzzle.isDaily ? (
                <Link
                  href={`/${locale}/play/grid`}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                >
                  {c.backToDaily}
                </Link>
              ) : null}
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-3xl">{c.title}</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{c.subtitle}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-center">
              <div className="font-mono text-lg font-extrabold tabular-nums text-[#0c1117]">
                {c.scoreLabel(solvedCount)}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">{c.guessesLeft(guessesLeft)}</div>
            </div>
          </div>
        </div>

        {/* 3x3 Interactive Grid */}
        <div className="mt-5 sm:mt-6">
          <div className="mx-auto grid max-w-3xl grid-cols-[minmax(68px,23%)_repeat(3,minmax(0,1fr))] gap-1.5 sm:grid-cols-[150px_repeat(3,minmax(0,1fr))] sm:gap-3">
            {/* Top-left corner */}
            <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-1.5 text-center text-[10px] font-semibold leading-tight text-slate-400 sm:p-2 sm:text-[11px]">
              {c.howToPlay}
            </div>

            {/* 3 Column Headers (Universities) */}
            {puzzle.cols.map((col) => (
              <div
                key={col.id}
                className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-1.5 py-2 text-center shadow-2xs sm:px-2 sm:py-3"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: col.color }}
                />
                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">
                  {c.kindLabels[col.kind]}
                </span>
                <span className="mt-0.5 break-words text-[11px] font-extrabold leading-tight text-[#0c1117] sm:mt-1 sm:text-sm">
                  {labelFor(col, locale)}
                </span>
              </div>
            ))}

            {/* 3 Rows */}
            {puzzle.rows.map((row, ri) => (
              <div key={row.id} className="contents">
                {/* Row Header */}
                <div
                  className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-2 text-left shadow-2xs sm:px-3.5 sm:py-3"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">
                    {c.kindLabels[row.kind]}
                  </span>
                  <span className="mt-0.5 break-words text-[11px] font-extrabold leading-tight text-[#0c1117] sm:text-sm sm:leading-snug">
                    {labelFor(row, locale)}
                  </span>
                </div>

                {/* 3 Cells */}
                {puzzle.cols.map((col, ci) => {
                  const solved = cells[ri][ci];
                  const validCount = puzzle.cellCounts[ri][ci];

                  if (solved) {
                    return (
                      <Link
                        key={`${row.id}-${col.id}`}
                        href={`/${locale}/players/${solved.slug}`}
                        className="group relative flex min-h-[82px] flex-col items-center justify-center overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/70 p-1.5 text-center transition hover:border-emerald-400 hover:bg-emerald-50 sm:min-h-[110px] sm:p-2"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-1.5"
                          style={{ backgroundColor: solved.primaryColor }}
                        />
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                        <span className="mt-1 break-words text-[11px] font-extrabold leading-tight text-[#0c1117] group-hover:underline sm:mt-1.5 sm:text-sm">
                          {localizePersonName(solved, locale)}
                        </span>
                        {solved.matchedHighlight || solved.pb10000Mark ? (
                          <span className="mt-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                            {solved.matchedHighlight ?? `10000m ${solved.pb10000Mark}`}
                          </span>
                        ) : null}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={`${row.id}-${col.id}`}
                      type="button"
                      disabled={finished}
                      onClick={() => {
                        setActiveCell({ row: ri, col: ci });
                        setSearchQuery("");
                        setCandidates([]);
                        setFeedback(null);
                      }}
                      className={`flex min-h-[82px] flex-col items-center justify-center rounded-xl border p-1.5 text-center transition sm:min-h-[110px] sm:p-2 ${
                        finished
                          ? "cursor-default border-slate-200 bg-slate-100/60 text-slate-400"
                          : "cursor-pointer border-slate-200 bg-slate-50/70 text-slate-500 hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117] hover:shadow-xs"
                      }`}
                    >
                      <span className="text-lg font-bold text-slate-300">+</span>
                      <span className="mt-1 text-[10px] font-semibold tabular-nums text-slate-400">
                        {c.candidatesHint(validCount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          {!finished ? (
            <button
              type="button"
              onClick={() => setFinished(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#0c1117] hover:text-[#0c1117]"
            >
              <Eye className="h-3.5 w-3.5" />
              {c.giveUp}
            </button>
          ) : (
            <div className="flex items-center gap-2 text-sm font-bold text-[#0c1117]">
              <Trophy className="h-4 w-4 text-amber-500" />
              <span>{solvedCount === 9 ? c.perfectClear : c.gameFinished(solvedCount)}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {finished ? (
              <>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(buildShareText())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0c1117] px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {c.shareOnX}
                </a>
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? c.copied : c.copyResult}
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={handleStartPractice}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {c.practiceNext}
            </button>
          </div>
        </div>
      </section>

      {/* Post-game Answers Showcase */}
      {finished && answers ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="text-base font-extrabold text-[#0c1117]">{c.answersHeading}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {puzzle.rows.map((row, ri) =>
              puzzle.cols.map((col, ci) => (
                <div
                  key={`ans-${row.id}-${col.id}`}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                >
                  <div className="text-[11px] font-bold text-slate-500">
                    {labelFor(row, locale)} × {labelFor(col, locale)}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(answers[ri]?.[ci] ?? []).map((ans) => (
                      <Link
                        key={ans.id}
                        href={`/${locale}/players/${ans.slug}`}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117]"
                      >
                        {localizePersonName(ans, locale)}
                      </Link>
                    ))}
                  </div>
                </div>
              )),
            )}
          </div>
        </section>
      ) : null}

      {/* Guess Modal */}
      {activeCell ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-3 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-xs sm:p-4 sm:pt-24"
          onClick={() => setActiveCell(null)}
        >
          <div
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.modalTitle}</p>
                <p className="mt-0.5 truncate text-sm font-extrabold text-[#0c1117]">
                  {labelFor(puzzle.rows[activeCell.row], locale)} × {labelFor(puzzle.cols[activeCell.col], locale)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setActiveCell(null)}
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#0c1117]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col p-4">
              <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-[#0c1117] focus-within:bg-white">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (!val.trim()) setCandidates([]);
                    setFeedback(null);
                  }}
                  placeholder={c.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
                />
              </div>

              {feedback ? (
                <p className="mt-2.5 shrink-0 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {feedback}
                </p>
              ) : null}

              <div className="mt-3 min-h-0 max-h-[45dvh] flex-1 divide-y divide-slate-100 overflow-y-auto sm:max-h-64">
                {searching ? (
                  <p className="py-6 text-center text-xs text-slate-400">{c.searching}</p>
                ) : searchQuery.trim().length > 0 && candidates.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{c.noResults}</p>
                ) : (
                  candidates.map((cand) => {
                    const used = usedPersonIds.has(cand.id);
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        disabled={submitting || used}
                        onClick={() => handleSelectCandidate(cand)}
                        className={`flex w-full items-center justify-between px-3 py-2.5 text-left transition ${
                          used
                            ? "cursor-not-allowed opacity-45"
                            : "cursor-pointer hover:bg-slate-50"
                        }`}
                      >
                        <div>
                          {locale === "en" || locale === "ko" ? (
                            <>
                              <div className="text-sm font-bold text-[#0c1117]">
                                {localizePersonName(cand, locale)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {[cand.displayNameRoman ? cand.displayNameJa : null, cand.displayNameKana]
                                  .filter(Boolean)
                                  .join(" / ")}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-sm font-bold text-[#0c1117]">{localizePersonName(cand, locale)}</div>
                              {cand.displayNameKana || cand.displayNameRoman ? (
                                <div className="text-[11px] text-slate-400">
                                  {[cand.displayNameKana, cand.displayNameRoman].filter(Boolean).join(" / ")}
                                </div>
                              ) : null}
                            </>
                          )}
                        </div>
                        <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {used
                            ? "✓"
                            : locale === "ja"
                              ? "選択"
                              : locale === "zh"
                                ? "选择"
                                : locale === "zh-Hant"
                                  ? "選擇"
                                  : locale === "ko"
                                    ? "선택"
                                    : "Select"}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
