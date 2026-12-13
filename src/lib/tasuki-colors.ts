import type { OrganizationType } from "@prisma/client";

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
  theme: TasukiTheme;
};

const NAMED_TASUKI_THEMES: NamedRule[] = [
  // Major Universities (Hakone / University Ekiden)
  {
    match: ["青山学院"],
    theme: { primary: "#006837", secondary: "#22a06b", onPrimary: "#ffffff", tint: "#ecfdf5", motif: "フレッシュグリーン" },
  },
  {
    match: ["駒澤", "駒沢"],
    theme: { primary: "#5b21b6", secondary: "#9333ea", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "藤紫" },
  },
  {
    match: ["早稲田"],
    theme: { primary: "#8a1f2d", secondary: "#be123c", onPrimary: "#ffffff", tint: "#fff1f2", motif: "臙脂" },
  },
  {
    match: ["東洋"],
    theme: { primary: "#172554", secondary: "#1e40af", onPrimary: "#ffffff", tint: "#eff6ff", motif: "鉄紺" },
  },
  {
    match: ["中央大", "中央大学"],
    theme: { primary: "#c8102e", secondary: "#f43f5e", onPrimary: "#ffffff", tint: "#fff1f2", motif: "真紅" },
  },
  {
    match: ["國學院", "国学院"],
    theme: { primary: "#6b21a8", secondary: "#a855f7", onPrimary: "#ffffff", tint: "#faf5ff", motif: "紫" },
  },
  {
    match: ["創価"],
    theme: { primary: "#005bac", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "トリコロール" },
  },
  {
    match: ["城西"],
    theme: { primary: "#ca8a04", secondary: "#facc15", onPrimary: "#111827", tint: "#fefce8", motif: "イエロー" },
  },
  {
    match: ["法政"],
    theme: { primary: "#ea580c", secondary: "#1d4ed8", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["順天堂"],
    theme: { primary: "#1e3a8a", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["帝京"],
    theme: { primary: "#b91c1c", secondary: "#f97316", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ファイヤーレッド" },
  },
  {
    match: ["大東文化"],
    theme: { primary: "#15803d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "ライトグリーン" },
  },
  {
    match: ["東海大", "東海大学"],
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "東海ブルー" },
  },
  {
    match: ["明治"],
    theme: { primary: "#4c1d95", secondary: "#7c3aed", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "紫紺" },
  },
  {
    match: ["立教"],
    theme: { primary: "#581c87", secondary: "#9333ea", onPrimary: "#ffffff", tint: "#faf5ff", motif: "江戸紫" },
  },
  {
    match: ["山梨学院"],
    theme: { primary: "#0284c7", secondary: "#0ea5e9", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "プルシアンブルー" },
  },
  {
    match: ["日本体育", "日体大"],
    theme: { primary: "#1d4ed8", secondary: "#f8fafc", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["日本大", "日本大学"],
    theme: { primary: "#db2777", secondary: "#f472b6", onPrimary: "#ffffff", tint: "#fdf2f8", motif: "ピンク" },
  },
  {
    match: ["中央学院"],
    theme: { primary: "#7e22ce", secondary: "#facc15", onPrimary: "#ffffff", tint: "#faf5ff", motif: "パープル" },
  },
  {
    match: ["国士舘", "國士舘"],
    theme: { primary: "#1e40af", secondary: "#dc2626", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["東京国際"],
    theme: { primary: "#0f766e", secondary: "#14b8a6", onPrimary: "#ffffff", tint: "#f0fdfa", motif: "ネイビーグリーン" },
  },
  {
    match: ["神奈川大"],
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "プラウドブルー" },
  },
  {
    match: ["東京農業", "東農大"],
    theme: { primary: "#166534", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "松葉緑" },
  },
  {
    match: ["専修"],
    theme: { primary: "#15803d", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["駿河台"],
    theme: { primary: "#0284c7", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "スカイブルー" },
  },

  // Major Corporate Teams (New Year Ekiden)
  {
    match: ["トヨタ自動車"],
    theme: { primary: "#dc2626", secondary: "#111827", onPrimary: "#ffffff", tint: "#fef2f2", motif: "トヨタレッド" },
  },
  {
    match: ["旭化成"],
    theme: { primary: "#0284c7", secondary: "#1e3a8a", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "旭化成ブルー" },
  },
  {
    match: ["富士通"],
    theme: { primary: "#e11d48", secondary: "#1f2937", onPrimary: "#ffffff", tint: "#fff1f2", motif: "フロンティアレッド" },
  },
  {
    match: ["Honda", "ホンダ"],
    theme: { primary: "#b91c1c", secondary: "#f8fafc", onPrimary: "#ffffff", tint: "#fef2f2", motif: "ホンダレッド" },
  },
  {
    match: ["GMO"],
    theme: { primary: "#0066cc", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#eff6ff", motif: "GMOブルー" },
  },
  {
    match: ["住友電工"],
    theme: { primary: "#1d4ed8", secondary: "#0ea5e9", onPrimary: "#ffffff", tint: "#eff6ff", motif: "住友ブルー" },
  },
  {
    match: ["三菱重工"],
    theme: { primary: "#b91c1c", secondary: "#475569", onPrimary: "#ffffff", tint: "#fef2f2", motif: "クリムゾン" },
  },
  {
    match: ["JR東日本"],
    theme: { primary: "#15803d", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "JRグリーン" },
  },
  {
    match: ["SUBARU", "スバル"],
    theme: { primary: "#1e40af", secondary: "#3b82f6", onPrimary: "#ffffff", tint: "#eff6ff", motif: "スバルブルー" },
  },
  {
    match: ["Kao", "花王"],
    theme: { primary: "#16a34a", secondary: "#86efac", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["ヤクルト"],
    theme: { primary: "#0f172a", secondary: "#22c55e", onPrimary: "#ffffff", tint: "#f8fafc", motif: "ネイビー" },
  },
  {
    match: ["SGホールディングス"],
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["九電工"],
    theme: { primary: "#ea580c", secondary: "#fb923c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "オレンジ" },
  },
  {
    match: ["黒崎播磨"],
    theme: { primary: "#9a3412", secondary: "#ea580c", onPrimary: "#ffffff", tint: "#fff7ed", motif: "バーミリオン" },
  },
  {
    match: ["サンベルクス"],
    theme: { primary: "#e11d48", secondary: "#fb7185", onPrimary: "#ffffff", tint: "#fff1f2", motif: "レッド" },
  },

  // Powerhouse High Schools
  {
    match: ["佐久長聖"],
    theme: { primary: "#0f766e", secondary: "#2dd4bf", onPrimary: "#ffffff", tint: "#f0fdfa", motif: "ターコイズ" },
  },
  {
    match: ["仙台育英"],
    theme: { primary: "#1e3a8a", secondary: "#eab308", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ネイビー" },
  },
  {
    match: ["洛南"],
    theme: { primary: "#1d4ed8", secondary: "#60a5fa", onPrimary: "#ffffff", tint: "#eff6ff", motif: "ブルー" },
  },
  {
    match: ["倉敷"],
    theme: { primary: "#15803d", secondary: "#4ade80", onPrimary: "#ffffff", tint: "#f0fdf4", motif: "グリーン" },
  },
  {
    match: ["世羅"],
    theme: { primary: "#b91c1c", secondary: "#f87171", onPrimary: "#ffffff", tint: "#fef2f2", motif: "レッド" },
  },
  {
    match: ["八千代松陰"],
    theme: { primary: "#0369a1", secondary: "#38bdf8", onPrimary: "#ffffff", tint: "#f0f9ff", motif: "ブルー" },
  },
  {
    match: ["学法石川"],
    theme: { primary: "#6d28d9", secondary: "#a78bfa", onPrimary: "#ffffff", tint: "#f5f3ff", motif: "パープル" },
  },
  {
    match: ["九州学院"],
    theme: { primary: "#b45309", secondary: "#f59e0b", onPrimary: "#ffffff", tint: "#fffbeb", motif: "アンバー" },
  },
  {
    match: ["西脇工業", "西脇工"],
    theme: { primary: "#047857", secondary: "#34d399", onPrimary: "#ffffff", tint: "#ecfdf5", motif: "エメラルド" },
  },
  {
    match: ["埼玉栄"],
    theme: { primary: "#d97706", secondary: "#fbbf24", onPrimary: "#ffffff", tint: "#fffbeb", motif: "オレンジ" },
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

export function getTasukiTheme(
  name?: string | null,
  type?: OrganizationType | string | null,
): TasukiTheme {
  const normalized = (name ?? "").trim();

  if (normalized) {
    for (const rule of NAMED_TASUKI_THEMES) {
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
