import type { OrganizationType } from "@prisma/client";
import type { Locale } from "@/lib/i18n";

const MOTIF_LABELS: Record<string, Record<Exclude<Locale, "ja">, string>> = {
  フレッシュグリーン: { en: "Fresh Green", zh: "清新绿", "zh-Hant": "清新綠", ko: "프레시 그린" },
  藤紫: { en: "Wisteria Purple", zh: "藤紫", "zh-Hant": "藤紫", ko: "등나무 보라" },
  臙脂: { en: "Crimson", zh: "胭脂红", "zh-Hant": "臙脂紅", ko: "연지색" },
  鉄紺: { en: "Iron Navy", zh: "铁绀", "zh-Hant": "鐵紺", ko: "철남색" },
  真紅: { en: "Deep Crimson", zh: "真红", "zh-Hant": "真紅", ko: "진홍" },
  紫: { en: "Purple", zh: "紫色", "zh-Hant": "紫色", ko: "보라" },
  トリコロール: { en: "Tricolore", zh: "三色旗", "zh-Hant": "三色旗", ko: "트리콜로르" },
  三色旗: { en: "Tricolor", zh: "三色旗", "zh-Hant": "三色旗", ko: "삼색기" },
  イエロー: { en: "Yellow", zh: "明黄", "zh-Hant": "明黃", ko: "옐로" },
  オレンジ: { en: "Orange", zh: "橙色", "zh-Hant": "橘色", ko: "오렌지" },
  フラッシュオレンジ: { en: "Flash Orange", zh: "亮橙", "zh-Hant": "亮橘", ko: "플래시 오렌지" },
  ネイビー: { en: "Navy", zh: "海军蓝", "zh-Hant": "海軍藍", ko: "네이비" },
  濃青: { en: "Deep Blue", zh: "浓青", "zh-Hant": "濃青", ko: "농청" },
  サイエンスブルー: { en: "Science Blue", zh: "科学蓝", "zh-Hant": "科學藍", ko: "사이언스 블루" },
  ブリック: { en: "Brick", zh: "砖红", "zh-Hant": "磚紅", ko: "브릭" },
  ガーネット: { en: "Garnet", zh: "石榴红", "zh-Hant": "石榴紅", ko: "가넷" },
  紅赤: { en: "Scarlet", zh: "红赤", "zh-Hant": "紅赤", ko: "홍적" },
  京セラレッド: { en: "Kyocera Red", zh: "京瓷红", "zh-Hant": "京瓷紅", ko: "교세라 레드" },
  ゆうせいレッド: { en: "Japan Post Red", zh: "邮政红", "zh-Hant": "郵政紅", ko: "우정 레드" },
  ファイヤーレッド: { en: "Fire Red", zh: "烈焰红", "zh-Hant": "烈焰紅", ko: "파이어 레드" },
  ライトグリーン: { en: "Light Green", zh: "浅绿", "zh-Hant": "淺綠", ko: "라이트 그린" },
  ライムグリーン: { en: "Lime Green", zh: "青柠绿", "zh-Hant": "青檸綠", ko: "라임 그린" },
  東海ブルー: { en: "Tokai Blue", zh: "东海蓝", "zh-Hant": "東海藍", ko: "도카이 블루" },
  紫紺: { en: "Deep Indigo", zh: "紫绀", "zh-Hant": "紫紺", ko: "자감색" },
  江戸紫: { en: "Edo Purple", zh: "江户紫", "zh-Hant": "江戶紫", ko: "에도 보라" },
  筑波紫: { en: "Tsukuba Purple", zh: "筑波紫", "zh-Hant": "筑波紫", ko: "쓰쿠바 보라" },
  ロイヤルパープル: { en: "Royal Purple", zh: "皇家紫", "zh-Hant": "皇家紫", ko: "로열 퍼플" },
  古代紫: { en: "Ancient Purple", zh: "古代紫", "zh-Hant": "古代紫", ko: "고대 보라" },
  プルシアンブルー: { en: "Prussian Blue", zh: "普鲁士蓝", "zh-Hant": "普魯士藍", ko: "프러시안 블루" },
  淡青: { en: "Pale Blue", zh: "淡青", "zh-Hant": "淡青", ko: "담청" },
  ロイヤルブルー: { en: "Royal Blue", zh: "皇家蓝", "zh-Hant": "皇家藍", ko: "로열 블루" },
  コバルトブルー: { en: "Cobalt Blue", zh: "钴蓝", "zh-Hant": "鈷藍", ko: "코발트 블루" },
  近大ブルー: { en: "Kindai Blue", zh: "近大蓝", "zh-Hant": "近大藍", ko: "긴다이 블루" },
  市船ブルー: { en: "Ichifuna Blue", zh: "市船蓝", "zh-Hant": "市船藍", ko: "이치후나 블루" },
  ブルー: { en: "Blue", zh: "蓝色", "zh-Hant": "藍色", ko: "블루" },
  ピンク: { en: "Pink", zh: "粉色", "zh-Hant": "粉色", ko: "핑크" },
  パープル: { en: "Purple", zh: "紫色", "zh-Hant": "紫色", ko: "퍼플" },
  ネイビーグリーン: { en: "Navy Green", zh: "藏青绿", "zh-Hant": "藏青綠", ko: "네이비 그린" },
  プラウドブルー: { en: "Proud Blue", zh: "骄傲蓝", "zh-Hant": "驕傲藍", ko: "프라우드 블루" },
  松葉緑: { en: "Pine Green", zh: "松叶绿", "zh-Hant": "松葉綠", ko: "솔잎 녹색" },
  萌黄: { en: "Sprout Green", zh: "萌黄", "zh-Hant": "萌黃", ko: "모에기" },
  万両色: { en: "Manryo Gold", zh: "万两色", "zh-Hant": "萬兩色", ko: "만료색" },
  ゴールド: { en: "Gold", zh: "金色", "zh-Hant": "金色", ko: "골드" },
  プレミアムブラック: { en: "Premium Black", zh: "尊曜黑", "zh-Hant": "尊曜黑", ko: "프리미엄 블랙" },
  ワインレッド: { en: "Wine Red", zh: "酒红", "zh-Hant": "酒紅", ko: "와인 레드" },
  ソウルレッド: { en: "Soul Red", zh: "魂动红", "zh-Hant": "魂動紅", ko: "소울 레드" },
  グリーン: { en: "Green", zh: "绿色", "zh-Hant": "綠色", ko: "그린" },
  スカイブルー: { en: "Sky Blue", zh: "天蓝", "zh-Hant": "天藍", ko: "스카이 블루" },
  トヨタレッド: { en: "Toyota Red", zh: "丰田红", "zh-Hant": "豐田紅", ko: "도요타 레드" },
  旭化成ブルー: { en: "Asahi Kasei Blue", zh: "旭化成蓝", "zh-Hant": "旭化成藍", ko: "아사히카세이 블루" },
  フロンティアレッド: { en: "Frontier Red", zh: "先锋红", "zh-Hant": "先鋒紅", ko: "프런티어 레드" },
  ホンダレッド: { en: "Honda Red", zh: "本田红", "zh-Hant": "本田紅", ko: "혼다 레드" },
  GMOブルー: { en: "GMO Blue", zh: "GMO蓝", "zh-Hant": "GMO藍", ko: "GMO 블루" },
  住友ブルー: { en: "Sumitomo Blue", zh: "住友蓝", "zh-Hant": "住友藍", ko: "스미토모 블루" },
  クリムゾン: { en: "Crimson", zh: "绯红", "zh-Hant": "緋紅", ko: "크림슨" },
  JRグリーン: { en: "JR Green", zh: "JR绿", "zh-Hant": "JR綠", ko: "JR 그린" },
  スバルブルー: { en: "Subaru Blue", zh: "斯巴鲁蓝", "zh-Hant": "速霸陸藍", ko: "스바루 블루" },
  バーミリオン: { en: "Vermilion", zh: "朱红", "zh-Hant": "朱紅", ko: "버밀리온" },
  レッド: { en: "Red", zh: "红色", "zh-Hant": "紅色", ko: "레드" },
  ターコイズ: { en: "Turquoise", zh: "松石绿", "zh-Hant": "松石綠", ko: "터쿼이즈" },
  アンバー: { en: "Amber", zh: "琥珀色", "zh-Hant": "琥珀色", ko: "앰버" },
  エメラルド: { en: "Emerald", zh: "祖母绿", "zh-Hant": "祖母綠", ko: "에메랄드" },
};

