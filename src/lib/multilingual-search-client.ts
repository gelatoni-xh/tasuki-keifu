const ZH_TO_JP_KANJI_MAP: Record<string, string> = {
  黑: "黒", 泽: "澤", 铃: "鈴", 稻: "稲", 岛: "島", 广: "広", 齐: "斉", 斋: "斎", 樱: "桜",
  边: "辺", 滨: "浜", 泷: "滝", 龟: "亀", 龙: "龍", 驹: "駒", 创: "創", 价: "価", 馆: "館",
  东: "東", 亚: "亜", 冈: "岡", 桥: "橋", 长: "長", 圣: "聖", 仓: "倉", 罗: "羅", 实: "実",
  业: "業", 团: "団", 驿: "駅", 传: "伝", 预: "予", 选: "選", 云: "雲", 鹤: "鶴", 鸟: "鳥",
  骏: "駿", 阳: "陽", 辉: "輝", 凉: "涼", 优: "優", 飒: "颯", 莲: "蓮", 陆: "陸", 树: "樹",
  叶: "葉", 启: "啓", 庆: "慶", 宪: "憲", 谦: "謙", 诚: "誠", 宽: "寛", 丰: "豊", 满: "満",
  荣: "栄", 铁: "鉄", 钢: "鋼", 电: "電", 车: "車", 马: "馬", 关: "関", 爱: "愛", 贺: "賀",
  库: "庫", 绳: "縄", 县: "県", 专: "専", 顺: "順", 农: "農",
};

function mapZhToJp(text: string): string {
  let out = "";
  for (const ch of text) out += ZH_TO_JP_KANJI_MAP[ch] ?? ch;
  return out;
}

function hiraganaToKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * Zero-dependency client-safe multilingual filter (Chinese Shinjitai, Kana, order-independent Romaji).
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
  const compact = joined.replace(/[\s　・･\-_]+/g, "");

  const variants = new Set<string>([trimmed, mapZhToJp(trimmed)]);
  if (/[\u3041-\u3096]/.test(trimmed)) variants.add(hiraganaToKatakana(trimmed));
  if (/[\u30A1-\u30F6]/.test(trimmed)) variants.add(katakanaToHiragana(trimmed));

  for (const v of variants) {
    const vLow = v.toLowerCase();
    const vComp = vLow.replace(/[\s　・･\-_]+/g, "");
    if (joined.includes(vLow) || (vComp && compact.includes(vComp))) return true;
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
