import { isJapanPrefecture, localizeJapanPrefecture } from "@/lib/japan-prefectures";
import * as OpenCC from "opencc-js";
import type { Locale } from "@/lib/i18n";

type LocalizedEntry = Partial<Record<Exclude<Locale, "ja">, string>>;

const jpToTw = OpenCC.Converter({ from: "jp", to: "tw" });
const twToCn = OpenCC.Converter({ from: "tw", to: "cn" });
const cnToTw = OpenCC.Converter({ from: "cn", to: "tw" });

function convertJpToZh(text: string): string {
  return twToCn(jpToTw(text));
}

function convertJpToZhHant(text: string): string {
  return jpToTw(text);
}

function isPureKatakanaOrLatin(text: string): boolean {
  const cleaned = text.replace(/[\s・･\-‐‑–—()（）.]/g, "");
  if (!cleaned) return false;
  return /^[\p{Script=Katakana}ーA-Za-z0-9]+$/u.test(cleaned);
}

const COMPETITION_OVERRIDES: Record<string, LocalizedEntry> = {
  箱根駅伝: { zh: "箱根驿传", "zh-Hant": "箱根驛傳", ko: "하코네 역전", en: "Hakone Ekiden" },
  東京箱根間往復大学駅伝競走: { zh: "东京箱根间往复大学驿传竞走（箱根驿传）", "zh-Hant": "東京箱根間往復大學驛傳競走（箱根驛傳）", ko: "도쿄-하코네 간 왕복 대학 역전 경주 (하코네 역전)", en: "Hakone Ekiden" },
  箱根駅伝予選会: { zh: "箱根驿传预选赛", "zh-Hant": "箱根驛傳預選賽", ko: "하코네 역전 예선전", en: "Hakone Ekiden Qualifier" },
  出雲駅伝: { zh: "出云驿传", "zh-Hant": "出雲驛傳", ko: "이즈모 역전", en: "Izumo Ekiden" },
  出雲全日本大学選抜駅伝競走: { zh: "出云全日本大学选拔驿传（出云驿传）", "zh-Hant": "出雲全日本大學選拔驛傳（出雲驛傳）", ko: "이즈모 전일본 대학 선발 역전", en: "Izumo Ekiden" },
  全日本大学駅伝: { zh: "全日本大学驿传", "zh-Hant": "全日本大學驛傳", ko: "전일본 대학 역전", en: "All-Japan University Ekiden" },
  全日本大学駅伝対校選手権大会: { zh: "全日本大学驿传对校锦标赛", "zh-Hant": "全日本大學驛傳對校錦標賽", ko: "전일본 대학 역전 대교 선수권 대회", en: "All-Japan University Ekiden" },
  全国高校駅伝: { zh: "全国高中驿传", "zh-Hant": "全國高中驛傳", ko: "전국 고교 역전", en: "National High School Ekiden" },
  全国高等学校駅伝競走大会: { zh: "全国高中驿传竞走大会", "zh-Hant": "全國高中驛傳競走大會", ko: "전국 고등학교 역전 경주 대회", en: "National High School Ekiden" },
  ニューイヤー駅伝: { zh: "新年实业团驿传（New Year Ekiden）", "zh-Hant": "新年實業團驛傳（New Year Ekiden）", ko: "뉴이어 역전 (전일본 실업단 역전)", en: "New Year Ekiden" },
  全日本実業団対抗駅伝競走大会: { zh: "全日本实业团对抗驿传（新年驿传）", "zh-Hant": "全日本實業團對抗驛傳（新年驛傳）", ko: "전일본 실업단 대항 역전 (뉴이어 역전)", en: "New Year Ekiden" },
  東日本実業団駅伝: { zh: "东日本实业团驿传", "zh-Hant": "東日本實業團驛傳", ko: "동일본 실업단 역전", en: "East Japan Corporate Ekiden" },
  全国都道府県対抗男子駅伝: { zh: "全日本都道府县对抗男子驿传", "zh-Hant": "全日本都道府縣對抗男子驛傳", ko: "전국 도도부현 대항 남자 역전", en: "National Prefectural Men's Ekiden" },
  日本体育大学長距離競技会: { zh: "日本体育大学长距离记录会", "zh-Hant": "日本體育大學長距離記錄會", ko: "일본체육대학 장거리 기록회", en: "Nittaidai Long-Distance Meet" },
  "ホクレン・ディスタンスチャレンジ": { zh: "Hokuren 长距离挑战赛", "zh-Hant": "Hokuren 長距離挑戰賽", ko: "호쿠렌 디스턴스 챌린지", en: "Hokuren Distance Challenge" },
  関東学生陸上競技対校選手権大会: { zh: "关东大学生田径锦标赛（关东校际赛）", "zh-Hant": "關東大學生田徑錦標賽（關東校際賽）", ko: "간토 학생 육상 대교 선수권 (간토 인카레)", en: "Kanto Intercollegiate Championships" },
  日本学生陸上競技対校選手権大会: { zh: "全日本大学生田径锦标赛（日本校际赛）", "zh-Hant": "全日本大學生田徑錦標賽（日本校際賽）", ko: "전일본 학생 육상 대교 선수권 (일본 인카레)", en: "Japan Intercollegiate Championships" },
  日本陸上競技選手権大会: { zh: "日本田径锦标赛", "zh-Hant": "日本田徑錦標賽", ko: "일본 육상 선수권 대회", en: "Japan Championships in Athletics" },
};