export function localizeTasukiMotif(motif: string | undefined, locale: Locale): string | undefined {
  if (!motif || locale === "ja") return motif;
  return MOTIF_LABELS[motif]?.[locale] ?? motif;
}

export type TasukiTheme = {
  /** Primary brand / tasuki hex color */
  primary: string;
  /** Secondary accent hex color */
  secondary: string;
  /** Readable text color on top of primary */
  onPrimary: string;
  /** Soft surface tint */
  tint: string;
  /** Short Japanese label or motif name */
  motif?: string;
};

type NamedRule = {
  match: string[];
  /** Exclude false-positive compound names containing a match token (e.g. 西九州大学 vs 九州大学). */
  exclude?: string[];
  /** Restrict matching to specific organization types to prevent cross-type hijacking (e.g. 高校 matching 大学). */
  types: OrganizationType[];
  theme: TasukiTheme;
};

const UNIV_TYPES: OrganizationType[] = ["university"];
const CORP_TYPES: OrganizationType[] = ["corporate_team", "company", "club"];
const HS_TYPES: OrganizationType[] = ["high_school"];

const NAMED_TASUKI_THEMES: NamedRule[] = [
  // ============================================================
  // Universities (Hakone / Hakone Qualifier / All-Japan / Izumo)
  // ============================================================
  {
    match: ["青山学院"],
    types: UNIV_TYPES,
    theme: { primary: "#006837", secondary: "#22a06b", onPrimary: "#ffffff", tint: "#ecfdf5", motif: "フレッシュグリーン" },
  },
  {
    match: ["駒澤", "駒沢"],
    types: UNIV_TYPES,
    theme: { primary: "#5b21b6", secondary: "#9333ea", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "藤紫" },
  },
  {
    match: ["早稲田"],
    types: UNIV_TYPES,
    theme: { primary: "#8a1f2d", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["東洋大", "東洋大学"],
    types: UNIV_TYPES,
    theme: { primary: "#172554", secondary: "#1e40af", onPrimary: "#ffffff", tint: "#eff6ff", motif: "鉄紺" },
  },
  {
    match: ["中央学院"],
    types: UNIV_TYPES,
    theme: { primary: "#7e22ce", secondary: "#facc15", onPrimary: "#ffffff", tint: "#faf5ff", motif: "パープル" },
  },
  {
    match: ["中央大", "中央大学"],
    types: UNIV_TYPES,
    theme: { primary: "#c8102e", secondary: "#f43f5e", onPrimary: "#ffffff", tint: "#fff1f2", motif: "真紅" },
  },
  {
    match: ["國學院", "国学院"],
    types: UNIV_TYPES,
    theme: { primary: "#6b21a8", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["創価"],
    types: UNIV_TYPES,
    theme: { primary: "#005bac", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "トリコロール" },
  },
  {
    match: ["城西大", "城西大学"],
    types: UNIV_TYPES,
    theme: { primary: "#ca8a04", secondary: "#facc15", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["法政"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#1d4ed8", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["順天堂"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["帝京大", "帝京大学"],
    types: UNIV_TYPES,
    theme: { primary: "#b91c1c", secondary: "#f97316", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ファイヤーレッド" },
  },
  {
    match: ["大東文化"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "ライトグリーン" },
  },
  {
    match: ["東海大", "東海大学"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "東海ブルー" },
  },
  {
    match: ["明治大", "明治大学"],
    types: UNIV_TYPES,
    theme: { primary: "#4c1d95", secondary: "#7c3aed", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "紫紺" },
  },
  {
    match: ["立教"],
    types: UNIV_TYPES,
    theme: { primary: "#581c87", secondary: "#9333ea", onPrimary: "#ffffff", tint: "#faf5ff", motif: "江戸紫" },
  },
  {
    match: ["山梨学院"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#0ea5e9", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "プルシアンブルー" },
  },
  {
    match: ["日本体育", "日体大"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#f8fafc", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["日本大", "日本大学"],
    types: UNIV_TYPES,
    theme: { primary: "#db2777", secondary: "#f472b6", onPrimary: "#ffffff", tint: "#fdf2f8", motif: "ピンク" },
  },
  {
    match: ["国士舘", "國士舘"],
    types: UNIV_TYPES,
    theme: { primary: "#1e40af", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["東京国際"],
    types: UNIV_TYPES,
    theme: { primary: "#0f766e", secondary: "#14b8a6", onPrimary: "#ffffff", tint: "#f0fdfa", motif: "ネイビーグリーン" },
  },
  {
    match: ["神奈川大"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "プラウドブルー" },
  },
  {
    match: ["東京農業", "東農大"],
    types: UNIV_TYPES,
    theme: { primary: "#166534", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "松葉緑" },
  },
  {
    match: ["専修"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["駿河台"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "スカイブルー" },
  },
  {
    match: ["筑波大", "筑波大学"],
    types: UNIV_TYPES,
    theme: { primary: "#6d28d9", secondary: "#eab308", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "筑波紫" },
  },
  {
    match: ["拓殖大", "拓殖大学"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#fb923c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["上武大", "上武大学"],
    types: UNIV_TYPES,
    theme: { primary: "#18181b", secondary: "#a1a1aa", onPrimary: "#ffffff", tint: "#f4f4f5", motif: "プレミアムブラック" },
  },
  {
    match: ["亜細亜"],
    types: UNIV_TYPES,
    theme: { primary: "#16a34a", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "萌黄" },
  },
  {
    match: ["麗澤", "麗沢"],
    types: UNIV_TYPES,
    theme: { primary: "#d97706", secondary: "#facc15", onPrimary: "#ffffff", tint: "#fffbeb", motif: "万両色" },
  },
  {
    match: ["慶應義塾", "慶応義塾", "慶應大", "慶応大"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "三色旗" },
  },
  {
    match: ["流通経済", "流経大"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["平成国際"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#2563eb", onPrimary: "#ffffff", tint: "#fff7ed", motif: "フラッシュオレンジ" },
  },
  {
    match: ["関東学院"],
    types: UNIV_TYPES,
    theme: { primary: "#b45309", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#fffbeb", motif: "ゴールド" },
  },
  {
    match: ["立正大", "立正大学"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#7c3aed", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["桜美林"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#f97316", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["芝浦工業", "芝浦工大"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["武蔵野学院"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["日本薬科"],
    types: UNIV_TYPES,
    theme: { primary: "#db2777", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#fdf2f8", motif: "ピンク" },
  },
  {
    match: ["東京大", "東京大学"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#7dd3fc", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "淡青" },
  },
  {
    match: ["東京経済", "東経大"],
    types: UNIV_TYPES,
    theme: { primary: "#ca8a04", secondary: "#2563eb", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["育英大", "育英大学"],
    types: UNIV_TYPES,
    theme: { primary: "#ca8a04", secondary: "#111827", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["関西学院"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#facc15", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["立命館"],
    types: UNIV_TYPES,
    theme: { primary: "#991b1b", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#fef2f2", motif: "臙脂" },
  },
  {
    match: ["関西大", "関西大学"],
    types: UNIV_TYPES,
    theme: { primary: "#172554", secondary: "#3b82f6", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["京都産業", "京産大"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["同志社"],
    types: UNIV_TYPES,
    theme: { primary: "#581c87", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "ロイヤルパープル" },
  },
  {
    match: ["大阪経済"],
    types: UNIV_TYPES,
    theme: { primary: "#6d28d9", secondary: "#818cf8", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["近畿大", "近畿大学"],
    types: UNIV_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "近大ブルー" },
  },
  {
    match: ["皇學館", "皇学館"],
    types: UNIV_TYPES,
    theme: { primary: "#6b21a8", secondary: "#c084fc", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["環太平洋"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#2563eb", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["札幌学院"],
    types: UNIV_TYPES,
    theme: { primary: "#9f1239", secondary: "#fb7185", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["広島経済"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#e11d48", onPrimary: "#ffffff", tint: "#fff1f2", motif: "ワインレッド" },
  },
  {
    match: ["鹿屋体育"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ロイヤルブルー" },
  },
  {
    match: ["日本文理大", "日本文理大学"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["東北福祉"],
    types: UNIV_TYPES,
    theme: { primary: "#6b21a8", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#faf5ff", motif: "古代紫" },
  },
  {
    match: ["新潟医療福祉"],
    types: UNIV_TYPES,
    theme: { primary: "#991b1b", secondary: "#ef4444", onPrimary: "#ffffff", tint: "#fef2f2", motif: "臙脂" },
  },
  {
    match: ["愛知工業", "愛工大"],
    types: UNIV_TYPES,
    theme: { primary: "#005bac", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["京都大", "京都大学"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#3b82f6", onPrimary: "#ffffff", tint: "#eff6ff", motif: "濃青" },
  },
  {
    match: ["名古屋大", "名古屋大学"],
    types: UNIV_TYPES,
    theme: { primary: "#14532d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["大阪大", "大阪大学"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "スカイブルー" },
  },
  {
    match: ["神戸大", "神戸大学"],
    types: UNIV_TYPES,
    theme: { primary: "#9a3412", secondary: "#ea580c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "ブリック" },
  },
  {
    match: ["九州大", "九州大学"],
    exclude: ["西九州"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#e11d48", onPrimary: "#ffffff", tint: "#fff1f2", motif: "ワインレッド" },
  },
  {
    match: ["東北大", "東北大学"],
    types: UNIV_TYPES,
    theme: { primary: "#6b21a8", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["北海道大", "北海道大学"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["一橋大", "一橋大学"],
    types: UNIV_TYPES,
    theme: { primary: "#991b1b", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#fef2f2", motif: "クリムゾン" },
  },
  {
    match: ["東京科学", "東京工業大", "東京工業大学"],
    types: UNIV_TYPES,
    theme: { primary: "#1c3177", secondary: "#3b82f6", onPrimary: "#ffffff", tint: "#eff6ff", motif: "サイエンスブルー" },
  },
  {
    match: ["横浜国立"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ロイヤルブルー" },
  },
  {
    match: ["千葉大", "千葉大学"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "ガーネット" },
  },
  {
    match: ["広島大", "広島大学"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["大阪公立", "大阪市立"],
    types: UNIV_TYPES,
    theme: { primary: "#b45309", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#fffbeb", motif: "ゴールド" },
  },
  {
    match: ["信州大", "信州大学"],
    types: UNIV_TYPES,
    theme: { primary: "#166534", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["静岡大", "静岡大学"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#6366f1", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["埼玉大", "埼玉大学"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "ライトグリーン" },
  },
  {
    match: ["新潟大", "新潟大学"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["熊本大", "熊本大学"],
    types: UNIV_TYPES,
    theme: { primary: "#4c1d95", secondary: "#eab308", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "紫紺" },
  },
  {
    match: ["鹿児島大", "鹿児島大学"],
    types: UNIV_TYPES,
    theme: { primary: "#b91c1c", secondary: "#0f766e", onPrimary: "#ffffff", tint: "#fef2f2", motif: "紅赤" },
  },
  {
    match: ["兵庫県立"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#eab308", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["岐阜大", "岐阜大学"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["三重大", "三重大学"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#0284c7", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["明治学院"],
    types: UNIV_TYPES,
    theme: { primary: "#ca8a04", secondary: "#facc15", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["龍谷"],
    types: UNIV_TYPES,
    theme: { primary: "#6b21a8", secondary: "#c084fc", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["大阪体育", "大体大"],
    types: UNIV_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["中京大", "中京大学"],
    types: UNIV_TYPES,
    theme: { primary: "#005bac", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["佛教大", "佛教大学", "仏教大", "仏教大学"],
    types: UNIV_TYPES,
    theme: { primary: "#581c87", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["福岡大", "福岡大学"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["大阪学院"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["甲南大", "甲南大学"],
    types: UNIV_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["びわこ学院"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["第一工科", "第一工業"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#64748b", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["東京理科"],
    types: UNIV_TYPES,
    theme: { primary: "#881337", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["摂南"],
    types: UNIV_TYPES,
    theme: { primary: "#ea580c", secondary: "#fb923c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["国際武道"],
    types: UNIV_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["東海学園"],
    types: UNIV_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["大阪国際"],
    types: UNIV_TYPES,
    theme: { primary: "#0369a1", secondary: "#b45309", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["湘南工科"],
    types: UNIV_TYPES,
    theme: { primary: "#0284c7", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "スカイブルー" },
  },

  // ============================================================
  // Corporate Teams (New Year Ekiden Regulars)
  // ============================================================
  {
    match: ["トヨタ自動車九州"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#facc15", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["トヨタ紡織"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["トヨタ自動車"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#111827", onPrimary: "#ffffff", tint: "#fef2f2", motif: "トヨタレッド" },
  },
  {
    match: ["旭化成"],
    types: CORP_TYPES,
    theme: { primary: "#0284c7", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "旭化成ブルー" },
  },
  {
    match: ["富士通"],
    types: CORP_TYPES,
    theme: { primary: "#e11d48", secondary: "#1f2937", onPrimary: "#ffffff", tint: "#fff1f2", motif: "フロンティアレッド" },
  },
  {
    match: ["Honda", "ホンダ"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#f8fafc", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ホンダレッド" },
  },
  {
    match: ["GMO"],
    types: CORP_TYPES,
    theme: { primary: "#0066cc", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "GMOブルー" },
  },
  {
    match: ["住友電工"],
    types: CORP_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#0ea5e9", onPrimary: "#ffffff", tint: "#eff6ff", motif: "住友ブルー" },
  },
  {
    match: ["三菱重工", "MHPS"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#475569", onPrimary: "#ffffff", tint: "#fef2f2", motif: "クリムゾン" },
  },
  {
    match: ["JR東日本"],
    types: CORP_TYPES,
    theme: { primary: "#15803d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "JRグリーン" },
  },
  {
    match: ["SUBARU", "スバル"],
    types: CORP_TYPES,
    theme: { primary: "#1e40af", secondary: "#3b82f6", onPrimary: "#ffffff", tint: "#eff6ff", motif: "スバルブルー" },
  },
  {
    match: ["花王", "Kao", "カネボウ"],
    types: CORP_TYPES,
    theme: { primary: "#16a34a", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["ヤクルト"],
    types: CORP_TYPES,
    theme: { primary: "#0f172a", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f8fafc", motif: "ネイビー" },
  },
  {
    match: ["SGホールディングス"],
    types: CORP_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["クラフティア", "九電工"],
    types: CORP_TYPES,
    theme: { primary: "#ca8a04", secondary: "#111827", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["黒崎播磨"],
    types: CORP_TYPES,
    theme: { primary: "#9a3412", secondary: "#ea580c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "バーミリオン" },
  },
  {
    match: ["サンベルクス"],
    types: CORP_TYPES,
    theme: { primary: "#e11d48", secondary: "#fb7185", onPrimary: "#ffffff", tint: "#fff1f2", motif: "レッド" },
  },
  {
    match: ["ロジスティード", "日立物流"],
    types: CORP_TYPES,
    theme: { primary: "#ca8a04", secondary: "#facc15", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["NTT西日本"],
    types: CORP_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["安川電機"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#1e293b", onPrimary: "#ffffff", tint: "#fef2f2", motif: "クリムゾン" },
  },
  {
    match: ["コニカミノルタ"],
    types: CORP_TYPES,
    theme: { primary: "#0066b3", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["中国電力"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["マツダ"],
    types: CORP_TYPES,
    theme: { primary: "#991b1b", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ソウルレッド" },
  },
  {
    match: ["中電工"],
    types: CORP_TYPES,
    theme: { primary: "#0284c7", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["JFEスチール"],
    types: CORP_TYPES,
    theme: { primary: "#0369a1", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["愛三工業"],
    types: CORP_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["プレス工業"],
    types: CORP_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#facc15", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["NTN"],
    types: CORP_TYPES,
    theme: { primary: "#004ea2", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["YKK"],
    types: CORP_TYPES,
    theme: { primary: "#005bac", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["トーエネック"],
    types: CORP_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["愛知製鋼"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#1d4ed8", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["小森コーポレーション"],
    types: CORP_TYPES,
    theme: { primary: "#0f766e", secondary: "#f97316", onPrimary: "#ffffff", tint: "#f0fdfa", motif: "ターコイズ" },
  },
  {
    match: ["コモディイイダ"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#fb7185", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["ひらまつ病院"],
    types: CORP_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["中央発條", "中央発条"],
    types: CORP_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["大塚製薬"],
    types: CORP_TYPES,
    theme: { primary: "#005bac", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["埼玉医科大学"],
    types: CORP_TYPES,
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["大阪ガス"],
    types: CORP_TYPES,
    theme: { primary: "#0f172a", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f8fafc", motif: "ネイビー" },
  },
  {
    match: ["西鉄"],
    types: CORP_TYPES,
    theme: { primary: "#1e40af", secondary: "#0f172a", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["富士山GX", "富士山の銘水"],
    types: CORP_TYPES,
    theme: { primary: "#0284c7", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "スカイブルー" },
  },
  {
    match: ["NDソフト"],
    types: CORP_TYPES,
    theme: { primary: "#0369a1", secondary: "#f97316", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["戸上電機"],
    types: CORP_TYPES,
    theme: { primary: "#b91c1c", secondary: "#2563eb", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["セキノ興産"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#2563eb", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ファイヤーレッド" },
  },
  {
    match: ["DeNA"],
    types: CORP_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["警視庁"],
    types: CORP_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["大阪府警"],
    types: CORP_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["スズキ"],
    types: CORP_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["日清食品"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#facc15", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["八千代工業"],
    types: CORP_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["自衛隊体育学校"],
    types: CORP_TYPES,
    theme: { primary: "#3f6212", secondary: "#84cc16", onPrimary: "#ffffff", tint: "#f7fee7", motif: "グリーン" },
  },
  {
    match: ["ラフィネ"],
    types: CORP_TYPES,
    theme: { primary: "#ca8a04", secondary: "#facc15", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["武田薬品"],
    types: CORP_TYPES,
    theme: { primary: "#db2777", secondary: "#f472b6", onPrimary: "#ffffff", tint: "#fdf2f8", motif: "ピンク" },
  },
  {
    match: ["JR九州"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#111827", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["ホシザキ"],
    types: CORP_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#06b6d4", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["京セラ"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#eab308", onPrimary: "#ffffff", tint: "#fef2f2", motif: "京セラレッド" },
  },
  {
    match: ["日本製鉄"],
    types: CORP_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "コバルトブルー" },
  },
  {
    match: ["日本郵政"],
    types: CORP_TYPES,
    theme: { primary: "#dc2626", secondary: "#ef4444", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ゆうせいレッド" },
  },
  {
    match: ["日亜化学"],
    types: CORP_TYPES,
    theme: { primary: "#1e40af", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },

  // ============================================================
  // Powerhouse High Schools (National High School Ekiden)
  // ============================================================
  {
    match: ["佐久長聖"],
    types: HS_TYPES,
    theme: { primary: "#0f766e", secondary: "#2dd4bf", onPrimary: "#ffffff", tint: "#f0fdfa", motif: "ターコイズ" },
  },
  {
    match: ["仙台育英"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#eab308", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["洛南"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["倉敷高校", "倉敷高"],
    types: HS_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["世羅"],
    types: HS_TYPES,
    theme: { primary: "#b91c1c", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["八千代松陰"],
    types: HS_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["学法石川", "学校法人石川"],
    types: HS_TYPES,
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["九州学院"],
    types: HS_TYPES,
    theme: { primary: "#b45309", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#fffbeb", motif: "アンバー" },
  },
  {
    match: ["西脇工業", "西脇工"],
    types: HS_TYPES,
    theme: { primary: "#047857", secondary: "#34d399", onPrimary: "#ffffff", tint: "#ecfdf5", motif: "エメラルド" },
  },
  {
    match: ["埼玉栄"],
    types: HS_TYPES,
    theme: { primary: "#d97706", secondary: "#fbbf24", onPrimary: "#ffffff", tint: "#fffbeb", motif: "オレンジ" },
  },
  {
    match: ["大牟田"],
    types: HS_TYPES,
    theme: { primary: "#dc2626", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["鳥栖工業", "鳥栖工"],
    types: HS_TYPES,
    theme: { primary: "#881337", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["須磨学園"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["西京高校", "西京高"],
    types: HS_TYPES,
    theme: { primary: "#881337", secondary: "#e11d48", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["伊賀白鳳", "上野工業", "上野工"],
    types: HS_TYPES,
    theme: { primary: "#881337", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["豊川高校", "豊川高等学校"],
    types: HS_TYPES,
    theme: { primary: "#dc2626", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["東京農業大学第二", "東京農大二", "東農大二", "農大二"],
    types: HS_TYPES,
    theme: { primary: "#166534", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "松葉緑" },
  },
  {
    match: ["水城"],
    types: HS_TYPES,
    theme: { primary: "#4c1d95", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "紫紺" },
  },
  {
    match: ["鹿児島実業", "鹿実"],
    types: HS_TYPES,
    theme: { primary: "#b91c1c", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["札幌山の手"],
    types: HS_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["山梨学院"],
    types: HS_TYPES,
    theme: { primary: "#0284c7", secondary: "#0ea5e9", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "プルシアンブルー" },
  },
  {
    match: ["小林高校", "小林高等学校", "小林高"],
    types: HS_TYPES,
    theme: { primary: "#b91c1c", secondary: "#ef4444", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["青森山田"],
    types: HS_TYPES,
    theme: { primary: "#15803d", secondary: "#f97316", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["秋田工業", "秋田工"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "コバルトブルー" },
  },
  {
    match: ["大分東明"],
    types: HS_TYPES,
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["浜松日体"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["鹿児島城西"],
    types: HS_TYPES,
    theme: { primary: "#0284c7", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["國學院久我山", "国学院久我山", "國學院大學久我山"],
    types: HS_TYPES,
    theme: { primary: "#991b1b", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fef2f2", motif: "クリムゾン" },
  },
  {
    match: ["市船橋", "市立船橋"],
    types: HS_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "市船ブルー" },
  },
  {
    match: ["流通経済大学付属柏", "流経大柏", "流経大付柏"],
    types: HS_TYPES,
    theme: { primary: "#dc2626", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["報徳学園", "報徳"],
    types: HS_TYPES,
    theme: { primary: "#166534", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["智辯カレッジ", "智弁カレッジ", "智辯学園", "智弁学園"],
    types: HS_TYPES,
    theme: { primary: "#991b1b", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "臙脂" },
  },
  {
    match: ["一関学院"],
    types: HS_TYPES,
    theme: { primary: "#b91c1c", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["相洋"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["東北高校", "東北高等学校", "東北高"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["中越高校", "中越高等学校", "中越高"],
    types: HS_TYPES,
    theme: { primary: "#881337", secondary: "#18181b", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["那須拓陽"],
    types: HS_TYPES,
    theme: { primary: "#4d7c0f", secondary: "#a3e635", onPrimary: "#ffffff", tint: "#f7fee7", motif: "ライムグリーン" },
  },
  {
    match: ["鎮西学院"],
    types: HS_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["鳥取城北"],
    types: HS_TYPES,
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["滋賀学園"],
    types: HS_TYPES,
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["関西大学北陽", "関大北陽"],
    types: HS_TYPES,
    theme: { primary: "#dc2626", secondary: "#15803d", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["遊学館"],
    types: HS_TYPES,
    theme: { primary: "#b45309", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#fffbeb", motif: "ゴールド" },
  },
  {
    match: ["法政大学第二", "法政二"],
    types: HS_TYPES,
    theme: { primary: "#ea580c", secondary: "#1d4ed8", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["専修大学松戸", "専大松戸"],
    types: HS_TYPES,
    theme: { primary: "#15803d", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["北海道栄"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#991b1b", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["美方高校", "美方高"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["東海大山形", "東海大学山形"],
    types: HS_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "東海ブルー" },
  },
  {
    match: ["東海大相模", "東海大学付属相模"],
    types: HS_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "東海ブルー" },
  },
  {
    match: ["東海大札幌", "東海大学付属札幌", "東海大四"],
    types: HS_TYPES,
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "東海ブルー" },
  },
  {
    match: ["四日市工", "四日市工業"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["富山商", "富山商業"],
    types: HS_TYPES,
    theme: { primary: "#6b21a8", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "パープル" },
  },
  {
    match: ["高岡向陵"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["樹徳"],
    types: HS_TYPES,
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["東京農業大学第三", "東京農大三", "東農大三", "農大三"],
    types: HS_TYPES,
    theme: { primary: "#166534", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "松葉緑" },
  },
  {
    match: ["東洋大牛久", "東洋大学附属牛久"],
    types: HS_TYPES,
    theme: { primary: "#172554", secondary: "#1e40af", onPrimary: "#ffffff", tint: "#eff6ff", motif: "鉄紺" },
  },
  {
    match: ["作新学院"],
    types: HS_TYPES,
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ロイヤルブルー" },
  },
  {
    match: ["花咲徳栄"],
    types: HS_TYPES,
    theme: { primary: "#dc2626", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["拓殖大学第一", "拓大一", "拓大第一"],
    types: HS_TYPES,
    theme: { primary: "#ea580c", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["智辯和歌山", "智弁和歌山"],
    types: HS_TYPES,
    theme: { primary: "#991b1b", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "臙脂" },
  },
  {
    match: ["松山商", "松山商業"],
    types: HS_TYPES,
    theme: { primary: "#1e3a8a", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["中京大中京", "中京大学附属中京"],
    types: HS_TYPES,
    theme: { primary: "#005bac", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
];

const FALLBACK_BY_TYPE: Record<OrganizationType, TasukiTheme> = {
  university: { primary: "#334155", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#f1f5f9" },
  high_school: { primary: "#475569", secondary: "#cbd5e1", onPrimary: "#ffffff", tint: "#f8fafc" },
  junior_high_school: { primary: "#64748b", secondary: "#cbd5e1", onPrimary: "#ffffff", tint: "#f8fafc" },
  corporate_team: { primary: "#1e293b", secondary: "#64748b", onPrimary: "#ffffff", tint: "#f1f5f9" },
  company: { primary: "#334155", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#f8fafc" },
  prefecture_representative: { primary: "#475569", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#f1f5f9" },
  student_union_select: { primary: "#1e293b", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#f8fafc" },
  club: { primary: "#475569", secondary: "#94a3b8", onPrimary: "#ffffff", tint: "#f8fafc" },
  organizer: { primary: "#52525b", secondary: "#a1a1aa", onPrimary: "#ffffff", tint: "#fafafa" },
  unknown: { primary: "#64748b", secondary: "#cbd5e1", onPrimary: "#ffffff", tint: "#f8fafc" },
};

function resolveEffectiveType(
  normalizedName: string,
  explicitType?: OrganizationType | string | null,
): OrganizationType | null {
  if (explicitType && explicitType !== "unknown" && explicitType in FALLBACK_BY_TYPE) {
    return explicitType as OrganizationType;
  }
  if (!normalizedName) return null;
  if (/(?:中学校|中学|中)$/.test(normalizedName)) return "junior_high_school";
  if (/(?:高等学校|高校|高等部|高)$/.test(normalizedName) && !normalizedName.includes("高専")) {
    return "high_school";
  }
  if (/(?:大学大学院|大学|大)$/.test(normalizedName)) return "university";
  return null;
}

export function getTasukiTheme(
  name?: string | null,
  type?: OrganizationType | string | null,
): TasukiTheme {
  const normalized = (name ?? "").trim();
  const effectiveType = resolveEffectiveType(normalized, type);

  if (normalized && !normalized.includes("合同")) {
    for (const rule of NAMED_TASUKI_THEMES) {
      if (effectiveType && !rule.types.includes(effectiveType)) {
        continue;
      }
      if (rule.exclude?.some((token) => normalized.includes(token))) {
        continue;
      }
      if (rule.match.some((token) => normalized.includes(token))) {
        return rule.theme;
      }
    }
  }

  if (type && type in FALLBACK_BY_TYPE) {
    return FALLBACK_BY_TYPE[type as OrganizationType];
  }

  return FALLBACK_BY_TYPE.unknown;
}

/** @internal Exported for test coverage of motif localization and theme invariants. */
export const __TESTING__ = {
  NAMED_TASUKI_THEMES,
  MOTIF_LABELS,
  FALLBACK_BY_TYPE,
};
