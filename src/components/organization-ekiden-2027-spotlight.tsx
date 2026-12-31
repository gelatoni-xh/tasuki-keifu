import Link from "@/components/app-link";
import { ArrowRight, Flag } from "lucide-react";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { formatCorporateJoinYearTooltip, formatCorporateTenureLabel } from "@/lib/format";
import type {
  Ekiden2027EditionKey,
  Ekiden2027SpotlightRunner,
  OrganizationEkiden2027Section,
  OrganizationEkiden2027Spotlight,
} from "@/lib/ekiden-2027-spotlight";
import type { Locale } from "@/lib/i18n";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type Props = {
  locale: Locale;
  spotlight: OrganizationEkiden2027Spotlight;
  accentColor: string;
};

type Copy = {
  kicker: string;
  hakoneTitleOwn: string;
  hakoneTitleAlumni: string;
  newYearTitleOwn: string;
  newYearTitleAlumni: string;
  summary: (total: number, starters: number, reserves: number, teams: number, showTeams: boolean) => string;
  legBadge: (leg: number) => string;
  reserveBadge: string;
  entryBadge: string;
  replacedOutBadge: (leg: number | null) => string;
  changeTag: string;
  gradeLabel: (g: number) => string;
  rookieTag: string;
  viewHub: string;
};