const ORGANIZATION_OVERRIDES: Record<string, LocalizedEntry> = {
  青山学院大学: { zh: "青山学院大学", "zh-Hant": "青山學院大學", ko: "아오야마 가쿠인 대학", en: "Aoyama Gakuin University" },
  駒澤大学: { zh: "驹泽大学", "zh-Hant": "駒澤大學", ko: "고마자와 대학", en: "Komazawa University" },
  國學院大學: { zh: "国学院大学", "zh-Hant": "國學院大學", ko: "고쿠가쿠인 대학", en: "Kokugakuin University" },
  国学院大学: { zh: "国学院大学", "zh-Hant": "國學院大學", ko: "고쿠가쿠인 대학", en: "Kokugakuin University" },
  創価大学: { zh: "创价大学", "zh-Hant": "創價大學", ko: "소카 대학", en: "Soka University" },
  中央大学: { zh: "中央大学", "zh-Hant": "中央大學", ko: "주오 대학", en: "Chuo University" },
  早稲田大学: { zh: "早稻田大学", "zh-Hant": "早稻田大學", ko: "와세다 대학", en: "Waseda University" },
  城西大学: { zh: "城西大学", "zh-Hant": "城西大學", ko: "조사이 대학", en: "Josai University" },
  東洋大学: { zh: "东洋大学", "zh-Hant": "東洋大學", ko: "도요 대학", en: "Toyo University" },
  帝京大学: { zh: "帝京大学", "zh-Hant": "帝京大學", ko: "데이쿄 대학", en: "Teikyo University" },
  法政大学: { zh: "法政大学", "zh-Hant": "法政大學", ko: "호세이 대학", en: "Hosei University" },
  順天堂大学: { zh: "顺天堂大学", "zh-Hant": "順天堂大學", ko: "준텐도 대학", en: "Juntendo University" },
  明治大学: { zh: "明治大学", "zh-Hant": "明治大學", ko: "메이지 대학", en: "Meiji University" },
  国士舘大学: { zh: "国士馆大学", "zh-Hant": "國士舘大學", ko: "고쿠시칸 대학", en: "Kokushikan University" },
  國士舘大學: { zh: "国士馆大学", "zh-Hant": "國士舘大學", ko: "고쿠시칸 대학", en: "Kokushikan University" },
  日本体育大学: { zh: "日本体育大学", "zh-Hant": "日本體育大學", ko: "일본체육대학", en: "Nippon Sport Science University" },
  日本大学: { zh: "日本大学", "zh-Hant": "日本大學", ko: "니혼 대학", en: "Nihon University" },
  東海大学: { zh: "东海大学", "zh-Hant": "東海大學", ko: "도카이 대학", en: "Tokai University" },
  山梨学院大学: { zh: "山梨学院大学", "zh-Hant": "山梨學院大學", ko: "야마나시 가쿠인 대학", en: "Yamanashi Gakuin University" },
  立教大学: { zh: "立教大学", "zh-Hant": "立教大學", ko: "릿쿄 대학", en: "Rikkyo University" },
  大東文化大学: { zh: "大东文化大学", "zh-Hant": "大東文化大學", ko: "다이토 분카 대학", en: "Daito Bunka University" },
  東京国際大学: { zh: "东京国际大学", "zh-Hant": "東京國際大學", ko: "도쿄 국제 대학", en: "Tokyo International University" },
  神奈川大学: { zh: "神奈川大学", "zh-Hant": "神奈川大學", ko: "가나가와 대학", en: "Kanagawa University" },
  専修大学: { zh: "专修大学", "zh-Hant": "專修大學", ko: "센슈 대학", en: "Senshu University" },
  中央学院大学: { zh: "中央学院大学", "zh-Hant": "中央學院大學", ko: "주오 가쿠인 대학", en: "Chuo Gakuin University" },
  駿河台大学: { zh: "骏河台大学", "zh-Hant": "駿河台大學", ko: "스루가다이 대학", en: "Surugadai University" },
  東京農業大学: { zh: "东京农业大学", "zh-Hant": "東京農業大學", ko: "도쿄 농업대학", en: "Tokyo University of Agriculture" },
  佐久長聖高等学校: { zh: "佐久长圣高中", "zh-Hant": "佐久長聖高中", ko: "사쿠초세이 고등학교", en: "Saku Chosei High School" },
  佐久長聖高校: { zh: "佐久长圣高中", "zh-Hant": "佐久長聖高中", ko: "사쿠초세이 고등학교", en: "Saku Chosei High School" },
  洛南高等学校: { zh: "洛南高中", "zh-Hant": "洛南高中", ko: "라쿠난 고등학교", en: "Rakunan High School" },
  洛南高校: { zh: "洛南高中", "zh-Hant": "洛南高中", ko: "라쿠난 고등학교", en: "Rakunan High School" },
  仙台育英学園高等学校: { zh: "仙台育英高中", "zh-Hant": "仙台育英高中", ko: "센다이 이쿠에이 고등학교", en: "Sendai Ikuei High School" },
  仙台育英高校: { zh: "仙台育英高中", "zh-Hant": "仙台育英高中", ko: "센다이 이쿠에이 고등학교", en: "Sendai Ikuei High School" },
  倉敷高等学校: { zh: "仓敷高中", "zh-Hant": "倉敷高中", ko: "구라시키 고등학교", en: "Kurashiki High School" },
  倉敷高校: { zh: "仓敷高中", "zh-Hant": "倉敷高中", ko: "구라시키 고등학교", en: "Kurashiki High School" },
  世羅高等学校: { zh: "世罗高中", "zh-Hant": "世羅高中", ko: "세라 고등학교", en: "Sera High School" },
  世羅高校: { zh: "世罗高中", "zh-Hant": "世羅高中", ko: "세라 고등학교", en: "Sera High School" },
  大牟田高等学校: { zh: "大牟田高中", "zh-Hant": "大牟田高中", ko: "오무타 고등학교", en: "Omuta High School" },
  大牟田高校: { zh: "大牟田高中", "zh-Hant": "大牟田高中", ko: "오무타 고등학교", en: "Omuta High School" },
  旭化成: { zh: "旭化成", "zh-Hant": "旭化成", ko: "아사히카세이", en: "Asahi Kasei" },
  トヨタ自動車: { zh: "丰田汽车", "zh-Hant": "豐田汽車", ko: "도요타 자동차", en: "Toyota Motor" },
  トヨタ自動車九州: { zh: "丰田汽车九州", "zh-Hant": "豐田汽車九州", ko: "도요타 자동차 규슈", en: "Toyota Motor Kyushu" },
  トヨタ紡織: { zh: "丰田纺织", "zh-Hant": "豐田紡織", ko: "도요타 방직", en: "Toyota Boshoku" },
  富士通: { zh: "富士通", "zh-Hant": "富士通", ko: "후지쓰", en: "Fujitsu" },
  Honda: { zh: "本田 (Honda)", "zh-Hant": "本田 (Honda)", ko: "혼다 (Honda)", en: "Honda" },
  GMOインターネットグループ: { zh: "GMO互联网集团", "zh-Hant": "GMO網路集團", ko: "GMO 인터넷 그룹", en: "GMO Internet Group" },
  ヤクルト: { zh: "养乐多 (Yakult)", "zh-Hant": "養樂多 (Yakult)", ko: "야쿠르트", en: "Yakult" },
  三菱重工: { zh: "三菱重工", "zh-Hant": "三菱重工", ko: "미쓰비시 중공업", en: "Mitsubishi Heavy Industries" },
  SUBARU: { zh: "斯巴鲁 (SUBARU)", "zh-Hant": "速霸陸 (SUBARU)", ko: "스바루 (SUBARU)", en: "SUBARU" },
  ロジスティード: { zh: "Logisteed", "zh-Hant": "Logisteed", ko: "로지스티드", en: "Logisteed" },
  SGホールディングス: { zh: "SG控股", "zh-Hant": "SG控股", ko: "SG 홀딩스", en: "SG Holdings" },
  黒崎播磨: { zh: "黑崎播磨", "zh-Hant": "黑崎播磨", ko: "구로사키 하리마", en: "Kurosaki Harima" },
  西鉄: { zh: "西铁", "zh-Hant": "西鐵", ko: "니시테쓰", en: "Nishitetsu" },
  マツダ: { zh: "马自达 (Mazda)", "zh-Hant": "馬自達 (Mazda)", ko: "마쓰다", en: "Mazda" },
  コニカミノルタ: { zh: "柯尼卡美能达", "zh-Hant": "柯尼卡美能達", ko: "코니카 미놀타", en: "Konica Minolta" },
  サンベルクス: { zh: "Sunbelx", "zh-Hant": "Sunbelx", ko: "선벨크스", en: "Sunbelx" },
  コモディイイダ: { zh: "Comodi-Iida", "zh-Hant": "Comodi-Iida", ko: "코모디 이이다", en: "Comodi-Iida" },
  プレス工業: { zh: "Press工业", "zh-Hant": "Press工業", ko: "프레스 공업", en: "Press Kogyo" },
  トーエネック: { zh: "TOENEC", "zh-Hant": "TOENEC", ko: "토에넥", en: "TOENEC" },
  クラフティア: { zh: "Craftia", "zh-Hant": "Craftia", ko: "크래프티아", en: "Craftia" },
  ひらまつ病院: { zh: "平松医院", "zh-Hant": "平松醫院", ko: "히라마쓰 병원", en: "Hiramatsu Hospital" },
  大阪ガス: { zh: "大阪燃气", "zh-Hant": "大阪燃氣", ko: "오사카 가스", en: "Osaka Gas" },
  MABPマーヴェリック: { zh: "MABP Maverick", "zh-Hant": "MABP Maverick", ko: "MABP 매버릭", en: "MABP Maverick" },
  NTTExCパートナーグループ: { zh: "NTT ExC Partner集团", "zh-Hant": "NTT ExC Partner集團", ko: "NTT ExC 파트너 그룹", en: "NTT ExC Partner Group" },
  JR東日本: { zh: "JR东日本", "zh-Hant": "JR東日本", ko: "JR 동일본", en: "JR East" },
  NTN: { zh: "NTN", "zh-Hant": "NTN", ko: "NTN", en: "NTN" },
  YKK: { zh: "YKK", "zh-Hant": "YKK", ko: "YKK", en: "YKK" },
  中国電力: { zh: "中国电力", "zh-Hant": "中國電力", ko: "주고쿠 전력", en: "Chugoku Electric Power" },
  中電工: { zh: "中电工", "zh-Hant": "中電工", ko: "주덴코", en: "Chudenko" },
  住友電工: { zh: "住友电工", "zh-Hant": "住友電工", ko: "스미토모 전공", en: "Sumitomo Electric" },
  大塚製薬: { zh: "大冢制药", "zh-Hant": "大塚製藥", ko: "오쓰카 제약", en: "Otsuka Pharmaceutical" },
  大阪府警: { zh: "大阪府警", "zh-Hant": "大阪府警", ko: "오사카부경", en: "Osaka Prefectural Police" },
  安川電機: { zh: "安川电机", "zh-Hant": "安川電機", ko: "야스카와 전기", en: "Yaskawa Electric" },
  愛三工業: { zh: "爱三工业", "zh-Hant": "愛三工業", ko: "아이산 공업", en: "Aisan Industry" },
  愛知製鋼: { zh: "爱知制钢", "zh-Hant": "愛知製鋼", ko: "아이치 제강", en: "Aichi Steel" },
  戸上電機製作所: { zh: "户上电机制作所", "zh-Hant": "戶上電機製作所", ko: "도가미 전기제작소", en: "Togami Electric Manufacturing" },
  小森コーポレーション: { zh: "小森公司", "zh-Hant": "小森公司", ko: "고모리 코퍼레이션", en: "Komori Corporation" },
  NDソフト: { zh: "ND软件", "zh-Hant": "ND軟體", ko: "ND 소프트", en: "ND Software" },
  セキノ興産: { zh: "Sekino兴产", "zh-Hant": "Sekino興產", ko: "세키노 흥산", en: "Sekino Kosan" },
  JFEスチール: { zh: "JFE钢铁", "zh-Hant": "JFE鋼鐵", ko: "JFE 스틸", en: "JFE Steel" },
  埼玉医科大学グループ: { zh: "埼玉医科大学集团", "zh-Hant": "埼玉醫科大學集團", ko: "사이타마 의과대학 그룹", en: "Saitama Medical University Group" },
  日清食品グループ: { zh: "日清食品集团", "zh-Hant": "日清食品集團", ko: "닛신식품 그룹", en: "Nissin Foods Group" },
  スズキ: { zh: "铃木 (Suzuki)", "zh-Hant": "鈴木 (Suzuki)", ko: "스즈키", en: "Suzuki Athlete Club" },
  京セラ鹿児島: { zh: "京瓷鹿儿岛", "zh-Hant": "京瓷鹿兒島", ko: "교세라 가고시마", en: "Kyocera Kagoshima" },
  京セラ川内: { zh: "京瓷川内", "zh-Hant": "京瓷川內", ko: "교세라 센다이", en: "Kyocera Sendai" },
  ホシザキ: { zh: "星崎 (Hoshizaki)", "zh-Hant": "星崎 (Hoshizaki)", ko: "호시자키", en: "Hoshizaki" },
  DeNAアスレティックスエリート: { zh: "DeNA田径精英队", "zh-Hant": "DeNA田徑菁英隊", ko: "DeNA 애슬레틱스 엘리트", en: "DeNA Athletics Elite" },
  トップギア: { zh: "TopGear", "zh-Hant": "TopGear", ko: "톱기어", en: "TopGear" },
  ラフィネグループ: { zh: "Raffine集团", "zh-Hant": "Raffine集團", ko: "라피네 그룹", en: "Raffine Group" },
  サウルスジャパン: { zh: "SAURUS JAPAN", "zh-Hant": "SAURUS JAPAN", ko: "사우루스 재팬", en: "SAURUS JAPAN" },
  コマネチGTR: { zh: "Comaneci GTR", "zh-Hant": "Comaneci GTR", ko: "코마네치 GTR", en: "Comaneci GTR" },
  東ソー: { zh: "东曹 (Tosoh)", "zh-Hant": "東曹 (Tosoh)", ko: "도소", en: "Tosoh Corporation" },
  絆ランニング倶楽部: { zh: "绊跑步俱乐部", "zh-Hant": "絆跑步俱樂部", ko: "기즈나 러닝 클럽", en: "Kizuna Running Club" },
  メイクス陸上部: { zh: "Makes田径部", "zh-Hant": "Makes田徑部", ko: "메이크스 육상부", en: "Makes Track & Field Club" },
  アスリートエージェント: { zh: "Athlete Agent", "zh-Hant": "Athlete Agent", ko: "애슬리트 에이전트", en: "Athlete Agent" },
  フルヤ金属: { zh: "古谷金属", "zh-Hant": "古谷金屬", ko: "후루야 금속", en: "Furuya Metal" },
  ダイハツ九州: { zh: "大发九州", "zh-Hant": "大發九州", ko: "다이하쓰 규슈", en: "Daihatsu Motor Kyushu" },
  トクヤマ: { zh: "德山 (Tokuyama)", "zh-Hant": "德山 (Tokuyama)", ko: "도쿠야마", en: "Tokuyama Corporation" },
  レディ薬局: { zh: "Lady药局", "zh-Hant": "Lady藥局", ko: "레이디 약국", en: "Lady Drug Store" },
  "NARA-Xアスリーツ": { zh: "NARA-X Athletes", "zh-Hant": "NARA-X Athletes", ko: "NARA-X 애슬리츠", en: "NARA-X Athletes" },
  パナソニック: { zh: "松下 (Panasonic)", "zh-Hant": "松下 (Panasonic)", ko: "파나소닉", en: "Panasonic" },
  "御殿場・滝ケ原自衛隊": { zh: "御殿场·泷原自卫队", "zh-Hant": "御殿場・瀧原自衛隊", ko: "고텐바·다키가하라 자위대", en: "Gotemba-Takigahara JSDF" },
  多摩川クラブ: { zh: "多摩川俱乐部", "zh-Hant": "多摩川俱樂部", ko: "다마가와 클럽", en: "Tamagawa Club" },
};

