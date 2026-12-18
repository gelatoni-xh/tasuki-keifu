import type { Locale } from "@/lib/i18n";

export const JAPAN_PREFECTURES = [
  "北海道",
  "青森県",
  "岩手県",
  "宮城県",
  "秋田県",
  "山形県",
  "福島県",
  "茨城県",
  "栃木県",
  "群馬県",
  "埼玉県",
  "千葉県",
  "東京都",
  "神奈川県",
  "新潟県",
  "富山県",
  "石川県",
  "福井県",
  "山梨県",
  "長野県",
  "岐阜県",
  "静岡県",
  "愛知県",
  "三重県",
  "滋賀県",
  "京都府",
  "大阪府",
  "兵庫県",
  "奈良県",
  "和歌山県",
  "鳥取県",
  "島根県",
  "岡山県",
  "広島県",
  "山口県",
  "徳島県",
  "香川県",
  "愛媛県",
  "高知県",
  "福岡県",
  "佐賀県",
  "長崎県",
  "熊本県",
  "大分県",
  "宮崎県",
  "鹿児島県",
  "沖縄県",
] as const;

export type JapanPrefecture = (typeof JAPAN_PREFECTURES)[number];

export function isJapanPrefecture(value: string | null | undefined): value is JapanPrefecture {
  if (!value) {
    return false;
  }

  return (JAPAN_PREFECTURES as readonly string[]).includes(value);
}

type LocalizedGeo = Record<Exclude<Locale, "ja">, string>;

