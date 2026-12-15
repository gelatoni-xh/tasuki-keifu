import type { Prisma } from "@prisma/client";
import * as OpenCC from "opencc-js";

function normalizeJaSearchQuery(value: string): string {
  return value.replace(/　/g, " ").replace(/\s+/g, "");
}

const cnToTw = OpenCC.Converter({ from: "cn", to: "tw" });
const twToJp = OpenCC.Converter({ from: "tw", to: "jp" });
const jpToTw = OpenCC.Converter({ from: "jp", to: "tw" });
const twToCn = OpenCC.Converter({ from: "tw", to: "cn" });

/**
 * High-frequency Simplified Chinese -> Japanese Shinjitai / Ekiden Kanji mappings
 * that OpenCC cn->tw->jp alone may leave in Traditional form (e.g. 黑->黒, 稻->稲, 泽->澤).
 */
const ZH_TO_JP_KANJI_MAP: Record<string, string> = {
  黑: "黒",
  泽: "澤",
  铃: "鈴",
  稻: "稲",
  岛: "島",
  广: "広",
  齐: "斉",
  斋: "斎",
  樱: "桜",
  边: "辺",
  滨: "浜",
  泷: "滝",
  龟: "亀",
  龙: "龍",
  驹: "駒",
  创: "創",
  价: "価",
  馆: "館",
  东: "東",
  亚: "亜",
  冈: "岡",
  桥: "橋",
  长: "長",
  圣: "聖",
  仓: "倉",
  罗: "羅",
  实: "実",
  业: "業",
  团: "団",
  驿: "駅",
  传: "伝",
  预: "予",
  选: "選",
  云: "雲",
  鹤: "鶴",
  鸟: "鳥",
  骏: "駿",
  阳: "陽",
  辉: "輝",
  凉: "涼",
  优: "優",
  飒: "颯",
  莲: "蓮",
  陆: "陸",
  树: "樹",
  叶: "葉",
  启: "啓",
  庆: "慶",
  宪: "憲",
  谦: "謙",
  诚: "誠",
  宽: "寛",
  丰: "豊",
  满: "満",
  荣: "栄",
  铁: "鉄",
  钢: "鋼",
  电: "電",
  车: "車",
  马: "馬",
  关: "関",
  爱: "愛",
  贺: "賀",
  库: "庫",
  绳: "縄",
  县: "県",
  体: "体",
  会: "会",
  学: "学",
  国: "国",
  专: "専",
  顺: "順",
  明: "明",
  法: "法",
  帝: "帝",
  城: "城",
  农: "農",
  商: "商",
  工: "工",
  高: "高",
};

function mapChars(text: string, table: Record<string, string>): string {
  let out = "";
  for (const ch of text) {
    out += table[ch] ?? ch;
  }
  return out;
}

export function hiraganaToKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

export function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

const DIGRAPH_ROMAJI: Record<string, string> = {
  キャ: "kya", キュ: "kyu", キョ: "kyo",
  シャ: "sha", シュ: "shu", ショ: "sho",
  チャ: "cha", チュ: "chu", チョ: "cho",
  ニャ: "nya", ニュ: "nyu", ニョ: "nyo",
  ヒャ: "hya", ヒュ: "hyu", ヒョ: "hyo",
  ミャ: "mya", ミュ: "myu", ミョ: "myo",
  リャ: "rya", リュ: "ryu", リョ: "ryo",
  ギャ: "gya", ギュ: "gyu", ギョ: "gyo",
  ジャ: "ja", ジュ: "ju", ジョ: "jo",
  ビャ: "bya", ビュ: "byu", ビョ: "byo",
  ピャ: "pya", ピュ: "pyu", ピョ: "pyo",
  ファ: "fa", フィ: "fi", フェ: "fe", フォ: "fo",
  ティ: "ti", ディ: "di", トゥ: "tu", ドゥ: "du",
  ウィ: "wi", ウェ: "we", ウォ: "wo",
  ヴァ: "va", ヴィ: "vi", ヴェ: "ve", ヴォ: "vo",
  チェ: "che", シェ: "she", ジェ: "je",
};