const ZH_TERM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/駅伝/g, "驿传"],
  [/陸上競技部/g, "田径部"],
  [/陸上部/g, "田径部"],
  [/実業団/g, "实业团"],
  [/高等学校/g, "高中"],
  [/高校/g, "高中"],
  [/中学校/g, "初中"],
  [/記録会/g, "记录会"],
  [/競技会/g, "竞技会"],
  [/予選会/g, "预选赛"],
  [/選手権大会/g, "锦标赛"],
  [/選手権/g, "锦标赛"],
  [/区間/g, "区间"],
  [/ホールディングス/g, "控股"],
  [/グループ/g, "集团"],
  [/アスリートクラブ/g, "田径俱乐部"],
  [/ランニングクラブ/g, "跑步俱乐部"],
  [/クラブ/g, "俱乐部"],
  [/コーポレーション/g, "公司"],
];

const ZH_HANT_TERM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/駅伝/g, "驛傳"],
  [/陸上競技部/g, "田徑部"],
  [/陸上部/g, "田徑部"],
  [/実業団/g, "實業團"],
  [/高等学校/g, "高中"],
  [/高校/g, "高中"],
  [/中学校/g, "國中"],
  [/記録会/g, "記錄會"],
  [/競技会/g, "競技會"],
  [/予選会/g, "預選賽"],
  [/選手権大会/g, "錦標賽"],
  [/選手権/g, "錦標賽"],
  [/区間/g, "區間"],
  [/ホールディングス/g, "控股"],
  [/グループ/g, "集團"],
  [/アスリートクラブ/g, "田徑俱樂部"],
  [/ランニングクラブ/g, "跑步俱樂部"],
  [/クラブ/g, "俱樂部"],
  [/コーポレーション/g, "公司"],
];