const COPY: Record<Locale, Copy> = {
  ja: {
    kicker: "2027 年始駅伝 エントリー状況",
    hakoneTitleOwn: "第103回箱根駅伝 区間エントリー＆補欠",
    hakoneTitleAlumni: "第103回箱根駅伝 出身選手エントリー＆補欠",
    newYearTitleOwn: "第71回ニューイヤー駅伝 区間オーダー＆補欠",
    newYearTitleAlumni: "第71回ニューイヤー駅伝 出身選手オーダー＆補欠",
    summary: (total, starters, reserves, teams, showTeams) => {
      const parts = [`計${total}名`];
      if (starters > 0) parts.push(`区間登録 ${starters}名`);
      if (reserves > 0) parts.push(`補欠 ${reserves}名`);
      if (showTeams && teams > 0) parts.push(`${teams}チームに分散`);
      return parts.join(" · ");
    },
    legBadge: (leg) => `${leg}区`,
    reserveBadge: "補欠",
    entryBadge: "エントリー",
    replacedOutBadge: (leg) => (leg ? `変更OUT(元${leg}区)` : "変更OUT"),
    changeTag: "当日変更",
    gradeLabel: (g) => `${g}年`,
    rookieTag: "新人",
    viewHub: "大会特集ハブを見る",
  },
  zh: {
    kicker: "2027 新年驿传 参赛与替补动态",
    hakoneTitleOwn: "第103届箱根驿传 区间正选与替补名单",
    hakoneTitleAlumni: "第103届箱根驿传 本校出身选手（正选 / 替补）",
    newYearTitleOwn: "第71届新年驿传 区间棒次与替补名单",
    newYearTitleAlumni: "第71届新年驿传 本校出身选手（正选 / 替补）",
    summary: (total, starters, reserves, teams, showTeams) => {
      const parts = [`共 ${total} 人`];
      if (starters > 0) parts.push(`区间正选 ${starters} 人`);
      if (reserves > 0) parts.push(`替补 ${reserves} 人`);
      if (showTeams && teams > 0) parts.push(`分布于 ${teams} 支队伍`);
      return parts.join(" · ");
    },
    legBadge: (leg) => `${leg}区`,
    reserveBadge: "替补",
    entryBadge: "已报名",
    replacedOutBadge: (leg) => (leg ? `替下(原${leg}区)` : "替下"),
    changeTag: "当日换人",
    gradeLabel: (g) => `大${g}`,
    rookieTag: "新人",
    viewHub: "查看大会专题页",
  },
  "zh-Hant": {
    kicker: "2027 新年驛傳 出賽與候補動態",
    hakoneTitleOwn: "第103屆箱根驛傳 區間正選與候補名單",
    hakoneTitleAlumni: "第103屆箱根驛傳 本校出身選手（正選 / 候補）",
    newYearTitleOwn: "第71屆新年驛傳 區間棒次與候補名單",
    newYearTitleAlumni: "第71屆新年驛傳 本校出身選手（正選 / 候補）",
    summary: (total, starters, reserves, teams, showTeams) => {
      const parts = [`共 ${total} 人`];
      if (starters > 0) parts.push(`區間正選 ${starters} 人`);
      if (reserves > 0) parts.push(`候補 ${reserves} 人`);
      if (showTeams && teams > 0) parts.push(`分布於 ${teams} 支隊伍`);
      return parts.join(" · ");
    },
    legBadge: (leg) => `${leg}區`,
    reserveBadge: "候補",
    entryBadge: "已登錄",
    replacedOutBadge: (leg) => (leg ? `換下(原${leg}區)` : "換下"),
    changeTag: "當日換人",
    gradeLabel: (g) => `大${g}`,
    rookieTag: "新人",
    viewHub: "查看大會專題頁",
  },
  ko: {
    kicker: "2027 신년 역전 엔트리 현황",
    hakoneTitleOwn: "제103회 하코네 역전 구간 엔트리・후보",
    hakoneTitleAlumni: "제103회 하코네 역전 출신 선수 엔트리・후보",
    newYearTitleOwn: "제71회 뉴이어 역전 구간 오더・후보",
    newYearTitleAlumni: "제71회 뉴이어 역전 출신 선수 오더・후보",
    summary: (total, starters, reserves, teams, showTeams) => {
      const parts = [`총 ${total}명`];
      if (starters > 0) parts.push(`구간 등록 ${starters}명`);
      if (reserves > 0) parts.push(`후보 ${reserves}명`);
      if (showTeams && teams > 0) parts.push(`${teams}개 팀`);
      return parts.join(" · ");
    },
    legBadge: (leg) => `${leg}구`,
    reserveBadge: "후보",
    entryBadge: "엔트리",
    replacedOutBadge: (leg) => (leg ? `교체OUT(${leg}구)` : "교체OUT"),
    changeTag: "당일교체",
    gradeLabel: (g) => `${g}학년`,
    rookieTag: "신인",
    viewHub: "대회 특집 허브 보기",
  },
  en: {
    kicker: "2027 NEW YEAR EKIDEN ENTRY STATUS",
    hakoneTitleOwn: "103rd Hakone Ekiden — Assigned Legs & Reserves",
    hakoneTitleAlumni: "103rd Hakone Ekiden — Alumni Starters & Reserves",
    newYearTitleOwn: "71st New Year Ekiden — Leg Order & Reserves",
    newYearTitleAlumni: "71st New Year Ekiden — Alumni Leg Order & Reserves",
    summary: (total, starters, reserves, teams, showTeams) => {
      const parts = [`${total} entered`];
      if (starters > 0) parts.push(`${starters} assigned`);
      if (reserves > 0) parts.push(`${reserves} reserves`);
      if (showTeams && teams > 0) parts.push(`across ${teams} teams`);
      return parts.join(" · ");
    },
    legBadge: (leg) => `Leg ${leg}`,
    reserveBadge: "Reserve",
    entryBadge: "Entered",
    replacedOutBadge: (leg) => (leg ? `Subbed Out (Leg ${leg})` : "Subbed Out"),
    changeTag: "Sub",
    gradeLabel: (g) => `Yr ${g}`,
    rookieTag: "Rookie",
    viewHub: "Open Event Hub",
  },
};

function getSectionTitle(section: OrganizationEkiden2027Section, c: Copy): string {
  if (section.edition === "hakone-2027") {
    return section.relation === "own-team" ? c.hakoneTitleOwn : c.hakoneTitleAlumni;
  }
  return section.relation === "own-team" ? c.newYearTitleOwn : c.newYearTitleAlumni;
}

function getEditionTag(edition: Ekiden2027EditionKey): { label: string; tone: string } {
  if (edition === "hakone-2027") {
    return { label: "HAKONE 103", tone: "bg-[#0c1117] text-white" };
  }
  return { label: "NEW YEAR 71", tone: "bg-sky-700 text-white" };
}

function renderStatusPill(runner: Ekiden2027SpotlightRunner, c: Copy) {
  if (runner.role === "starter" && runner.leg !== null) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#0c1117] px-2 py-0.5 text-[11px] font-extrabold text-white">
        {c.legBadge(runner.leg)}
        {runner.isRaceDayChange ? (
          <span className="rounded bg-amber-400 px-1 py-px text-[9px] font-extrabold text-[#0c1117]">
            {c.changeTag}
          </span>
        ) : null}
      </span>
    );
  }
  if (runner.role === "reserve") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
        {runner.isReplacedOut ? c.replacedOutBadge(runner.replacedFromLeg) : c.reserveBadge}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
      {c.entryBadge}
    </span>
  );
}

