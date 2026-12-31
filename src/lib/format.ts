import type { CompetitionType, EventDiscipline, MembershipRole, OrganizationType, PersonType } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import { getDictionary, interpolate } from "@/lib/i18n";
import { localizeJapanPrefecture } from "@/lib/japan-prefectures";

export function formatDiscipline(discipline: EventDiscipline, locale: Locale = "ja") {
  return getDictionary(locale).discipline[discipline];
}

export function formatStatus(status: string, locale: Locale = "ja") {
  const labels: Record<string, string> = getDictionary(locale).status;

  return labels[status] ?? status;
}

export function formatOrganizationType(type: OrganizationType, locale: Locale = "ja") {
  return getDictionary(locale).organizationType[type] ?? type;
}

export function formatPersonType(type: PersonType, locale: Locale = "ja") {
  return getDictionary(locale).personType[type] ?? type;
}

export function formatMembershipRole(role: MembershipRole, locale: Locale = "ja") {
  return getDictionary(locale).membershipRole[role] ?? role;
}

export function formatCompetitionType(type: CompetitionType, locale: Locale = "ja") {
  return getDictionary(locale).competitionType[type] ?? type;
}

export function formatDate(date: Date | null | undefined) {
  return date ? date.toISOString().slice(0, 10) : "";
}

export function formatRank(rank: number | null | undefined, locale: Locale = "ja") {
  if (!rank) {
    return "";
  }

  if (locale === "en") {
    const suffix = rank % 10 === 1 && rank % 100 !== 11
      ? "st"
      : rank % 10 === 2 && rank % 100 !== 12
        ? "nd"
        : rank % 10 === 3 && rank % 100 !== 13
          ? "rd"
          : "th";

    return `${rank}${suffix}`;
  }

  if (locale === "ko") return `${rank}위`;
  if (locale === "zh" || locale === "zh-Hant") return `第${rank}名`;

  return `${rank}位`;
}

export function formatRankWithNotes(
  rank: number | null | undefined,
  notes: string | null | undefined,
  locale: Locale = "ja",
) {
  const noteParts = notes?.split("/").map((part) => part.trim()) ?? [];

  if (noteParts.includes("OP")) {
    return "OP";
  }

  if (!rank && noteParts.includes("SDS")) {
    return "SDS";
  }

  return formatRank(rank, locale);
}

export function formatRaceMark(mark: string | null | undefined, locale: Locale = "ja") {
  if (!mark) {
    return "";
  }

  return mark;
}

type RaceResultNoteFormatOptions = {
  suppressRepresentativeNotes?: boolean;
};

function splitResultNotes(notes: string | null | undefined) {
  return notes?.split(/\s+\/\s+|(?<=[A-Z])\/(?=[A-Z])/u).map((part) => part.trim()).filter(Boolean) ?? [];
}