function applyReplacements(text: string, rules: Array<[RegExp, string]>): string {
  return rules.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

// --- Deterministic Japanese Kana / Romaji -> Korean Hangul (NIKL Japanese loanword orthography) ---

const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo",
  しゃ: "sha", しゅ: "shu", しょ: "sho",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho",
  にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo",
  みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo",
  ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja", じゅ: "ju", じょ: "jo",
  びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
  ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  てぃ: "ti", でぃ: "di", ゔぁ: "va", ゔぃ: "vi", ゔぇ: "ve", ゔぉ: "vo",
};

const KANA_MONOGRAPHS: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ペ: "pe", ぺ: "pe", ぽ: "po",
  ゔ: "vu",
};

function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiragana(input.normalize("NFKC")).replace(/　/g, " ").replace(/・/g, " ");
  let out = "";
  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    if (ch === "っ") {
      const nextPair = hira.slice(i + 1, i + 3);
      const nextRomaji = KANA_DIGRAPHS[nextPair] ?? KANA_MONOGRAPHS[hira[i + 1] ?? ""] ?? "";
      if (nextRomaji) {
        out += nextRomaji[0] === "c" ? "t" : nextRomaji[0];
      }
      continue;
    }
    if (ch === "ー") {
      continue;
    }
    const pair = hira.slice(i, i + 2);
    if (KANA_DIGRAPHS[pair]) {
      out += KANA_DIGRAPHS[pair];
      i++;
      continue;
    }
    if (KANA_MONOGRAPHS[ch]) {
      out += KANA_MONOGRAPHS[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

function composeHangul(cho: string, jung: string, jong = ""): string {
  const ci = CHO.indexOf(cho);
  const ji = JUNG.indexOf(jung);
  const ki = JONG.indexOf(jong);
  if (ci < 0 || ji < 0 || ki < 0) return "";
  return String.fromCharCode(0xac00 + (ci * 21 + ji) * 28 + ki);
}

function appendCoda(syllable: string, coda: string): string {
  const code = syllable.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return syllable;
  const existingJong = code % 28;
  if (existingJong !== 0) return syllable;
  const ki = JONG.indexOf(coda);
  if (ki <= 0) return syllable;
  return String.fromCharCode(0xac00 + code + ki);
}

const VOWEL_MAP: Record<string, string> = {
  a: "ㅏ", i: "ㅣ", u: "ㅜ", e: "ㅔ", o: "ㅗ",
  ya: "ㅑ", yu: "ㅠ", yo: "ㅛ",
};

function romajiWordToHangul(rawWord: string): string {
  const word = rawWord
    .toLowerCase()
    .replace(/[^a-z']/g, "")
    .replace(/'/g, "")
    .replace(/ou/g, "o")
    .replace(/oo/g, "o");
  if (!word) return rawWord;

  const syllables: string[] = [];
  let i = 0;

  while (i < word.length) {
    const isInitial = syllables.length === 0;

    // Geminate consonant (sokuon): kk, tt, pp, ss, tc
    if (
      i + 1 < word.length &&
      ((word[i] === word[i + 1] && !"aeioun".includes(word[i])) ||
        (word[i] === "t" && word.slice(i + 1, i + 3) === "ch"))
    ) {
      if (syllables.length > 0) {
        syllables[syllables.length - 1] = appendCoda(syllables[syllables.length - 1], "ㅅ");
      }
      i++;
      continue;
    }

    // Syllabic nasal 'n' (not followed by vowel or y)
    if (word[i] === "n" && (i + 1 >= word.length || !"aeiouy".includes(word[i + 1]))) {
      const nextCh = word[i + 1] ?? "";
      const coda = "bmp".includes(nextCh) ? "ㅁ" : "ㄴ";
      if (syllables.length > 0) {
        syllables[syllables.length - 1] = appendCoda(syllables[syllables.length - 1], coda);
      } else {
        syllables.push("응");
      }
      i++;
      continue;
    }

    // Match onset
    let onset = "";
    const three = word.slice(i, i + 3);
    const two = word.slice(i, i + 2);
    if (three === "tsu") {
      syllables.push(composeHangul(isInitial ? "쓰" === "쓰" ? "ㅆ" : "ㅊ" : "ㅊ", "ㅡ"));
      i += 3;
      continue;
    }
    if (two === "sh" || two === "ch" || two === "ts") {
      onset = two;
      i += 2;
    } else if (!"aeiou".includes(word[i])) {
      onset = word[i];
      i++;
    }

    // Match vowel (including y-glide)
    let vowel = "";
    const vTwo = word.slice(i, i + 2);
    if (vTwo === "ya" || vTwo === "yu" || vTwo === "yo") {
      vowel = vTwo;
      i += 2;
    } else if (i < word.length && "aeiou".includes(word[i])) {
      vowel = word[i];
      i++;
    } else if (onset === "y" && i < word.length && "auo".includes(word[i])) {
      vowel = `y${word[i]}`;
      onset = "";
      i++;
    }

    if (!vowel) {
      // Trailing consonant fallback
      if (onset === "m") {
        if (syllables.length > 0) syllables[syllables.length - 1] = appendCoda(syllables[syllables.length - 1], "ㅁ");
      } else if (onset === "n") {
        if (syllables.length > 0) syllables[syllables.length - 1] = appendCoda(syllables[syllables.length - 1], "ㄴ");
      }
      continue;
    }

    // Map onset + vowel to Hangul cho + jung (NIKL Japanese loanword rules)
    let cho = "ㅇ";
    let jung = VOWEL_MAP[vowel] ?? "ㅏ";

    if (onset === "") {
      cho = "ㅇ";
    } else if (onset === "k" || onset === "c") {
      cho = isInitial ? "ㄱ" : "ㅋ";
    } else if (onset === "g") {
      cho = "ㄱ";
    } else if (onset === "s") {
      cho = "ㅅ";
      if (vowel === "u") jung = "ㅡ";
    } else if (onset === "sh") {
      cho = "ㅅ";
      if (vowel === "a") jung = "ㅑ";
      else if (vowel === "u") jung = "ㅠ";
      else if (vowel === "o") jung = "ㅛ";
      else if (vowel === "i") jung = "ㅣ";
      else if (vowel === "e") jung = "ㅖ";
    } else if (onset === "z") {
      cho = "ㅈ";
      if (vowel === "u") jung = "ㅡ";
    } else if (onset === "j") {
      cho = "ㅈ";
      if (vowel === "a") jung = "ㅏ";
      else if (vowel === "u") jung = "ㅜ";
      else if (vowel === "o") jung = "ㅗ";
      else if (vowel === "i") jung = "ㅣ";
      else if (vowel === "e") jung = "ㅔ";
    } else if (onset === "t") {
      cho = isInitial ? "ㄷ" : "ㅌ";
      if (vowel === "u") jung = "ㅡ";
    } else if (onset === "ch") {
      cho = isInitial ? "ㅈ" : "ㅊ";
      if (vowel === "a") jung = "ㅏ";
      else if (vowel === "u") jung = "ㅜ";
      else if (vowel === "o") jung = "ㅗ";
      else if (vowel === "i") jung = "ㅣ";
    } else if (onset === "ts") {
      cho = isInitial ? "ㅆ" : "ㅊ";
      if (vowel === "u") jung = "ㅡ";
    } else if (onset === "d") {
      cho = "ㄷ";
    } else if (onset === "n") {
      cho = "ㄴ";
    } else if (onset === "h") {
      cho = "ㅎ";
    } else if (onset === "f") {
      cho = "ㅎ";
      if (vowel === "u") jung = "ㅜ";
    } else if (onset === "b" || onset === "v") {
      cho = "ㅂ";
    } else if (onset === "p") {
      cho = isInitial ? "ㅂ" : "ㅍ";
    } else if (onset === "m") {
      cho = "ㅁ";
    } else if (onset === "r" || onset === "l") {
      cho = "ㄹ";
    } else if (onset === "w") {
      cho = "ㅇ";
      if (vowel === "a") jung = "ㅘ";
      else if (vowel === "o") jung = "ㅗ";
      else if (vowel === "e") jung = "ㅞ";
      else if (vowel === "i") jung = "ㅟ";
    } else if (onset === "y") {
      cho = "ㅇ";
      if (vowel === "a") jung = "ㅑ";
      else if (vowel === "u") jung = "ㅠ";
      else if (vowel === "o") jung = "ㅛ";
    }

    const composed = composeHangul(cho, jung);
    if (composed) syllables.push(composed);
  }

  return syllables.join("") || rawWord;
}

export function japaneseToKorean({
  kana,
  roman,
  fallback,
}: {
  kana?: string | null;
  roman?: string | null;
  fallback: string;
}): string {
  const source = kana?.trim() ? kanaToRomaji(kana.trim()) : roman?.trim() ?? "";
  if (!source) {
    return fallback;
  }
  return source
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((token) => romajiWordToHangul(token))
    .join(" ");
}

// --- Public Entity Localization API ---

export function localizePersonName(
  person: {
    displayNameJa: string;
    displayNameKana?: string | null;
    displayNameRoman?: string | null;
    displayNameZh?: string | null;
    displayNameEn?: string | null;
  },
  locale: Locale,
): string {
  if (locale === "ja") {
    return person.displayNameJa;
  }
  if (locale === "en") {
    return person.displayNameEn?.trim() || person.displayNameRoman?.trim() || person.displayNameJa;
  }
  if (locale === "zh") {
    if (person.displayNameZh?.trim()) return person.displayNameZh.trim();
    if (isPureKatakanaOrLatin(person.displayNameJa)) {
      return person.displayNameEn?.trim() || person.displayNameRoman?.trim() || person.displayNameJa;
    }
    return convertJpToZh(person.displayNameJa);
  }
  if (locale === "zh-Hant") {
    if (person.displayNameZh?.trim()) return cnToTw(person.displayNameZh.trim());
    if (isPureKatakanaOrLatin(person.displayNameJa)) {
      return person.displayNameEn?.trim() || person.displayNameRoman?.trim() || person.displayNameJa;
    }
    return convertJpToZhHant(person.displayNameJa);
  }
  // ko
  return japaneseToKorean({
    kana: person.displayNameKana,
    roman: person.displayNameRoman,
    fallback: person.displayNameEn?.trim() || person.displayNameJa,
  });
}

export function localizeOrganizationName(
  org: {
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh?: string | null;
    nameEn?: string | null;
  },
  locale: Locale,
): string {
  if (locale === "ja") {
    return org.nameJa;
  }

  if (isJapanPrefecture(org.nameJa)) return localizeJapanPrefecture(org.nameJa, locale);

  const override = ORGANIZATION_OVERRIDES[org.nameJa]?.[locale];
  if (override) {
    return override;
  }

  if (locale === "en") {
    return org.nameEn?.trim() || org.nameRoman?.trim() || org.nameJa;
  }
  if (locale === "zh") {
    if (org.nameZh?.trim()) return org.nameZh.trim();
    return convertJpToZh(applyReplacements(org.nameJa, ZH_TERM_REPLACEMENTS));
  }
  if (locale === "zh-Hant") {
    if (org.nameZh?.trim()) return cnToTw(org.nameZh.trim());
    return convertJpToZhHant(applyReplacements(org.nameJa, ZH_HANT_TERM_REPLACEMENTS));
  }

  // ko fallback: handle common suffixes + kana/roman transliteration
  const baseName = org.nameJa
    .replace(/高等学校$/, "")
    .replace(/高校$/, "")
    .replace(/大学$/, "")
    .replace(/中学校$/, "")
    .replace(/中学$/, "")
    .replace(/高$/, "");
  const suffix =
    /(?:高等学校|高校|高)$/.test(org.nameJa)
      ? " 고등학교"
      : org.nameJa.endsWith("大学")
        ? " 대학"
        : org.nameJa.endsWith("中学校") || org.nameJa.endsWith("中学")
          ? " 중학교"
          : "";

  if (org.nameKana?.trim() || org.nameRoman?.trim()) {
    const cleanKana = org.nameKana
      ? katakanaToHiragana(org.nameKana.normalize("NFKC")).trim().replace(/(?:こうとうがっこう|こうこう|だいがく|ちゅうがっこう)$/, "")
      : undefined;
    const cleanRoman = org.nameRoman
      ?.replace(/\s+(junior high school|high school|university|daigaku|koko)$/i, "")
      .trim();
    const transliterated = japaneseToKorean({
      kana: cleanKana,
      roman: cleanRoman,
      fallback: baseName,
    });
    return `${transliterated}${suffix}`.trim();
  }

  return org.nameEn?.trim() || org.nameJa;
}

export function localizeCompetitionName(
  competition: {
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh?: string | null;
    nameEn?: string | null;
  },
  locale: Locale,
): string {
  if (locale === "ja") {
    return competition.nameJa;
  }

  const override = COMPETITION_OVERRIDES[competition.nameJa]?.[locale];
  if (override) {
    return override;
  }

  if (locale === "en") {
    return competition.nameEn?.trim() || competition.nameRoman?.trim() || competition.nameJa;
  }
  if (locale === "zh") {
    if (competition.nameZh?.trim()) return competition.nameZh.trim();
    return convertJpToZh(applyReplacements(competition.nameJa, ZH_TERM_REPLACEMENTS));
  }
  if (locale === "zh-Hant") {
    if (competition.nameZh?.trim()) return cnToTw(competition.nameZh.trim());
    return convertJpToZhHant(applyReplacements(competition.nameJa, ZH_HANT_TERM_REPLACEMENTS));
  }

  // ko
  return japaneseToKorean({
    kana: competition.nameKana,
    roman: competition.nameRoman,
    fallback: competition.nameEn?.trim() || competition.nameJa,
  });
}

function formatEnglishOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

const EDITION_VENUE_OVERRIDES: Record<string, LocalizedEntry> = {
  士別: { zh: "士别", "zh-Hant": "士別", ko: "시베쓰", en: "Shibetsu" },
  深川: { zh: "深川", "zh-Hant": "深川", ko: "후카가와", en: "Fukagawa" },
  北見: { zh: "北见", "zh-Hant": "北見", ko: "기타미", en: "Kitami" },
  網走: { zh: "网走", "zh-Hant": "網走", ko: "아바시리", en: "Abashiri" },
  千歳: { zh: "千岁", "zh-Hant": "千歲", ko: "치토세", en: "Chitose" },
  紋別: { zh: "纹别", "zh-Hant": "紋別", ko: "몬베쓰", en: "Monbetsu" },
};

function extractLocalizedEditionVenue(
  edition: { officialName: string; shortName?: string | null },
  locale: Exclude<Locale, "ja">,
): string | null {
  const haystack = `${edition.shortName ?? ""} ${edition.officialName}`;
  for (const [venueJa, labels] of Object.entries(EDITION_VENUE_OVERRIDES)) {
    if (haystack.includes(venueJa)) {
      return labels[locale] ?? venueJa;
    }
  }
  return null;
}

export function localizeCompetitionEditionName(
  edition: {
    officialName: string;
    shortName?: string | null;
    editionNumber?: number | null;
    year: number;
    competition: {
      nameJa: string;
      nameKana?: string | null;
      nameRoman?: string | null;
      nameZh?: string | null;
      nameEn?: string | null;
    };
  },
  locale: Locale,
): string {
  const compName = localizeCompetitionName(edition.competition, locale);

  if (edition.editionNumber !== null && edition.editionNumber !== undefined) {
    switch (locale) {
      case "ja":
        return `第${edition.editionNumber}回 ${compName}`;
      case "zh":
        return `第${edition.editionNumber}届 ${compName}`;
      case "zh-Hant":
        return `第${edition.editionNumber}屆 ${compName}`;
      case "ko":
        return `제${edition.editionNumber}회 ${compName}`;
      case "en":
        return `${formatEnglishOrdinal(edition.editionNumber)} ${compName}`;
    }
  }

  if (locale === "ja") {
    return edition.shortName ?? edition.officialName;
  }

  const venue = extractLocalizedEditionVenue(edition, locale);
  if (venue) {
    return locale === "en" ? `${compName} ${edition.year} (${venue})` : `${compName} ${edition.year} · ${venue}`;
  }

  return `${compName} ${edition.year}`;
}

const TRACK_LABELS = {
  en: {
    men: "Men's", women: "Women's", half: "Half Marathon", marathon: "Marathon",
    division: "Division {n}", final: "Final", semifinal: "Semifinal", preliminary: "Heats",
    timed: "Timed Final", overall: "Overall", heat: "Heat {n}",
    junior: "West Japan Junior", senior: "Senior", youth: "Youth {n}",
    entries: "Team Entries ({n})", nationalTop50: "Japan All-Time Top 50",
  },
  zh: {
    men: "男子", women: "女子", half: "半程马拉松", marathon: "马拉松",
    division: "第{n}组别", final: "决赛", semifinal: "半决赛", preliminary: "预赛",
    timed: "计时决赛", overall: "总成绩", heat: "第{n}组",
    junior: "西日本青年组", senior: "成年组", youth: "少年{n}组",
    entries: "队伍报名（{n}人）", nationalTop50: "日本历史前50",
  },
  "zh-Hant": {
    men: "男子", women: "女子", half: "半程馬拉松", marathon: "馬拉松",
    division: "第{n}組別", final: "決賽", semifinal: "準決賽", preliminary: "預賽",
    timed: "計時決賽", overall: "總成績", heat: "第{n}組",
    junior: "西日本青年組", senior: "成年組", youth: "少年{n}組",
    entries: "隊伍報名（{n}人）", nationalTop50: "日本歷史前50",
  },
  ko: {
    men: "남자", women: "여자", half: "하프 마라톤", marathon: "마라톤",
    division: "{n}부", final: "결승", semifinal: "준결승", preliminary: "예선",
    timed: "타임 결승", overall: "종합", heat: "{n}조",
    junior: "서일본 주니어", senior: "성인", youth: "소년 {n}부",
    entries: "팀 엔트리 ({n}명)", nationalTop50: "일본 역대 상위 50위",
  },
} as const;

const TRACK_STAGES = {
  決勝: "final",
  準決勝: "semifinal",
  予選: "preliminary",
  タイムレース: "timed",
  タイムレース決勝: "timed",
  総合: "overall",
  日本歴代トップ50補完: "nationalTop50",
} as const;

export function localizeRaceName(raceName: string, locale: Locale): string {
  if (locale === "ja") return raceName;

  const normalized = raceName.normalize("NFKC").trim();
  const leg = /^(?:第\s*)?(\d+)\s*区$/u.exec(normalized)?.[1];
  if (leg) {
    return { en: `Leg ${leg}`, zh: `第${leg}区`, "zh-Hant": `第${leg}區`, ko: `${leg}구` }[locale];
  }

  const copy = TRACK_LABELS[locale];
  const entryCount = /^チームエントリー\s*\((\d+)名\)$/u.exec(normalized)?.[1];
  if (entryCount) return copy.entries.replace("{n}", entryCount);

  const match = /^(NCG|Non-GP|GP|U\d+|西日本ジュニア|成年|少年)?\s*(男子|女子)(?:\s*([12])部)?\s*(?:([AB])\s+)?(\d+(?:\.\d+)?\s*(?:km|m)(?:SC)?|ハーフマラソン|マラソン)\s*(?:([A-Z])(?=決勝))?(タイムレース決勝|タイムレース|準決勝|決勝|予選|総合|日本歴代トップ50補完)?\s*(?:([A-Z]|\d+)\s*組)?$/iu.exec(normalized);
  if (!match) {
    if (locale === "zh") return convertJpToZh(applyReplacements(raceName, ZH_TERM_REPLACEMENTS));
    if (locale === "zh-Hant") return convertJpToZhHant(applyReplacements(raceName, ZH_HANT_TERM_REPLACEMENTS));
    return raceName;
  }

  const [, category, gender, division, youthGroup, distance, finalGroup, stage, heat] = match;
  const categoryLabel = category === "西日本ジュニア" ? copy.junior
    : category === "成年" ? copy.senior
    : category === "少年" ? copy.youth.replace("{n}", youthGroup ?? "")
    : category;
  const distanceLabel = distance === "ハーフマラソン" ? copy.half : distance === "マラソン" ? copy.marathon : distance.replace(/\s/g, "");
  const stageLabel = stage && !(locale === "en" && stage === "予選" && heat)
    ? copy[TRACK_STAGES[stage as keyof typeof TRACK_STAGES]]
    : undefined;
  const finalLabel = finalGroup && stageLabel ? (locale === "en" ? `${stageLabel} ${finalGroup}` : `${finalGroup} ${stageLabel}`) : stageLabel;
  return [
    categoryLabel,
    gender === "男子" ? copy.men : copy.women,
    division && copy.division.replace("{n}", division),
    distanceLabel,
    finalLabel,
    heat && copy.heat.replace("{n}", heat),
  ].filter(Boolean).join(" ");
}