const MONOGRAPH_ROMAJI: Record<string, string> = {
  ア: "a", イ: "i", ウ: "u", エ: "e", オ: "o",
  カ: "ka", キ: "ki", ク: "ku", ケ: "ke", コ: "ko",
  サ: "sa", シ: "shi", ス: "su", セ: "se", ソ: "so",
  タ: "ta", チ: "chi", ツ: "tsu", テ: "te", ト: "to",
  ナ: "na", ニ: "ni", ヌ: "nu", ネ: "ne", ノ: "no",
  ハ: "ha", ヒ: "hi", フ: "fu", ヘ: "he", ホ: "ho",
  マ: "ma", ミ: "mi", ム: "mu", メ: "me", モ: "mo",
  ヤ: "ya", ユ: "yu", ヨ: "yo",
  ラ: "ra", リ: "ri", ル: "ru", レ: "re", ロ: "ro",
  ワ: "wa", ヲ: "o", ン: "n",
  ガ: "ga", ギ: "gi", グ: "gu", ゲ: "ge", ゴ: "go",
  ザ: "za", ジ: "ji", ズ: "zu", ゼ: "ze", ゾ: "zo",
  ダ: "da", ヂ: "ji", ヅ: "zu", デ: "de", ド: "do",
  バ: "ba", ビ: "bi", ブ: "bu", ベ: "be", ボ: "bo",
  パ: "pa", ピ: "pi", プ: "pu", ペ: "pe", ポ: "po",
  ヴ: "vu",
  ァ: "a", ィ: "i", ゥ: "u", ェ: "e", ォ: "o",
  ャ: "ya", ュ: "yu", ョ: "yo",
};

/**
 * Standard Hepburn Kana -> Romaji converter for athlete names.
 * Example: "クロダ アサヒ" -> "Kuroda Asahi"
 */
export function kanaToRomaji(kana: string): string {
  const kata = hiraganaToKatakana(kana.trim()).replace(/[　・･]+/g, " ");
  if (!kata) return "";

  const words = kata.split(/\s+/).filter(Boolean);
  const convertedWords = words.map((word) => {
    let out = "";
    let i = 0;
    while (i < word.length) {
      const ch = word[i];
      if (ch === "ッ") {
        const nextTwo = word.slice(i + 1, i + 3);
        const nextOne = word[i + 1] ?? "";
        const nextRom = DIGRAPH_ROMAJI[nextTwo] ?? MONOGRAPH_ROMAJI[nextOne] ?? "";
        if (nextRom) {
          out += nextRom.startsWith("ch") ? "t" : nextRom[0];
        }
        i += 1;
        continue;
      }
      if (ch === "ー") {
        // Skip macron in ASCII romaji search form (standard Japanese runner romaji style)
        i += 1;
        continue;
      }
      const pair = word.slice(i, i + 2);
      if (DIGRAPH_ROMAJI[pair]) {
        out += DIGRAPH_ROMAJI[pair];
        i += 2;
        continue;
      }
      if (MONOGRAPH_ROMAJI[ch]) {
        out += MONOGRAPH_ROMAJI[ch];
        i += 1;
        continue;
      }
      out += ch;
      i += 1;
    }
    if (!out) return "";
    // Standard passport/JAAF Hepburn long-vowel elision (Satou -> Sato, Yuuki -> Yuki, Ryuusei -> Ryusei)
    const hepburn = out.replace(/ou/g, "o").replace(/uu/g, "u");
    return hepburn[0].toUpperCase() + hepburn.slice(1);
  });

  return convertedWords.filter(Boolean).join(" ");
}

/**
 * Expands a user's search query into Japanese Kanji / Kana / Traditional / Simplified variants
 * so Chinese (Simplified/Traditional), Japanese (Hiragana/Katakana/Kanji), and Latin queries all match seamlessly.
 */
export function expandMultilingualTextVariants(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const variants = new Set<string>([trimmed]);

  // Hiragana <-> Katakana
  if (/[\u3041-\u3096]/.test(trimmed)) {
    variants.add(hiraganaToKatakana(trimmed));
  }
  if (/[\u30A1-\u30F6]/.test(trimmed)) {
    variants.add(katakanaToHiragana(trimmed));
  }

  // CJK / Hanzi -> Japanese Kanji (Simplified -> Traditional -> JP Shinjitai + custom Kanji supplement)
  if (/[\p{Script=Han}]/u.test(trimmed)) {
    const directJp = mapChars(trimmed, ZH_TO_JP_KANJI_MAP);
    variants.add(directJp);
    try {
      const tw = cnToTw(trimmed);
      variants.add(tw);
      variants.add(twToJp(tw));
      variants.add(mapChars(twToJp(tw), ZH_TO_JP_KANJI_MAP));
      // Also support JP -> CN in case displayNameZh/nameZh exists
      variants.add(twToCn(jpToTw(trimmed)));
    } catch {
      // Ignore OpenCC conversion errors gracefully
    }
  }

  return Array.from(variants).filter(Boolean);
}