const PREFECTURE_LABELS: Record<JapanPrefecture, LocalizedGeo> = {
  北海道: { en: "Hokkaido", zh: "北海道", "zh-Hant": "北海道", ko: "홋카이도" },
  青森県: { en: "Aomori", zh: "青森县", "zh-Hant": "青森縣", ko: "아오모리현" },
  岩手県: { en: "Iwate", zh: "岩手县", "zh-Hant": "岩手縣", ko: "이와테현" },
  宮城県: { en: "Miyagi", zh: "宫城县", "zh-Hant": "宮城縣", ko: "미야기현" },
  秋田県: { en: "Akita", zh: "秋田县", "zh-Hant": "秋田縣", ko: "아키타현" },
  山形県: { en: "Yamagata", zh: "山形县", "zh-Hant": "山形縣", ko: "야마가타현" },
  福島県: { en: "Fukushima", zh: "福岛县", "zh-Hant": "福島縣", ko: "후쿠시마현" },
  茨城県: { en: "Ibaraki", zh: "茨城县", "zh-Hant": "茨城縣", ko: "이바라키현" },
  栃木県: { en: "Tochigi", zh: "栃木县", "zh-Hant": "栃木縣", ko: "도치기현" },
  群馬県: { en: "Gunma", zh: "群马县", "zh-Hant": "群馬縣", ko: "군마현" },
  埼玉県: { en: "Saitama", zh: "埼玉县", "zh-Hant": "埼玉縣", ko: "사이타마현" },
  千葉県: { en: "Chiba", zh: "千叶县", "zh-Hant": "千葉縣", ko: "지바현" },
  東京都: { en: "Tokyo", zh: "东京都", "zh-Hant": "東京都", ko: "도쿄도" },
  神奈川県: { en: "Kanagawa", zh: "神奈川县", "zh-Hant": "神奈川縣", ko: "가나가와현" },
  新潟県: { en: "Niigata", zh: "新泻县", "zh-Hant": "新潟縣", ko: "니가타현" },
  富山県: { en: "Toyama", zh: "富山县", "zh-Hant": "富山縣", ko: "도야마현" },
  石川県: { en: "Ishikawa", zh: "石川县", "zh-Hant": "石川縣", ko: "이시카와현" },
  福井県: { en: "Fukui", zh: "福井县", "zh-Hant": "福井縣", ko: "후쿠이현" },
  山梨県: { en: "Yamanashi", zh: "山梨县", "zh-Hant": "山梨縣", ko: "야마나시현" },
  長野県: { en: "Nagano", zh: "长野县", "zh-Hant": "長野縣", ko: "나가노현" },
  岐阜県: { en: "Gifu", zh: "岐阜县", "zh-Hant": "岐阜縣", ko: "기후현" },
  静岡県: { en: "Shizuoka", zh: "静冈县", "zh-Hant": "靜岡縣", ko: "시즈오카현" },
  愛知県: { en: "Aichi", zh: "爱知县", "zh-Hant": "愛知縣", ko: "아이치현" },
  三重県: { en: "Mie", zh: "三重县", "zh-Hant": "三重縣", ko: "미에현" },
  滋賀県: { en: "Shiga", zh: "滋贺县", "zh-Hant": "滋賀縣", ko: "시가현" },
  京都府: { en: "Kyoto", zh: "京都府", "zh-Hant": "京都府", ko: "교토부" },
  大阪府: { en: "Osaka", zh: "大阪府", "zh-Hant": "大阪府", ko: "오사카부" },
  兵庫県: { en: "Hyogo", zh: "兵库县", "zh-Hant": "兵庫縣", ko: "효고현" },
  奈良県: { en: "Nara", zh: "奈良县", "zh-Hant": "奈良縣", ko: "나라현" },
  和歌山県: { en: "Wakayama", zh: "和歌山县", "zh-Hant": "和歌山縣", ko: "와카야마현" },
  鳥取県: { en: "Tottori", zh: "鸟取县", "zh-Hant": "鳥取縣", ko: "돗토리현" },
  島根県: { en: "Shimane", zh: "岛根县", "zh-Hant": "島根縣", ko: "시마네현" },
  岡山県: { en: "Okayama", zh: "冈山县", "zh-Hant": "岡山縣", ko: "오카야마현" },
  広島県: { en: "Hiroshima", zh: "广岛县", "zh-Hant": "廣島縣", ko: "히로시마현" },
  山口県: { en: "Yamaguchi", zh: "山口县", "zh-Hant": "山口縣", ko: "야마구치현" },
  徳島県: { en: "Tokushima", zh: "德岛县", "zh-Hant": "德島縣", ko: "도쿠시마현" },
  香川県: { en: "Kagawa", zh: "香川县", "zh-Hant": "香川縣", ko: "가가와현" },
  愛媛県: { en: "Ehime", zh: "爱媛县", "zh-Hant": "愛媛縣", ko: "에히메현" },
  高知県: { en: "Kochi", zh: "高知县", "zh-Hant": "高知縣", ko: "고치현" },
  福岡県: { en: "Fukuoka", zh: "福冈县", "zh-Hant": "福岡縣", ko: "후쿠오카현" },
  佐賀県: { en: "Saga", zh: "佐贺县", "zh-Hant": "佐賀縣", ko: "사가현" },
  長崎県: { en: "Nagasaki", zh: "长崎县", "zh-Hant": "長崎縣", ko: "나가사키현" },
  熊本県: { en: "Kumamoto", zh: "熊本县", "zh-Hant": "熊本縣", ko: "구마모토현" },
  大分県: { en: "Oita", zh: "大分县", "zh-Hant": "大分縣", ko: "오이타현" },
  宮崎県: { en: "Miyazaki", zh: "宫崎县", "zh-Hant": "宮崎縣", ko: "미야자키현" },
  鹿児島県: { en: "Kagoshima", zh: "鹿儿岛县", "zh-Hant": "鹿兒島縣", ko: "가고시마현" },
  沖縄県: { en: "Okinawa", zh: "冲绳县", "zh-Hant": "沖繩縣", ko: "오키나와현" },
};

const SHORT_PREFECTURE_MAP: Record<string, JapanPrefecture> = Object.fromEntries(
  JAPAN_PREFECTURES.map((pref) => [pref.replace(/[都府県]$/, ""), pref]),
);

