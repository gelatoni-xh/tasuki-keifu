// Simplified & Traditional Chinese -> Japanese Shinjitai / common Ekiden Kanji
const ZH_TO_JP_KANJI_MAP: Record<string, string> = {
  // Simplified -> JP
  黑: "黒", 泽: "澤", 铃: "鈴", 稻: "稲", 岛: "島", 广: "広", 齐: "斉", 斋: "斎", 樱: "桜",
  边: "辺", 滨: "浜", 泷: "滝", 龟: "亀", 龙: "龍", 驹: "駒", 创: "創", 价: "価", 馆: "館",
  东: "東", 亚: "亜", 冈: "岡", 桥: "橋", 长: "長", 圣: "聖", 仓: "倉", 罗: "羅", 实: "実",
  业: "業", 团: "団", 驿: "駅", 传: "伝", 预: "予", 选: "選", 云: "雲", 鹤: "鶴", 鸟: "鳥",
  骏: "駿", 阳: "陽", 辉: "輝", 凉: "涼", 优: "優", 飒: "颯", 莲: "蓮", 陆: "陸", 树: "樹",
  叶: "葉", 启: "啓", 庆: "慶", 宪: "憲", 谦: "謙", 诚: "誠", 宽: "寛", 丰: "豊", 满: "満",
  荣: "栄", 铁: "鉄", 钢: "鋼", 电: "電", 车: "車", 马: "馬", 关: "関", 爱: "愛", 贺: "賀",
  库: "庫", 绳: "縄", 县: "県", 专: "専", 顺: "順", 农: "農", 经: "経", 济: "済", 独: "独",
  艺: "芸", 条: "条", 总: "総", 万: "万", 号: "号", 点: "点", 体: "体", 会: "会", 学: "学",
  国: "国", 崎: "崎", 冢: "塚", 筑: "筑", 濑: "瀬", 渊: "淵",
  // Traditional -> JP Shinjitai
  學: "学", 國: "国", 實: "実", 驛: "駅", 傳: "伝", 廣: "広", 櫻: "桜", 濱: "浜", 邊: "辺",
  豐: "豊", 榮: "栄", 鐵: "鉄", 體: "体", 會: "会", 專: "専", 關: "関", 條: "条", 藝: "芸",
  獨: "独", 總: "総", 萬: "万", 號: "号", 點: "点", 齋: "斎", 齊: "斉", 瀧: "滝", 龜: "亀",
  價: "価", 亞: "亜", 團: "団", 經: "経", 濟: "済", 縣: "県", 寬: "寛", 滿: "満", 繩: "縄",
  澤: "沢", 龍: "竜", 嶋: "島", 髙: "高", 﨑: "崎", 邉: "辺",
};

// Alternate Kyujitai/variant forms used in official Japanese university/athlete names (e.g. 國學院大學, 駒澤大学, 龍谷大学)
const JP_ALT_KANJI_MAP: Record<string, string> = {
  国: "國", 学: "學", 沢: "澤", 竜: "龍", 浜: "濱", 辺: "邊", 広: "廣", 桜: "櫻",
  実: "實", 駅: "驛", 伝: "傳", 斎: "齋", 斉: "齊", 高: "髙", 崎: "﨑",
};

function mapChars(text: string, table: Record<string, string>): string {
  let out = "";
  for (const ch of text) out += table[ch] ?? ch;
  return out;
}

function hiraganaToKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * Zero-dependency client-safe multilingual matcher:
 * supports Japanese Kanji (Shinjitai/Kyujitai), Hiragana/Katakana,
 * Simplified & Traditional Chinese, Korean Hangul, and order-independent Romaji/English.
 */
export function matchesMultilingualQueryClient(
  haystackValues: Array<string | null | undefined>,
  rawQuery: string,
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const joined = haystackValues
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.trim().toLowerCase())
    .join(" ");
  if (!joined) return false;

  const normalizedHaystack = mapChars(joined, ZH_TO_JP_KANJI_MAP);
  const compact = normalizedHaystack.replace(/[\s　・･\-_./]+/g, "");

  const jpShinjitai = mapChars(trimmed, ZH_TO_JP_KANJI_MAP);
  const jpKyujitai = mapChars(jpShinjitai, JP_ALT_KANJI_MAP);
  const variants = new Set<string>([trimmed, jpShinjitai, jpKyujitai]);

  if (/[\u3041-\u3096]/.test(trimmed)) variants.add(hiraganaToKatakana(trimmed));
  if (/[\u30A1-\u30F6]/.test(trimmed)) variants.add(katakanaToHiragana(trimmed));

  for (const v of variants) {
    const vLow = v.toLowerCase();
    const vComp = vLow.replace(/[\s　・･\-_./]+/g, "");
    if (
      joined.includes(vLow) ||
      normalizedHaystack.includes(vLow) ||
      (vComp && compact.includes(vComp))
    ) {
      return true;
    }
  }

  if (/[A-Za-z]/.test(trimmed)) {
    const tokens = trimmed
      .toLowerCase()
      .split(/[\s　\-_.]+/)
      .filter((t) => t.length >= 2);
    if (tokens.length > 0 && tokens.every((t) => joined.includes(t))) return true;
  }

  return false;
}
