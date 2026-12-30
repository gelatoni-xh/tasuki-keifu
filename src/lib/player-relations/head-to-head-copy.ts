import type { Locale } from "@/lib/i18n";
import type { HeadToHeadCategory, RelationStageKey } from "@/lib/player-relations/types";

export type HeadToHeadCopy = {
  kicker: string;
  backToPlayer: string;
  relationsLink: string;
  swapSides: string;
  switchOpponent: string;
  opponentMatchCount: (count: number) => string;
  startedMeetings: string;
  dnsExcludedHint: (count: number) => string;
  ekidenMeetings: string;
  spanLabel: string;
  latestPrefix: string;
  stagesLabel: string;
  stageCountValue: (count: number) => string;
  disciplinesCountValue: (count: number) => string;
  tiesBadge: (count: number) => string;
  recentFormLabel: string;
  recentFormCaption: string;
  viewProfile: string;
  currentOrgLabel: string;
  universityOrgLabel: string;
  highSchoolOrgLabel: string;
  sharedLineageTitle: string;
  teammateOverlap: (years: number) => string;
  teammateNoYears: string;
  sameOriginBadge: string;
  sameHometownBadge: string;
  pbComparisonTitle: string;
  pbComparisonSubtitle: string;
  pbDisciplineCol: string;
  pbFasterBy: (diff: string) => string;
  pbTied: string;
  pbNoData: string;
  breakdownTitle: string;
  breakdownByCategory: string;
  breakdownByDiscipline: string;
  breakdownByStage: string;
  breakdownComparableNote: (comparable: number, total: number) => string;
  categoryLabels: Record<HeadToHeadCategory, string>;
  stageLabels: Record<RelationStageKey, string>;
  filterAll: string;
  sortNewest: string;
  sortOldest: string;
  showDnsToggle: (count: number) => string;
  shownCount: (shown: number, total: number) => string;
  noFilteredMatches: string;
  resetFilters: string;
  aheadRankAndMark: (name: string, rankDiff: number, markDiff: string) => string;
  aheadRankOnly: (name: string, rankDiff: number) => string;
  aheadMarkOnly: (name: string, markDiff: string) => string;
  dnsBadge: string;
  dnsMatchLabel: string;
  dnfOrUncomparableLabel: string;
  tieLabel: string;
  summaryEditorial: (args: {
    started: number;
    comparable: number;
    leftName: string;
    rightName: string;
    leftAhead: number;
    rightAhead: number;
    tie: number;
    yearSpan: string | null;
    stageCount: number;
  }) => string;
};