export function OrganizationEkiden2027SpotlightCard({ locale, spotlight, accentColor }: Props) {
  if (!spotlight.sections.length) return null;
  const c = COPY[locale];

  return (
    <section
      aria-label={c.kicker}
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-7"
      style={{ borderTop: `4px solid ${accentColor}` }}
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
        <Flag className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
        <span>{c.kicker}</span>
      </div>

      <div className="mt-4 space-y-6">
        {spotlight.sections.map((section) => {
          const tag = getEditionTag(section.edition);
          const showTeamChip = section.relation === "alumni";
          const hubHref = `/${locale}/hubs/${section.edition}${section.hubDeepLinkQuery ? `?${section.hubDeepLinkQuery}` : ""}`;

          return (
            <div
              key={`${section.edition}-${section.relation}`}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider ${tag.tone}`}>
                      {tag.label}
                    </span>
                    <h2 className="text-base font-extrabold tracking-tight text-[#0c1117] sm:text-lg">
                      {getSectionTitle(section, c)}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {c.summary(
                      section.totalCount,
                      section.starterCount,
                      section.reserveCount,
                      section.teamCount,
                      showTeamChip,
                    )}
                  </p>
                </div>

                <Link
                  href={hubHref}
                  className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                >
                  <span>{c.viewHub}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {section.runners.map((runner) => {
                  const playerName = localizePersonName(
                    {
                      displayNameJa: runner.nameJa,
                      displayNameKana: runner.displayNameKana,
                      displayNameZh: runner.nameZh,
                      displayNameRoman: runner.nameEn,
                    },
                    locale,
                  );
                  const teamName = localizeOrganizationName(runner.team, locale);
                  const teamTheme = getTasukiTheme(runner.team.nameJa, runner.team.type ?? "university");
                  const secondaryName = runner.secondarySchool
                    ? localizeOrganizationName(runner.secondarySchool, locale)
                    : null;

                  return (
                    <div
                      key={`${section.edition}-${runner.team.slug}-${runner.personId}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 transition hover:border-slate-300"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {renderStatusPill(runner, c)}
                          <Link
                            href={`/${locale}/players/${runner.slug}`}
                            className="truncate text-sm font-bold text-[#0c1117] hover:underline"
                          >
                            {playerName}
                          </Link>
                          {runner.grade ? (
                            <span className="shrink-0 text-[11px] font-medium text-slate-400">
                              {c.gradeLabel(runner.grade)}
                            </span>
                          ) : null}
                          {runner.teamTenureYear ? (
                            <span
                              title={
                                runner.teamJoinedYear
                                  ? formatCorporateJoinYearTooltip(runner.teamJoinedYear, locale)
                                  : undefined
                              }
                              className="shrink-0 text-[11px] font-medium text-slate-400"
                            >
                              {formatCorporateTenureLabel(runner.teamTenureYear, locale)}
                            </span>
                          ) : null}
                          {runner.isRookie ? (
                            <span className="shrink-0 rounded bg-sky-100 px-1.5 py-px text-[10px] font-bold text-sky-800">
                              {c.rookieTag}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          {showTeamChip ? (
                            runner.team.hasOrgPage !== false ? (
                              <Link
                                href={`/${locale}/organizations/${runner.team.slug}`}
                                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#0c1117] hover:underline"
                              >
                                <span
                                  className="inline-block h-2 w-2 -skew-x-12 rounded-[1px]"
                                  style={{ backgroundColor: teamTheme.primary }}
                                  aria-hidden="true"
                                />
                                <span>{teamName}</span>
                              </Link>
                            ) : (
                              <span className="font-semibold text-slate-700">{teamName}</span>
                            )
                          ) : secondaryName ? (
                            <span className="truncate">{secondaryName}</span>
                          ) : null}

                          {runner.pb10000 ? (
                            <span className="stat-num font-mono text-[11px] text-slate-500">
                              10k {runner.pb10000}
                            </span>
                          ) : null}
                          {runner.liveMark ? (
                            <span className="stat-num font-mono font-bold text-emerald-700">
                              {runner.liveMark}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