export function extractLatinTokens(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!/[A-Za-z]/.test(trimmed)) return [];
  return trimmed
    .toLowerCase()
    .split(/[\s　\-_.]+/)
    .filter((token) => token.length >= 2);
}

/**
 * Builds a Prisma PersonWhereInput supporting:
 * - Japanese Kanji, Hiragana, Katakana
 * - Simplified & Traditional Chinese (e.g., "黑田" -> "黒田", "铃木" -> "鈴木")
 * - Order-independent English/Romaji queries (e.g., "Asahi Kuroda" matches "KURODA Asahi" and slug "asahi-kuroda")
 */
export function buildPersonSearchWhere(rawQuery: string): Prisma.PersonWhereInput | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const variants = expandMultilingualTextVariants(trimmed);
  const orConditions: Prisma.PersonWhereInput[] = [];

  for (const variant of variants) {
    const normalizedJa = normalizeJaSearchQuery(variant);
    orConditions.push(
      { displayNameJa: { contains: variant, mode: "insensitive" } },
      { displayNameKana: { contains: variant, mode: "insensitive" } },
      { displayNameRoman: { contains: variant, mode: "insensitive" } },
      { displayNameZh: { contains: variant, mode: "insensitive" } },
      { displayNameEn: { contains: variant, mode: "insensitive" } },
      { nameVariants: { some: { value: { contains: variant, mode: "insensitive" } } } },
    );
    if (normalizedJa) {
      orConditions.push({ displayNameJaSearch: { contains: normalizedJa, mode: "insensitive" } });
      if (normalizedJa !== variant) {
        orConditions.push({ nameVariants: { some: { value: { contains: normalizedJa, mode: "insensitive" } } } });
      }
    }
  }

  // Order-independent Romaji / English / slug token matching ("Asahi Kuroda" -> AND ["asahi", "kuroda"])
  const latinTokens = extractLatinTokens(trimmed);
  if (latinTokens.length >= 2) {
    orConditions.push({
      AND: latinTokens.map((token) => ({
        OR: [
          { displayNameRoman: { contains: token, mode: "insensitive" as const } },
          { displayNameEn: { contains: token, mode: "insensitive" as const } },
          { slug: { contains: token, mode: "insensitive" as const } },
        ],
      })),
    });
  } else if (latinTokens.length === 1) {
    orConditions.push({ slug: { contains: latinTokens[0], mode: "insensitive" } });
  }

  return { OR: orConditions };
}

/**
 * In-memory multilingual matcher for Organization / Competition / Roster search.
 */
export function matchesMultilingualQuery(
  haystackValues: Array<string | null | undefined>,
  rawQuery: string,
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const normalizedHaystack = haystackValues
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.trim().toLowerCase());

  if (normalizedHaystack.length === 0) return false;
  const joinedHaystack = normalizedHaystack.join(" ");
  const compactHaystack = joinedHaystack.replace(/[\s　・･\-_]+/g, "");

  // 1. Check any expanded text variant (Kanji / Simplified / Traditional / Hiragana / Katakana / Korean)
  const variants = expandMultilingualTextVariants(trimmed);
  for (const variant of variants) {
    const vLower = variant.toLowerCase();
    const vCompact = vLower.replace(/[\s　・･\-_]+/g, "");
    if (joinedHaystack.includes(vLower) || (vCompact && compactHaystack.includes(vCompact))) {
      return true;
    }
  }

  // 2. Order-independent Latin token matching ("Aoyama Gakuin", "Asahi Kuroda")
  const latinTokens = extractLatinTokens(trimmed);
  if (latinTokens.length > 0 && latinTokens.every((token) => joinedHaystack.includes(token))) {
    return true;
  }

  return false;
}