export const headToHeadCopy: Record<Locale, HeadToHeadCopy> = {
  ja: {
    kicker: "選手直接対決アーカイブ",
    backToPlayer: "人物ページへ",
    relationsLink: "関係一覧",
    swapSides: "左右を入れ替え",
    switchOpponent: "対戦相手を切替",
    opponentMatchCount: (count) => `${count}回`,
    startedMeetings: "有効な直接対決",
    dnsExcludedHint: (count) => `別途DNS含む ${count}件`,
    ekidenMeetings: "駅伝での直接対決",
    spanLabel: "対決期間",
    latestPrefix: "直近",
    stagesLabel: "対決ステージ",
    stageCountValue: (count) => `${count}段階`,
    disciplinesCountValue: (count) => `${count}種目`,
    tiesBadge: (count) => `同着 ${count}`,
    recentFormLabel: "直近5戦の推移",
    recentFormCaption: "左から古い順 → 最新",
    viewProfile: "プロフィール",
    currentOrgLabel: "現在",
    universityOrgLabel: "大学",
    highSchoolOrgLabel: "高校",
    sharedLineageTitle: "共通の系譜・背景",
    teammateOverlap: (years) => `同チーム ${years}年`,
    teammateNoYears: "同時期所属",
    sameOriginBadge: "同一出身校・組織",
    sameHometownBadge: "同出身地",
    pbComparisonTitle: "PB 比較",
    pbComparisonSubtitle: "種目別の自己ベスト（速い方を強調表示）",
    pbDisciplineCol: "種目",
    pbFasterBy: (diff) => `${diff} 速い`,
    pbTied: "同記録",
    pbNoData: "比較できるPBが登録されていません。",
    breakdownTitle: "内訳・カテゴリ別成績",
    breakdownByCategory: "カテゴリ別",
    breakdownByDiscipline: "種目別",
    breakdownByStage: "段階別",
    breakdownComparableNote: (comparable, total) => `${comparable}/${total}戦比較`,
    categoryLabels: {
      ekiden: "駅伝",
      track: "トラック",
      road: "ロード・マラソン",
    },
    stageLabels: {
      junior_high_school: "中学",
      high_school: "高校",
      university: "大学",
      corporate_team: "実業団",
    },
    filterAll: "すべて",
    sortNewest: "新しい順",
    sortOldest: "古い順",
    showDnsToggle: (count) => `DNS含む試合を表示 (${count})`,
    shownCount: (shown, total) => `${shown} / ${total}件`,
    noFilteredMatches: "選択した条件に一致する対決記録はありません。",
    resetFilters: "絞り込みを解除",
    aheadRankAndMark: (name, rankDiff, markDiff) => `${name} 先着 · ${rankDiff}順位差 / ${markDiff}`,
    aheadRankOnly: (name, rankDiff) => `${name} 先着 · ${rankDiff}順位差`,
    aheadMarkOnly: (name, markDiff) => `${name} 先着 · ${markDiff}`,
    dnsBadge: "DNS",
    dnsMatchLabel: "欠場あり（戦績対象外）",
    dnfOrUncomparableLabel: "比較不可",
    tieLabel: "同順位・同記録",
    summaryEditorial: ({ started, comparable, leftName, rightName, leftAhead, rightAhead, tie, yearSpan, stageCount }) => {
      const spanText = yearSpan ? `（${yearSpan}${stageCount >= 2 ? `・${stageCount}段階` : ""}）` : "";
      const tieText = tie > 0 ? `、同着 ${tie} 回` : "";
      return `本データベース収録の有効対決 ${started} 戦${spanText}のうち比較可能な ${comparable} 戦で、${leftName} が ${leftAhead} 回、${rightName} が ${rightAhead} 回先着${tieText}しています。`;
    },
  },
  zh: {
    kicker: "选手直接交锋档案",
    backToPlayer: "返回人物页",
    relationsLink: "关系网络",
    swapSides: "互换左右",
    switchOpponent: "切换交锋对手",
    opponentMatchCount: (count) => `${count} 场`,
    startedMeetings: "有效同场交锋",
    dnsExcludedHint: (count) => `另含 ${count} 场 DNS 未起跑`,
    ekidenMeetings: "驿传直接交锋",
    spanLabel: "交锋跨度",
    latestPrefix: "最近",
    stagesLabel: "覆盖阶段",
    stageCountValue: (count) => `${count} 个阶段`,
    disciplinesCountValue: (count) => `${count} 个项目`,
    tiesBadge: (count) => `平局 ${count}`,
    recentFormLabel: "近 5 场走势",
    recentFormCaption: "由早到近 →",
    viewProfile: "查看档案",
    currentOrgLabel: "现属",
    universityOrgLabel: "大学",
    highSchoolOrgLabel: "高中",
    sharedLineageTitle: "共同系谱与背景",
    teammateOverlap: (years) => `同队重合 ${years} 年`,
    teammateNoYears: "同期同队",
    sameOriginBadge: "同出身组织",
    sameHometownBadge: "同出身地",
    pbComparisonTitle: "PB 纸面实力对照",
    pbComparisonSubtitle: "按项目展示个人最好成绩（更快方高亮）",
    pbDisciplineCol: "项目",
    pbFasterBy: (diff) => `快 ${diff}`,
    pbTied: "同成绩",
    pbNoData: "暂无可对比的个人最好成绩。",
    breakdownTitle: "分维度战绩拆解",
    breakdownByCategory: "按赛事类型",
    breakdownByDiscipline: "按项目",
    breakdownByStage: "按生涯阶段",
    breakdownComparableNote: (comparable, total) => `${comparable}/${total} 场可比`,
    categoryLabels: {
      ekiden: "驿传",
      track: "场地赛",
      road: "路跑·马拉松",
    },
    stageLabels: {
      junior_high_school: "初中",
      high_school: "高中",
      university: "大学",
      corporate_team: "实业团",
    },
    filterAll: "全部",
    sortNewest: "最新优先",
    sortOldest: "时间正序",
    showDnsToggle: (count) => `显示含 DNS 场次 (${count})`,
    shownCount: (shown, total) => `显示 ${shown} / ${total} 场`,
    noFilteredMatches: "当前筛选条件下暂无符合的对决记录。",
    resetFilters: "重置筛选",
    aheadRankAndMark: (name, rankDiff, markDiff) => `${name} 领先 ${rankDiff} 名 · 快 ${markDiff}`,
    aheadRankOnly: (name, rankDiff) => `${name} 领先 ${rankDiff} 名`,
    aheadMarkOnly: (name, markDiff) => `${name} 快 ${markDiff}`,
    dnsBadge: "DNS",
    dnsMatchLabel: "含缺赛（不计入胜负）",
    dnfOrUncomparableLabel: "本场无法比较",
    tieLabel: "同排名 / 同成绩",
    summaryEditorial: ({ started, comparable, leftName, rightName, leftAhead, rightAhead, tie, yearSpan, stageCount }) => {
      const spanText = yearSpan ? `（${yearSpan}${stageCount >= 2 ? ` · 跨 ${stageCount} 个阶段` : ""}）` : "";
      const tieText = tie > 0 ? `，平局 ${tie} 场` : "";
      return `在本库收录的 ${started} 场有效同场交锋${spanText}中，可比较的 ${comparable} 场里 ${leftName} 领先 ${leftAhead} 场、${rightName} 领先 ${rightAhead} 场${tieText}。`;
    },
  },
  "zh-Hant": {
    kicker: "選手直接交鋒檔案",
    backToPlayer: "返回人物頁",
    relationsLink: "關係網絡",
    swapSides: "互換左右",
    switchOpponent: "切換交鋒對手",
    opponentMatchCount: (count) => `${count} 場`,
    startedMeetings: "有效同場交鋒",
    dnsExcludedHint: (count) => `另含 ${count} 場 DNS 未起跑`,
    ekidenMeetings: "驛傳直接交鋒",
    spanLabel: "交鋒跨度",
    latestPrefix: "最近",
    stagesLabel: "覆蓋階段",
    stageCountValue: (count) => `${count} 個階段`,
    disciplinesCountValue: (count) => `${count} 個項目`,
    tiesBadge: (count) => `平手 ${count}`,
    recentFormLabel: "近 5 場走勢",
    recentFormCaption: "由早到近 →",
    viewProfile: "查看檔案",
    currentOrgLabel: "現屬",
    universityOrgLabel: "大學",
    highSchoolOrgLabel: "高中",
    sharedLineageTitle: "共同系譜與背景",
    teammateOverlap: (years) => `同隊重合 ${years} 年`,
    teammateNoYears: "同期同隊",
    sameOriginBadge: "同出身組織",
    sameHometownBadge: "同出身地",
    pbComparisonTitle: "PB 紙面實力對照",
    pbComparisonSubtitle: "依項目展示個人最佳成績（較快方高亮）",
    pbDisciplineCol: "項目",
    pbFasterBy: (diff) => `快 ${diff}`,
    pbTied: "同成績",
    pbNoData: "暫無可對比的個人最佳成績。",
    breakdownTitle: "分維度戰績拆解",
    breakdownByCategory: "依賽事類型",
    breakdownByDiscipline: "依項目",
    breakdownByStage: "依生涯階段",
    breakdownComparableNote: (comparable, total) => `${comparable}/${total} 場可比`,
    categoryLabels: {
      ekiden: "驛傳",
      track: "場地賽",
      road: "路跑・馬拉松",
    },
    stageLabels: {
      junior_high_school: "國中",
      high_school: "高中",
      university: "大學",
      corporate_team: "實業團",
    },
    filterAll: "全部",
    sortNewest: "最新優先",
    sortOldest: "時間正序",
    showDnsToggle: (count) => `顯示含 DNS 場次 (${count})`,
    shownCount: (shown, total) => `顯示 ${shown} / ${total} 場`,
    noFilteredMatches: "目前篩選條件下暫無符合的對決記錄。",
    resetFilters: "重設篩選",
    aheadRankAndMark: (name, rankDiff, markDiff) => `${name} 領先 ${rankDiff} 名 · 快 ${markDiff}`,
    aheadRankOnly: (name, rankDiff) => `${name} 領先 ${rankDiff} 名`,
    aheadMarkOnly: (name, markDiff) => `${name} 快 ${markDiff}`,
    dnsBadge: "DNS",
    dnsMatchLabel: "含缺賽（不計入勝負）",
    dnfOrUncomparableLabel: "本場無法比較",
    tieLabel: "同排名 / 同成績",
    summaryEditorial: ({ started, comparable, leftName, rightName, leftAhead, rightAhead, tie, yearSpan, stageCount }) => {
      const spanText = yearSpan ? `（${yearSpan}${stageCount >= 2 ? ` · 跨 ${stageCount} 個階段` : ""}）` : "";
      const tieText = tie > 0 ? `，平手 ${tie} 場` : "";
      return `在本庫收錄的 ${started} 場有效同場交鋒${spanText}中，可比較的 ${comparable} 場裡 ${leftName} 領先 ${leftAhead} 場、${rightName} 領先 ${rightAhead} 場${tieText}。`;
    },
  },
  en: {
    kicker: "ATHLETE HEAD-TO-HEAD ARCHIVE",
    backToPlayer: "Back to athlete",
    relationsLink: "All relations",
    swapSides: "Swap sides",
    switchOpponent: "Switch rival",
    opponentMatchCount: (count) => `${count} races`,
    startedMeetings: "Started meetings",
    dnsExcludedHint: (count) => `+${count} with DNS`,
    ekidenMeetings: "Ekiden meetings",
    spanLabel: "Rivalry span",
    latestPrefix: "Latest",
    stagesLabel: "Career stages",
    stageCountValue: (count) => (count === 1 ? "1 stage" : `${count} stages`),
    disciplinesCountValue: (count) => (count === 1 ? "1 event" : `${count} events`),
    tiesBadge: (count) => `${count} tied`,
    recentFormLabel: "Last 5 comparable",
    recentFormCaption: "Oldest → latest",
    viewProfile: "Profile",
    currentOrgLabel: "Current",
    universityOrgLabel: "University",
    highSchoolOrgLabel: "High school",
    sharedLineageTitle: "Shared Lineage & Context",
    teammateOverlap: (years) => `Teammates · ${years}y`,
    teammateNoYears: "Teammates",
    sameOriginBadge: "Shared affiliation",
    sameHometownBadge: "Same hometown",
    pbComparisonTitle: "Personal Best Comparison",
    pbComparisonSubtitle: "Fastest archived mark per discipline (faster highlighted)",
    pbDisciplineCol: "Event",
    pbFasterBy: (diff) => `-${diff}`,
    pbTied: "Tied",
    pbNoData: "No personal bests available to compare.",
    breakdownTitle: "Record Breakdown",
    breakdownByCategory: "By category",
    breakdownByDiscipline: "By discipline",
    breakdownByStage: "By career stage",
    breakdownComparableNote: (comparable, total) => `${comparable}/${total} comparable`,
    categoryLabels: {
      ekiden: "Ekiden",
      track: "Track",
      road: "Road & Marathon",
    },
    stageLabels: {
      junior_high_school: "Junior high",
      high_school: "High school",
      university: "University",
      corporate_team: "Corporate",
    },
    filterAll: "All",
    sortNewest: "Newest first",
    sortOldest: "Chronological",
    showDnsToggle: (count) => `Show DNS races (${count})`,
    shownCount: (shown, total) => `${shown} of ${total}`,
    noFilteredMatches: "No matchups match the selected filters.",
    resetFilters: "Reset filters",
    aheadRankAndMark: (name, rankDiff, markDiff) => `${name} ahead · +${rankDiff} pl / ${markDiff}`,
    aheadRankOnly: (name, rankDiff) => `${name} ahead · +${rankDiff} pl`,
    aheadMarkOnly: (name, markDiff) => `${name} ahead · ${markDiff}`,
    dnsBadge: "DNS",
    dnsMatchLabel: "Includes DNS (excluded from record)",
    dnfOrUncomparableLabel: "Not comparable",
    tieLabel: "Tied rank / mark",
    summaryEditorial: ({ started, comparable, leftName, rightName, leftAhead, rightAhead, tie, yearSpan, stageCount }) => {
      const spanText = yearSpan ? ` (${yearSpan}${stageCount >= 2 ? `, ${stageCount} stages` : ""})` : "";
      const tieText = tie > 0 ? ` with ${tie} tie${tie === 1 ? "" : "s"}` : "";
      return `Across ${started} archived started meetings${spanText}, ${leftName} leads ${leftAhead}–${rightAhead}${tieText} over ${rightName} in ${comparable} comparable races.`;
    },
  },
  ko: {
    kicker: "선수 직접 맞대결 아카이브",
    backToPlayer: "선수 페이지로",
    relationsLink: "관계 목록",
    swapSides: "좌우 바꾸기",
    switchOpponent: "상대 선수 전환",
    opponentMatchCount: (count) => `${count}회`,
    startedMeetings: "유효 맞대결",
    dnsExcludedHint: (count) => `DNS 포함 ${count}경기 별도`,
    ekidenMeetings: "역전 맞대결",
    spanLabel: "맞대결 기간",
    latestPrefix: "최근",
    stagesLabel: "대결 단계",
    stageCountValue: (count) => `${count}단계`,
    disciplinesCountValue: (count) => `${count}종목`,
    tiesBadge: (count) => `무승부 ${count}`,
    recentFormLabel: "최근 5경기 추이",
    recentFormCaption: "과거 → 최근",
    viewProfile: "프로필",
    currentOrgLabel: "현재",
    universityOrgLabel: "대학",
    highSchoolOrgLabel: "고교",
    sharedLineageTitle: "공통 계보 및 배경",
    teammateOverlap: (years) => `같은 팀 ${years}년`,
    teammateNoYears: "동시기 소속",
    sameOriginBadge: "동일 소속 출신",
    sameHometownBadge: "동일 출신지",
    pbComparisonTitle: "PB 기록 비교",
    pbComparisonSubtitle: "종목별 개인 최고 기록 (더 빠른 기록 강조)",
    pbDisciplineCol: "종목",
    pbFasterBy: (diff) => `${diff} 빠름`,
    pbTied: "동일 기록",
    pbNoData: "비교할 수 있는 PB 기록이 없습니다.",
    breakdownTitle: "세부 전적 분석",
    breakdownByCategory: "유형별",
    breakdownByDiscipline: "종목별",
    breakdownByStage: "단계별",
    breakdownComparableNote: (comparable, total) => `${comparable}/${total}경기 비교`,
    categoryLabels: {
      ekiden: "역전",
      track: "트랙",
      road: "로드·마라톤",
    },
    stageLabels: {
      junior_high_school: "중학교",
      high_school: "고교",
      university: "대학",
      corporate_team: "실업팀",
    },
    filterAll: "전체",
    sortNewest: "최신순",
    sortOldest: "시간순",
    showDnsToggle: (count) => `DNS 포함 경기 보기 (${count})`,
    shownCount: (shown, total) => `${shown} / ${total}경기`,
    noFilteredMatches: "선택한 조건에 해당하는 맞대결 기록이 없습니다.",
    resetFilters: "필터 초기화",
    aheadRankAndMark: (name, rankDiff, markDiff) => `${name} 우세 · ${rankDiff}순위 차 / ${markDiff}`,
    aheadRankOnly: (name, rankDiff) => `${name} 우세 · ${rankDiff}순위 차`,
    aheadMarkOnly: (name, markDiff) => `${name} 우세 · ${markDiff}`,
    dnsBadge: "DNS",
    dnsMatchLabel: "결장 포함 (전적 제외)",
    dnfOrUncomparableLabel: "비교 불가",
    tieLabel: "동순위 / 동기록",
    summaryEditorial: ({ started, comparable, leftName, rightName, leftAhead, rightAhead, tie, yearSpan, stageCount }) => {
      const spanText = yearSpan ? ` (${yearSpan}${stageCount >= 2 ? ` · ${stageCount}단계` : ""})` : "";
      const tieText = tie > 0 ? `, 무승부 ${tie}회` : "";
      return `수록된 유효 맞대결 ${started}경기${spanText} 중 비교 가능한 ${comparable}경기에서 ${leftName} ${leftAhead}승, ${rightName} ${rightAhead}승${tieText}을 기록 중입니다.`;
    },
  },
};