const REGION_AND_ASSOC_LABELS: Record<string, LocalizedGeo> = {
  学連: { en: "Intercollegiate (Gakuren)", zh: "学联", "zh-Hant": "學聯", ko: "학련" },
  日本: { en: "Japan", zh: "日本", "zh-Hant": "日本", ko: "일본" },
  国際: { en: "International", zh: "国际", "zh-Hant": "國際", ko: "국제" },
  全国: { en: "Nationwide", zh: "全国", "zh-Hant": "全國", ko: "전국" },
  北陸: { en: "Hokuriku", zh: "北陆", "zh-Hant": "北陸", ko: "호쿠리쿠" },
  甲信越: { en: "Koshinetsu", zh: "甲信越", "zh-Hant": "甲信越", ko: "고신에쓰" },
  信越: { en: "Shinetsu", zh: "信越", "zh-Hant": "信越", ko: "신에쓰" },
  中国四国: { en: "Chugoku and Shikoku", zh: "中国与四国地区", "zh-Hant": "中國與四國地區", ko: "주고쿠·시코쿠" },
  関東: { en: "Kanto", zh: "关东", "zh-Hant": "關東", ko: "간토" },
  北関東: { en: "North Kanto", zh: "北关东", "zh-Hant": "北關東", ko: "북간토" },
  南関東: { en: "South Kanto", zh: "南关东", "zh-Hant": "南關東", ko: "남간토" },
  東北: { en: "Tohoku", zh: "东北", "zh-Hant": "東北", ko: "도호쿠" },
  北信越: { en: "Hokushinetsu", zh: "北信越", "zh-Hant": "北信越", ko: "호쿠신에쓰" },
  東海: { en: "Tokai", zh: "东海", "zh-Hant": "東海", ko: "도카이" },
  中部: { en: "Chubu", zh: "中部", "zh-Hant": "中部", ko: "주부" },
  近畿: { en: "Kinki", zh: "近畿", "zh-Hant": "近畿", ko: "긴키" },
  関西: { en: "Kansai", zh: "关西", "zh-Hant": "關西", ko: "간사이" },
  中国: { en: "Chugoku", zh: "中国地区", "zh-Hant": "中國地區", ko: "주고쿠" },
  四国: { en: "Shikoku", zh: "四国", "zh-Hant": "四國", ko: "시코쿠" },
  九州: { en: "Kyushu", zh: "九州", "zh-Hant": "九州", ko: "규슈" },
  北九州: { en: "North Kyushu", zh: "北九州", "zh-Hant": "北九州", ko: "북규슈" },
  南九州: { en: "South Kyushu", zh: "南九州", "zh-Hant": "南九州", ko: "남규슈" },
  東日本: { en: "East Japan", zh: "东日本", "zh-Hant": "東日本", ko: "동일본" },
  西日本: { en: "West Japan", zh: "西日本", "zh-Hant": "西日本", ko: "서일본" },
  ケニア: { en: "Kenya", zh: "肯尼亚", "zh-Hant": "肯亞", ko: "케냐" },
  エチオピア: { en: "Ethiopia", zh: "埃塞俄比亚", "zh-Hant": "衣索比亞", ko: "에티오피아" },
};

const REGIONS_BY_ENGLISH_NAME = new Map(
  Object.entries({ ...REGION_AND_ASSOC_LABELS, ...PREFECTURE_LABELS }).map(([ja, label]) => [label.en.toLowerCase(), ja]),
);
const JAPAN_ALIASES = new Map([["jp", "日本"], ["japan", "日本"]]);

/** Localizes official prefectures, their short forms and regional labels. */
export function localizeJapanPrefecture(value: string | null | undefined, locale: Locale): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return trimmed;

  const normalized = trimmed.normalize("NFKC");
  const region = normalized.replace(/(?:地区|地方)$/u, "");
  const english = normalized.replace(/,\s*Japan$/i, "").toLowerCase();
  const key = JAPAN_ALIASES.get(english) ?? REGIONS_BY_ENGLISH_NAME.get(english) ?? region;
  if (locale === "ja") return key !== region ? key : trimmed;

  if (isJapanPrefecture(key)) return PREFECTURE_LABELS[key][locale];

  const expanded = Object.hasOwn(SHORT_PREFECTURE_MAP, key) ? SHORT_PREFECTURE_MAP[key] : undefined;
  if (expanded) {
    const label = PREFECTURE_LABELS[expanded][locale];
    if (locale === "zh" || locale === "zh-Hant") return label.replace(/[都府县縣]$/, "");
    if (locale === "ko") return label.replace(/[도부현]$/, "");
    return label;
  }

  return Object.hasOwn(REGION_AND_ASSOC_LABELS, key) ? REGION_AND_ASSOC_LABELS[key][locale] : trimmed;
}