const STATIC_NOTE_LABELS: Record<string, Record<Locale, string>> = {
  区間賞: { ja: "区間賞", en: "Leg Winner", zh: "区间第一", "zh-Hant": "區間第一", ko: "구간상" },
  区間新: { ja: "区間新", en: "Leg Record", zh: "区间新纪录", "zh-Hant": "區間新紀錄", ko: "구간 신기록" },
  "区間新記録": { ja: "区間新記録", en: "Leg Record", zh: "区间新纪录", "zh-Hant": "區間新紀錄", ko: "구간 신기록" },
  同タイム区間1位: { ja: "同タイム区間1位", en: "Tied for 1st (Leg)", zh: "同成绩区间第1", "zh-Hant": "同成績區間第1", ko: "동일 기록 구간 1위" },
  繰り上げスタート: { ja: "繰り上げスタート", en: "Early Start (Kuriage)", zh: "提前起跑", "zh-Hant": "提前起跑", ko: "조기 출발" },
  欠場: { ja: "欠場", en: "DNS", zh: "缺赛", "zh-Hant": "缺賽", ko: "결장" },
  欠: { ja: "欠", en: "DNS", zh: "缺赛", "zh-Hant": "缺賽", ko: "결장" },
  "DNS; 欠": { ja: "DNS / 欠", en: "DNS", zh: "DNS（缺赛）", "zh-Hant": "DNS（缺賽）", ko: "DNS (결장)" },
  区間タイ: { ja: "区間タイ", en: "Tied leg record", zh: "追平区间纪录", "zh-Hant": "追平區間紀錄", ko: "구간 타이기록" },
  "[繰]": { ja: "繰り上げスタート", en: "Early start", zh: "提前起跑", "zh-Hant": "提前起跑", ko: "조기 출발" },
  途中棄権: { ja: "途中棄権", en: "Did not finish", zh: "中途退赛", "zh-Hant": "中途退賽", ko: "중도 기권" },
  大会新: { ja: "大会新記録", en: "Meet record", zh: "赛会新纪录", "zh-Hant": "賽會新紀錄", ko: "대회 신기록" },
  PB: { ja: "自己ベスト", en: "Personal best", zh: "个人最好成绩", "zh-Hant": "個人最佳成績", ko: "개인 최고 기록" },
  SB: { ja: "シーズンベスト", en: "Season best", zh: "赛季最好成绩", "zh-Hant": "賽季最佳成績", ko: "시즌 최고 기록" },
  Q: { ja: "着順で通過", en: "Qualified by place", zh: "按名次晋级", "zh-Hant": "按名次晉級", ko: "순위로 진출" },
  q: { ja: "タイムで通過", en: "Qualified by time", zh: "按成绩晋级", "zh-Hant": "按成績晉級", ko: "기록으로 진출" },
  GR: { ja: "大会記録", en: "Meet record", zh: "赛会纪录", "zh-Hant": "賽會紀錄", ko: "대회 기록" },
  NGR: { ja: "大会新記録", en: "New meet record", zh: "赛会新纪录", "zh-Hant": "賽會新紀錄", ko: "대회 신기록" },
  "第103回箱根駅伝 チームエントリー": {
    ja: "第103回箱根駅伝 チームエントリー", en: "103rd Hakone Ekiden Team Entry",
    zh: "第103届箱根驿传 队伍报名", "zh-Hant": "第103屆箱根驛傳 隊伍報名", ko: "제103회 하코네 역전 팀 엔트리",
  },
  都道府県代表: { ja: "都道府県代表", en: "Prefecture Rep.", zh: "都道府县代表", "zh-Hant": "都道府縣代表", ko: "도도부현 대표" },
  "第103回箱根駅伝 チームエントリー公認最高記録": {
    ja: "第103回箱根駅伝 チームエントリー公認最高記録",
    en: "103rd Hakone Ekiden Official Entry PB",
    zh: "第103届箱根驿传 官方报名认证最好成绩",
    "zh-Hant": "第103屆箱根驛傳 官方報名認證最佳成績",
    ko: "제103회 하코네 역전 팀 엔트리 공인 최고기록",
  },
  "官方预选会学校综合成绩（前十名选手合计）": {
    ja: "予選会 チーム総合記録（上位10名合計）",
    en: "Qualifier Team Total (Top 10 Runners)",
    zh: "官方预选会学校综合成绩（前十名选手合计）",
    "zh-Hant": "官方預選賽學校綜合成績（前十名選手合計）",
    ko: "예선전 팀 종합 기록 (상위 10명 합계)",
  },
};

function formatSingleRaceResultNote(
  note: string,
  locale: Locale,
  options: RaceResultNoteFormatOptions,
) {
  const trimmed = note.trim();
  const normalized = trimmed.normalize("NFKC");
  if (!trimmed) {
    return null;
  }

  if (options.suppressRepresentativeNotes && (trimmed === "都道府県代表" || normalized.startsWith("地区代表:"))) {
    return null;
  }

  const furusatoMatch = normalized.match(/^\[(F\d+)\]:(.+)$/u);
  if (furusatoMatch) {
    const [, code, origin] = furusatoMatch;
    const dictionary = getDictionary(locale);

    return `${interpolate(dictionary.common.furusatoSystemLabel, {
      code,
      origin: localizeJapanPrefecture(origin.trim(), locale),
    })}: ${dictionary.common.furusatoSystemDescription}`;
  }

  if (normalized.startsWith("地区代表:")) {
    const region = localizeJapanPrefecture(normalized.slice("地区代表:".length), locale);
    switch (locale) {
      case "en":
        return `Regional Rep.: ${region}`;
      case "zh":
        return `地区代表：${region}`;
      case "zh-Hant":
        return `地區代表：${region}`;
      case "ko":
        return `지역 대표: ${region}`;
      default:
        return trimmed;
    }
  }

  if (Object.hasOwn(STATIC_NOTE_LABELS, trimmed)) return STATIC_NOTE_LABELS[trimmed][locale];

  const entryBib = /^第71回ニューイヤー駅伝 チームエントリー \(ゼッケン(\d+)\)$/u.exec(normalized)?.[1];
  if (entryBib) {
    return {
      ja: trimmed, en: `71st New Year Ekiden Team Entry (Bib ${entryBib})`,
      zh: `第71届新年驿传队伍报名（号码 ${entryBib}）`,
      "zh-Hant": `第71屆新年驛傳隊伍報名（號碼 ${entryBib}）`,
      ko: `제71회 뉴이어 역전 팀 엔트리 (배번 ${entryBib})`,
    }[locale];
  }

  const birthYear = /^生年\((\d{2,4})\)$/u.exec(normalized)?.[1];
  if (birthYear) {
    return {
      ja: trimmed, en: `Birth year (${birthYear})`, zh: `出生年份（${birthYear}）`,
      "zh-Hant": `出生年份（${birthYear}）`, ko: `출생 연도 (${birthYear})`,
    }[locale];
  }

  const grade = /^(高校|大学)([1-6])$/u.exec(normalized);
  if (grade) {
    const [, school, year] = grade;
    const university = school === "大学";
    return {
      ja: trimmed, en: `${university ? "University" : "High school"} year ${year}`,
      zh: `${university ? "大学" : "高中"}${year}年级`,
      "zh-Hant": `${university ? "大學" : "高中"}${year}年級`,
      ko: `${university ? "대학" : "고등학교"} ${year}학년`,
    }[locale];
  }

  const timeCut = /^(\d+)分(?:(\d+)秒)?切$/u.exec(normalized);
  if (timeCut) {
    const [, minutes, seconds] = timeCut;
    const time = `${minutes}:${(seconds ?? "0").padStart(2, "0")}`;
    return { ja: trimmed, en: `Under ${time}`, zh: `快于 ${time}`, "zh-Hant": `快於 ${time}`, ko: `${time} 미만` }[locale];
  }

  return trimmed;
}

const INTERNAL_NOTE_KEY_PATTERN = /^(?:bib|rawTeam|rawName|birthYY|birthYear|sourceRow|rawRank|rawMark|lane|heat|seed|entryId|team|leg)=/i;

export function formatRaceResultNotes(
  notes: string | null | undefined,
  locale: Locale = "ja",
  options: RaceResultNoteFormatOptions = {},
) {
  const rawParts = splitResultNotes(notes)
    .flatMap((part) => {
      const trimmed = part.trim();
      if (!trimmed || INTERNAL_NOTE_KEY_PATTERN.test(trimmed)) {
        return [];
      }
      if (/^comment=/i.test(trimmed)) {
        const value = trimmed.slice("comment=".length).trim();
        return value ? [value] : [];
      }
      return [trimmed];
    });
  const hasSectionAward = rawParts.includes("区間賞");
  const hasDns = rawParts.includes("DNS");
  const parts = rawParts
    .filter((part) => !(hasSectionAward && part === "同タイム区間1位"))
    .filter((part) => !(hasDns && locale === "en" && (part === "欠" || part === "欠場")))
    .flatMap((part) => /^[A-Za-z]+(?:,[A-Za-z]+)+$/.test(part) && part.split(",").every((code) => Object.hasOwn(STATIC_NOTE_LABELS, code)) ? part.split(",") : [part])
    .map((part) => formatSingleRaceResultNote(part, locale, options))
    .filter(Boolean);

  return parts.join(" / ");
}

export function formatCorporateTenureLabel(years: number, locale: Locale = "ja"): string {
  switch (locale) {
    case "zh":
    case "zh-Hant":
      return `第${years}年`;
    case "ko":
      return `${years}년차`;
    case "en":
      return `Yr ${years}`;
    case "ja":
    default:
      return `${years}年目`;
  }
}

export function formatCorporateJoinYearTooltip(joinYear: number, locale: Locale = "ja"): string {
  switch (locale) {
    case "zh":
    case "zh-Hant":
      return `${joinYear}年加入`;
    case "ko":
      return `${joinYear}년 입단`;
    case "en":
      return `Since ${joinYear}`;
    case "ja":
    default:
      return `${joinYear}年〜`;
  }
}
