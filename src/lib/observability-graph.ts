import * as OpenCC from "opencc-js";
import type { Locale } from "@/lib/i18n";

// 公开图例是 Agent 当前已部署流程的多语快照；修改 Agent 编排或规则后须再次确认是否同步。
export type GraphLanguage = Locale;
const cnToTw = OpenCC.Converter({ from: "cn", to: "tw" });
type Text = readonly [string, string, string, string];
type Kind = "graph" | "child" | "internal" | "llm" | "web" | "result";
type Node = { id: string; label: Text; kind: Kind; checks?: readonly Text[]; trigger?: Text; outcomes?: readonly Text[] };

const nodes: Node[] = [
  { id: "load_batch_context", label: ["加载批次上下文", "Load batch context", "バッチの文脈を読み込む", "배치 컨텍스트 불러오기"], kind: "graph" },
  { id: "organization_rules", label: ["组织规则投影", "Organization rules", "組織ルールの適用", "조직 규칙 적용"], kind: "graph", checks: [
    ["club、company 与学联选拔（student_union_select）不建正式组织，仅保留参赛名称快照；unknown 先按规范名与别名精确检索已有正式组织，唯一命中时直接复用，否则仍降级为参赛名称快照且不自动新建。", "club, company and student_union_select never create formal organizations and remain race-result name snapshots; unknown first checks stored formal organizations by normalized name or alias, reusing a unique exact match and otherwise falling back to a snapshot without creating a new organization.", "club・company・学連選抜（student_union_select）は正式組織を作成せず競技結果の名称スナップショットとして保持する。unknown はまず既存の正式組織を正規化名・別名で完全照合し、一意に一致した場合のみ再利用し、それ以外は新規作成せずスナップショットに留める。", "club, company, 학련 선발(student_union_select)은 정식 조직을 생성하지 않고 참가 이름 스냅샷으로 저장합니다. unknown은 정식 이름과 별칭으로 기존 조직을 검색해 한 곳만 일치할 때 연결하고, 그 외에는 참가 이름 스냅샷을 저장합니다."],
    ["学校命名按规范归一化：中学校保留自治体前缀（如「〇〇市立〇〇中学校」），高校去除都道府県前缀；严格区分市立与県立。", "School names normalize to convention: junior high schools retain municipality prefixes while high schools strip prefecture prefixes; municipal and prefectural schools stay strictly distinct.", "学校名は規約に従い正規化し、中学校は自治体接頭辞を保持、高校は都道府県接頭辞を除去する。市立と県立は厳格に区別する。", "학교명은 규칙에 따라 정규화합니다. 중학교는 지자체 접두어를 유지하고 고등학교는 도도부현 접두어를 제거하며, 시립과 현립은 엄격히 구분합니다."],
    ["大学按地方学连独立注册的参赛队建档：跨地区学连的分校区或独立学部队（如「東海大学九州」「日本大学工学部」「近畿大学工学部」「放送大学関西」等）保持独立，不按大学法人并入主校区，也不向分校写入总校泛化别名。", "Universities are modeled at the regional student-federation team level: cross-federation branch campuses and independent faculty teams (e.g., Tokai University Kyushu, Nihon University College of Engineering, Kindai University Faculty of Engineering, Open University of Japan Kansai) stay distinct from the main campus and never receive generic main-campus aliases.", "大学は地方学連に独立登録された出場チーム単位で管理し、別学連の分校・独立学部チーム（東海大学九州・日本大学工学部・近畿大学工学部・放送大学関西など）は主キャンパスへ統合せず独立組織として保持し、分校側へ大学全体の一般名別名も付与しない。", "대학은 지방 학련에 독립 등록된 출전 팀 단위로 관리합니다. 다른 학련의 분교나 독립 학부 팀(도카이대학 규슈, 니혼대학 공학부, 긴키대학 공학부, 방송대학 간사이 등)은 본교에 통합하지 않고 독립 조직으로 유지하며, 분교에 본교 전체의 일반 별칭을 부여하지 않습니다."],
    ["先复用来源映射与同批映射。", "Reuse source and same-batch mappings first.", "まず出典と同一バッチの対応付けを再利用する。", "출처 매핑과 같은 배치의 매핑을 우선 재사용합니다."],
    ["名称规范化、类型兼容且只有一个候选时直接匹配。", "Match a sole candidate with normalized name and compatible type.", "正規化した名称と種別が一致する候補が一つなら対応付ける。", "정규화된 이름과 호환되는 유형에서 후보가 하나면 바로 연결합니다."],
    ["无确定归属时保留独立来源组织。", "Keep a separate source organization when identity is uncertain.", "同一性が不明なら出典側の組織を独立して保持する。", "소속을 확정할 수 없으면 출처의 조직 표기를 별도로 보존합니다."],
    ["别名也参与候选召回；多个存量候选只提示独立维护，不在主图自动合并。", "Aliases also recall candidates; multiple stored candidates are flagged for separate maintenance, not merged here.", "別名も候補検索に使う。既存候補が複数あれば別途保守の対象とし、この Graph では自動統合しない。", "별칭도 후보 검색에 사용합니다. 기존 후보가 여럿이면 별도 정비 대상으로 표시합니다."],
  ] },
  { id: "organization_light_batch", label: ["组织轻量研究", "Organization triage", "組織の一次調査", "조직 간이 조사"], kind: "graph" },
  { id: "person_rules", label: ["人物身份规则投影", "Person identity rules", "人物同定ルールの適用", "선수 식별 규칙 적용"], kind: "graph", checks: [
    ["检查来源映射、历史成绩、所属与生日；候选召回兼容异体字、外文名片假名/拉丁文和轻量容错（仅扩大候选池，不放宽确定性自动匹配门槛）。", "Check source mappings, historical results, affiliations and birth dates; candidate recall covers kanji variants, katakana/Latin foreign names and lightweight typo recall (expanding candidate recall only, never loosening deterministic auto-matching).", "出典の対応付け、過去の記録、所属、生年月日を確認する。候補検索では異体字・カタカナ／ラテン表記・軽微な誤記も拾うが、確定的な自動一致の条件は緩めない。", "출처 매핑, 과거 성적, 소속, 생년월일을 확인합니다. 이체자, 외국 이름의 가타카나와 라틴 문자, 가벼운 오타를 후보 검색에 허용하며 자동 연결 기준은 동일하게 적용합니다."],
    ["明确的生日冲突、同日不同校同名或学段倒挂（如中学与更早的高中/大学履历）直接判定为不同人；已确认同名池拦截无确认组织的盲匹配。", "Explicit birth-date conflicts, same-day different-school homonyms or inverted educational-stage timelines deterministically separate people; the confirmed homonym pool blocks blind auto-matching without a confirmed organization.", "明確な生年月日矛盾・同日異校の同名・学段の時系列逆転（中学と先行する高校／大学履歴など）は確定的に別人と判定し、確認済み同名プールでは組織未確認の自動一致を阻止する。", "명확한 생년월일 충돌, 같은 날 다른 학교 동명이인, 학제 시계열 역전은 확정적으로 별개 인물로 분리합니다. 확인된 동명이인 풀에서는 미확정 조직의 자동 연결을 차단합니다."],
    ["同名或同所属不足以确认同一人物；DNS 不是出场证明。", "Same name or affiliation alone is insufficient; DNS is not proof of participation.", "同名・同所属だけでは同一人物とせず、DNS は出場の証明としない。", "동명이거나 소속이 같아도 추가 근거가 필요합니다. DNS는 출전 여부를 증명하지 못합니다."],
  ] },
  { id: "person_light_batch", label: ["人物轻量研究", "Person triage", "人物の一次調査", "선수 간이 조사"], kind: "graph" },
  { id: "prepare_cross_check", label: ["准备交叉核查", "Prepare cross-check", "横断検証の準備", "교차 검증 준비"], kind: "graph" },
  { id: "normalization_cross_check", label: ["跨实体交叉核查", "Cross-entity check", "エンティティ横断検証", "인물·조직 교차 검증"], kind: "graph" },
  { id: "validate_cross_check", label: ["校验核查结果", "Validate check results", "検証結果の確認", "교차 검증 결과 확인"], kind: "graph", checks: [
    ["问题不得重复，人物行必须属于该来源组织。", "Issue keys must be unique and person rows must belong to the source organization.", "問題キーは重複不可。人物行は対象の出典組織に属する必要がある。", "각 문제는 한 번만 다루며 인물 행은 해당 출처의 조직에 속해야 합니다."],
    ["证据引用必须在允许范围内，且与该问题相关。", "Evidence references must be allowed and relevant to the issue.", "証拠参照は許可された範囲内で、当該問題と関連している必要がある。", "허용 범위 안에서 문제와 관련된 근거를 인용해야 합니다."],
    ["相关证据不足则标记未解决，并撤销受影响人物的暂定判断。", "Insufficient relevant evidence leaves the issue unresolved and invalidates affected provisional decisions.", "関連証拠が不足すれば未解決とし、影響を受ける人物の暫定判断を取り消す。", "관련 근거가 부족하면 미해결 상태로 표시하고 영향을 받은 인물의 잠정 판단을 취소합니다."],
  ] },
  { id: "organization_adjudication", label: ["组织裁决", "Organization adjudication", "組織の裁定", "조직 판정"], kind: "graph" },
  { id: "organization_network_research", label: ["组织网络研究", "Organization web research", "組織のウェブ調査", "조직 웹 조사"], kind: "graph" },
  { id: "affected_person_reassessment", label: ["受影响人物重评", "Reassess affected people", "影響を受けた人物の再評価", "영향을 받은 인물 재평가"], kind: "graph" },
  { id: "normalization_deep_research", label: ["人物深度研究", "Deep person research", "人物の詳細調査", "인물 심층 조사"], kind: "graph" },
  { id: "finalize_normalization", label: ["完成实体归一化", "Finalize normalization", "同定処理の確定", "인물·조직 정규화 완료"], kind: "graph" },
  { id: "govern_membership", label: ["履历治理子 Graph", "Affiliation governance child Graph", "所属履歴管理のサブ Graph", "소속 이력 관리 하위 Graph"], kind: "child" },
  { id: "resolve_membership_organizations", label: ["单跑 · 补齐关系目标组织", "Standalone · resolve affiliation organizations", "単独実行 · 所属先組織を同定", "단독 실행 · 소속 대상 조직 확인"], kind: "graph", checks: [
    ["仅处理已确认人物引用的未映射学校或实业团；保持 personId，不重跑人物与交叉核查。", "Resolve only unmapped schools or corporate teams referenced by confirmed people; preserve personId and skip person and cross-entity checks.", "確定済み人物が参照する未対応の学校・実業団だけを同定し、personId を保持。人物・横断検証は再実行しない。", "확정된 인물이 참조하는 미연결 학교와 실업단만 처리합니다. personId를 유지하고 기존 인물 식별과 교차 검증 결과를 재사용합니다."],
    ["复用组织规则 → 轻量判断 → 必要时联网；名称包含只用于召回。", "Reuse organization rules → lightweight triage → web research if needed; substring matches only recall candidates.", "既存の組織ルール → 軽量判断 → 必要に応じたウェブ調査を再利用。部分一致は候補検索のみ。", "조직 규칙, 간이 판단, 필요한 경우 웹 조사 순으로 처리합니다. 이름의 일부 일치는 후보 검색에 사용합니다."],
    ["可靠来源无候选时可按原文建档；候选未决不新建、不写相关履历，保留 unresolved。", "With no candidates, reliable source names may create organizations; unresolved candidates block creation and related affiliations.", "候補がなければ信頼できる出典名で作成可能。候補未確定なら組織・関連履歴を作らず、未解決として保持。", "신뢰할 수 있는 출처가 있고 후보가 없으면 출처 표기로 등록합니다. 후보를 확정하기 어려우면 조직과 관련 이력을 미해결 상태로 둡니다."],
    ["组织、别名与来源映射进入 Writer 计划；模型请求和解决计数纳入观测。", "Organizations, aliases and source mappings enter the Writer plan; record model requests and resolution counts.", "組織・別名・出典対応付けを Writer 計画に含め、モデル呼出と同定件数を記録。", "조직, 별칭, 출처 매핑을 Writer 계획에 포함합니다. 모델 요청과 해결 건수를 집계합니다."],
  ] },
  { id: "prepare_membership_context", label: ["准备履历上下文", "Prepare affiliation context", "所属履歴の文脈を準備", "소속 이력 컨텍스트 준비"], kind: "graph", checks: [
    ["把既有履历中的人物、组织 ID 投影到规范 ID；人物拆分也同步处理。", "Project stored person and organization IDs to canonical IDs, including person splits.", "既存履歴の人物・組織 ID を正規 ID に写像し、人物の分割も反映する。", "기존 이력의 인물 및 조직 ID를 대표 ID에 맞추고 인물 분리도 반영합니다."],
    ["只将身份已确定的来源人物列为受影响对象；阶段状态可用于恢复。", "Include only resolved source identities as affected people; stage state can be resumed.", "人物同定が確定した出典行だけを対象とし、段階状態は再開に利用できる。", "신원이 확인된 출처의 인물만 처리 대상으로 삼습니다. 단계 상태로 실행을 재개할 수 있습니다."],
  ] },
  { id: "membership_deduplication", label: ["履历去重", "Deduplicate affiliations", "所属履歴の重複整理", "중복 소속 이력 제거"], kind: "graph" },
  { id: "membership_timeline", label: ["推算履历时间", "Infer affiliation timeline", "所属期間を推定", "소속 기간 추정"], kind: "graph" },
  { id: "membership_rules", label: ["履历规则处理", "Apply affiliation rules", "所属履歴ルールの適用", "소속 이력 규칙 적용"], kind: "graph" },
  { id: "collect_membership_conflicts", label: ["按人汇总履历冲突", "Group affiliation conflicts by person", "人物ごとに所属履歴の矛盾を集約", "인물별 소속 이력 충돌 집계"], kind: "graph", checks: [
    ["只收集实质 membership_conflict，按规范人物 ID 合并同人的所有问题。", "Collect substantive membership_conflict findings and group all issues by canonical person ID.", "実質的な membership_conflict だけを集め、同一人物の全問題を正規人物 ID ごとにまとめる。", "실질적인 membership_conflict를 수집하고 대표 인물 ID별로 문제를 묶습니다."],
    ["没有冲突组时跳过 LLM 与校验阶段，直接结束履历治理。", "With no conflict groups, skip LLM and validation and finalize directly.", "矛盾グループがなければ LLM と検証を飛ばし、所属履歴処理を確定する。", "충돌 그룹이 없으면 이력 관리를 바로 완료합니다."],
  ] },
  { id: "membership_deep_research", label: ["按人深度研究", "Research conflicts by person", "人物ごとの詳細調査", "인물별 심층 조사"], kind: "graph" },
  { id: "validate_membership_decisions", label: ["校验履历裁决", "Validate affiliation decisions", "所属履歴の裁定を検証", "소속 이력 판정 검증"], kind: "graph", checks: [
    ["维持原状或修正都要有经核验的 URL、引文和理由；不得越出允许的履历 ID。", "Both keep and correct require verified URL, quote and reason; record IDs must stay in scope.", "現状維持も修正も確認済みの URL・引用・理由が必要で、許可された履歴 ID の範囲を超えてはならない。", "기존 값 유지나 수정에는 확인된 URL, 인용문, 사유가 필요합니다. 허용된 소속 이력 ID만 다룹니다."],
    ["年份与具体日期分别校验；清除错误日期必须显式标记，空值本身不表示清除。", "Validate years separately from exact dates; clearing a wrong date requires an explicit flag, not a null value.", "年と具体的な日付を別々に検証する。誤った日付の削除には明示フラグが必要で、null だけでは削除しない。", "연도와 상세 날짜를 따로 검증합니다. 잘못된 날짜를 제거할 때는 명시적으로 표시합니다."],
    ["整组修正必须原子通过，时间有效且不能留下明确互斥重叠。", "Accept the whole correction atomically only with valid windows and no remaining definite exclusive overlap.", "修正全体を原子的に受理し、期間が有効で明確な排他的重複が残らないことを確認する。", "각 수정 그룹을 하나의 단위로 검증합니다. 기간이 유효하며 명백히 양립할 수 없는 이력이 겹치지 않아야 합니다."],
  ] },
  { id: "finalize_membership", label: ["完成履历治理", "Finalize affiliation governance", "所属履歴処理の確定", "소속 이력 관리 완료"], kind: "graph", checks: [
    ["输出拟议新增、更新和严格重复履历删除，保留来源与审计依据。", "Produce proposed creates, updates and strictly duplicate deletions while retaining sources and audit evidence.", "新規・更新・厳密な重複削除の案を作り、出典と監査証拠を保持する。", "소속 이력 추가, 수정, 완전 중복 제거를 제안합니다. 출처와 감사 근거를 보존합니다."],
    ["不直接写业务数据库；未通过校验的问题仍保持未解决。", "Do not write business data directly; failed decisions remain unresolved.", "業務データベースに直接書き込まず、検証を通らない問題は未解決のままにする。", "검증을 통과한 변경은 계획에 담습니다. 검증에 실패한 문제는 미해결 상태로 유지합니다."],
  ] },
  { id: "member_dedup", label: ["规则 · 严格重复履历去重", "Rule · strict duplicate cleanup", "ルール · 厳密な重複履歴の整理", "규칙 · 완전 중복 소속 이력 제거"], kind: "internal", checks: [
    ["检查受影响人物的全部规范 ID 履历，而不只看本批次代表队。", "Check every canonical affiliation of affected people, not only this batch's team.", "対象人物の正規 ID に紐づく全履歴を確認し、このバッチの代表チームだけに限定しない。", "영향을 받은 인물의 대표 ID에 연결된 모든 이력을 확인합니다."],
    ["组织、关系、角色、学部、学科、届别、时间、依据、结束状态和互斥组都一致才删重。", "Deduplicate only when organization, relation, role, faculty, department, cohort, time, basis, end state and exclusivity group all agree.", "組織・関係・役割・学部・学科・期・期間・根拠・終了状態・排他グループがすべて一致する場合だけ重複を削除する。", "조직, 관계, 역할, 학부, 학과, 기수, 기간, 근거, 종료 상태와 상호 배제 그룹이 모두 같을 때 중복을 제거합니다."],
    ["保留记录吸收重复记录的来源；不同履历段不折叠。", "Keep the duplicate's evidence on the retained record; do not collapse distinct periods.", "削除対象の出典を保持する記録に集約し、異なる履歴期間は統合しない。", "남기는 기록에 중복 기록의 출처를 포함합니다. 별개의 소속 기간은 각각 유지합니다."],
  ] },
  { id: "member_source", label: ["规则 · 来源履历 / 隐含所属", "Rule · source / implicit affiliation", "ルール · 出典履歴／暗黙の所属", "규칙 · 출처 소속 이력과 참가 소속"], kind: "internal", checks: [
    ["整合来源明确的履历和参赛行的组织线索。", "Combine explicit history with organization hints from source rows.", "出典に明記された履歴と参加行の組織情報を統合する。", "출처에 명시된 소속 이력과 경기 참가 행의 조직 단서를 확인합니다."],
    ["只有中学、高中、大学和企业队可由参赛组织推导所属。", "Only junior high, high school, university and corporate teams can imply affiliation.", "出場組織から所属を推定できるのは中学・高校・大学・実業団のみ。", "참가 조직에서 소속 관계를 유추할 수 있는 유형은 중학교, 고등학교, 대학, 실업단입니다."],
    ["赛事日只证明当时代表关系，含 DNS/DNF；不能当入离队日或持续所属证明。", "Race date is an affiliation observation, including DNS/DNF; it is not a joining, leaving or ongoing-affiliation date.", "大会日は DNS/DNF を含む当時の代表関係の観測にすぎず、加入日・離脱日・継続所属の証拠にはしない。", "DNS와 DNF가 포함된 경기 날짜는 당시 대표 관계의 근거입니다. 실제 가입일, 이탈일, 지속 소속에는 별도 근거가 필요합니다."],
    ["身份或组织未确定时不写入履历。", "Do not create affiliation changes with unresolved person or organization identity.", "人物または組織の同定が未確定なら所属履歴を作らない。", "인물과 조직을 모두 확인한 경우 소속 이력을 기록합니다."],
  ] },
  { id: "member_window", label: ["规则 · 学制与相邻阶段补空", "Rule · academic and adjacent windows", "ルール · 学年と隣接期から期間補完", "규칙 · 학제와 인접 학력으로 기간 보완"], kind: "internal", checks: [
    ["按组织类型、学年、赛事日期推算时间窗口。", "Infer a window from organization type, grade and race date.", "組織種別・学年・大会日から期間を推定する。", "조직 유형, 학년, 경기 날짜를 바탕으로 기간 범위를 추정합니다."],
    ["可用相邻学校阶段补空；推算值不覆盖来源日期。", "Adjacent school stages may fill gaps; inferred dates never overwrite sourced dates.", "隣接する学校段階で空欄を補うが、推定日付は出典の日付を上書きしない。", "인접 학력으로 빈 기간을 보완하며 출처가 제공한 날짜를 유지합니다."],
    ["出身校也补学制推算起止时间，并保留 inferred 标记和依据；不能因材料只写校名就删除推算值。", "Alumni schools also receive inferred academic dates with evidence and inferred basis retained; a school-only source does not erase estimates.", "出身校も学制に基づく開始・終了の推定日を補い、inferred と根拠を保持する。校名のみの資料でも推定値は削除しない。", "출신 학교도 학제에 따른 시작과 종료 시점을 보완합니다. inferred 표시와 추정 근거를 기록하고 자료에 학교명만 있는 경우에도 추정값을 유지합니다."],
    ["旧日期依据为 unknown 时，仅在原年级与赛事日期重新验证一致后恢复 inferred；无依据日期不得作相邻学段锚点。", "For legacy dates marked unknown, restore inferred basis only when the original grade and race date reproduce them; unsupported dates cannot anchor adjacent stages.", "旧日付の根拠が unknown の場合、元の学年・大会日から再検証できるときだけ inferred に戻す。根拠のない日付を隣接学段の基準にしない。", "기존 날짜 근거가 unknown이면 기존 학년과 경기 날짜가 일치할 때 inferred를 복원합니다. 인접 학력 확인에는 근거가 있는 날짜만 사용합니다."],
    ["只知道年份就保留年份和空具体日期，不造 1 月或 4 月的入离队日。", "Year-only evidence keeps the year with no exact date; it does not invent a January or April joining date.", "年だけ分かる場合は年のみ記録し、1 月や 4 月の加入・離脱日を作らない。", "연도만 확인된 경우 연도를 저장하고 상세 날짜는 비워 둡니다."],
  ] },
  { id: "member_conflict", label: ["规则 · 日期 / 年份 / 互斥冲突", "Rule · dates / years / exclusions", "ルール · 日付／年／排他の矛盾", "규칙 · 날짜, 연도, 상호 배제 충돌"], kind: "internal", checks: [
    ["同一组织的不同履历段不自动折叠；新旧来源日期或年份不一致时标记冲突。", "Keep distinct periods for one organization; flag conflicting sourced dates or years.", "同一組織の異なる履歴期間は統合せず、出典の日付や年が矛盾すれば問題とする。", "같은 조직의 별개 소속 기간을 각각 유지합니다. 서로 다른 출처의 날짜나 연도가 불일치하면 충돌로 표시합니다."],
    ["起止顺序无效，或同学段不同学校及明确互斥关系出现确定时间重叠时标记冲突。", "Flag invalid start/end order or definite overlap between different schools in one stage or explicitly exclusive affiliations.", "開始・終了の順序が無効、または同じ学段の異なる学校や明示的に排他的な所属で確定期間が重なる場合は問題とする。", "기간 순서가 올바르지 않거나 같은 학제의 다른 학교, 명시적인 상호 배제 관계가 겹치면 충돌로 표시합니다."],
    ["大学到实业团并非天然互斥；同队更名也不自动等于转会。", "University-to-corporate transition is not inherently exclusive; a team rename is not automatically a transfer.", "大学から実業団への移行は本来排他的ではなく、チームの改称を自動的に移籍とみなさない。", "대학과 실업단 사이의 중복, 팀 이름 변경으로 인한 이적 여부에는 별도 근거가 필요합니다."],
  ] },
  { id: "member_result", label: ["拟议履历变更 / 未解决事项", "Proposed affiliation changes / unresolved", "所属変更案／未解決事項", "소속 이력 변경안 및 미해결 항목"], kind: "result" },
  { id: "verify_person_facts", label: ["个人事实治理子 Graph", "Person facts child Graph", "人物情報管理のサブ Graph", "인물 정보 관리 하위 Graph"], kind: "child" },
  { id: "compare_person_facts", label: ["比较个人事实与 PB", "Compare person facts and PBs", "人物情報と PB を比較", "인물 정보와 개인 최고 기록 비교"], kind: "graph", checks: [
    ["仅比较输入明确提供且身份已映射的事实。", "Compare only explicitly supplied facts for mapped identities.", "対応付け済みの人物について、明示された事実のみを比較する。", "입력에서 명시된 항목 중 신원이 연결된 인물의 정보만 비교합니다."],
    ["出生日期、籍贯分别补空；登录陆协统一格式后按资料日期取最新值。可靠度不足时记录 unresolved。", "Fill birth date and hometown independently; canonicalize registered association and retain the latest source-dated value. Insufficient source reliability is unresolved.", "生年月日と出身地を個別に補完する。登録陸協は表記を統一し、資料日付が最新の値を採用する。出典の信頼度が不足する場合は unresolved とする。", "생년월일과 출신지의 빈값을 각각 채웁니다. 등록 육상협회는 표기를 통일하고 출처 날짜가 가장 최근인 값을 사용합니다. 신뢰도가 부족하면 미해결로 표시합니다."],
  ] },
  { id: "fact_birth_date", label: ["规则 · 出生日期补空与冲突", "Rule · birth date fill and conflict", "ルール · 生年月日の補完と矛盾", "규칙 · 생년월일 보완 및 충돌"], kind: "internal", checks: [
    ["只核查来源明确提供的完整出生日期；不从年级或年龄推算。", "Check only a complete birth date stated by the source; do not infer it from grade or age.", "出典に明記された完全な生年月日のみを確認し、学年や年齢から推定しない。", "출처가 완전한 날짜를 제공한 경우에만 생년월일을 검증합니다."],
    ["来源可靠度至少为 3 时补空；已有日期不一致则保留原值并输出 unresolved。", "Fill an empty value only at reliability 3 or higher; preserve a conflicting existing date and report unresolved.", "信頼度 3 以上の出典で空欄を補完し、既存日付と異なる場合は上書きせず unresolved とする。", "신뢰도가 3 이상인 출처에서 빈값을 보완합니다. 기존 날짜와 다르면 기존 값을 유지하고 미해결로 표시합니다."],
  ] },
  { id: "fact_hometown", label: ["规则 · 可靠来源补空籍贯", "Rule · fill missing hometown", "ルール · 信頼できる出典で出身地を補完", "규칙 · 신뢰할 수 있는 출처로 출신지 보완"], kind: "internal", checks: [
    ["跳过身份未解决的行；DNS 保留为成绩状态，不跳过个人事实核验。", "Skip unresolved identities; DNS stays a result status and does not skip person-fact verification.", "人物同定が未解決の行を除外する。DNS は競技結果の状態として保持し、人物情報の検証は除外しない。", "신원이 확정된 행의 인물 정보를 검증합니다. DNS는 경기 상태로 기록합니다."],
    ["只有原值为空且来源可靠度至少为 3 才补空。", "Fill only an empty value from a source with reliability at least 3.", "既存値が空で、出典の信頼度が 3 以上の場合だけ補完する。", "기존 값이 비어 있고 출처 신뢰도가 3 이상일 때 보완합니다."],
    ["已有不同出身地不自动覆盖，记录为 unresolved 冲突；可靠度不足的候选记录为 unresolved。", "Do not overwrite a different existing hometown; report it as unresolved. Report candidates from low-reliability sources as unresolved too.", "異なる既存の出身地は自動上書きせず unresolved とする。信頼度が低い出典の候補も unresolved として記録する。", "기존 출신지와 다르거나 신뢰도가 부족하면 미해결로 표시하고 기존 값을 유지합니다."],
  ] },
  { id: "fact_registration", label: ["规则 · 登录陆协按资料日期更新", "Rule · association by source date", "ルール · 資料日付で登録陸協を更新", "규칙 · 등록 육상협회를 출처의 날짜순으로 갱신"], kind: "internal", checks: [
    ["登录陆协不是籍贯，不从籍贯或代表队推断。", "Registered association is not hometown and is not inferred from hometown or team.", "登録協会は出身地とは別で、出身地やチームから推定しない。", "등록 육상협회는 별도 출처에서 확인합니다."],
    ["强制去除都／府／県后缀，保留北海道、学連；未知标签记录 unresolved，不猜测转换。", "Remove 都/府/県 suffixes; retain 北海道 and 学連. Unknown labels are unresolved, never guessed.", "都・府・県の接尾辞を除き、北海道・学連は保持する。未知の表記は推測せず unresolved とする。", "도·부·현 접미사를 제거하되 홋카이도와 학련 표기는 유지합니다. 알 수 없는 표기는 미해결로 저장합니다."],
    ["可靠度至少为 3，使用资料对应赛事的日本日期，禁止使用导入或档案更新时间；空值可补，较新资料可更新，较旧资料正常跳过。", "Require reliability at least 3 and the source race date in Japan, never ingestion or profile update time. Fill missing values, accept newer evidence and skip older evidence.", "信頼度 3 以上と資料に対応する大会の日本日付を使い、取込日時や更新日時は使わない。空欄を補い、新しい資料で更新し、古い資料はスキップする。", "신뢰도 3 이상인 출처의 일본 현지 경기 날짜를 기준으로 최근 값을 사용합니다. 이전 출처는 건너뜁니다."],
    ["同值的新资料也推进证据日期；缺少日期、同日不同值、同批同人不同值均记录 unresolved。写入事务再次核验新旧，避免旧计划覆盖新值。", "Advance evidence dates even for unchanged values. Missing dates, same-day conflicts and conflicting rows for one person are unresolved. Recheck recency in the write transaction to reject stale plans.", "同じ値でも新しい資料の日付を記録する。日付不足、同日の異なる値、同一バッチ内の同人の矛盾は unresolved とする。書込時にも日付を再検証し、古い計画の上書きを防ぐ。", "같은 값이라도 최근 출처의 날짜로 갱신합니다. 날짜가 없거나 같은 날 또는 같은 배치의 값이 충돌하면 미해결로 표시합니다. 쓰기 트랜잭션에서 날짜를 다시 확인합니다."],
  ] },
  { id: "fact_pb", label: ["规则 · PB 项目 / 成绩 / 来源比较", "Rule · PB event / mark / source", "ルール · PB 種目／記録／出典の比較", "규칙 · 개인 최고 기록의 종목, 기록, 출처 비교"], kind: "internal", checks: [
    ["跳过未确定身份和不支持的项目；DNS 保留为成绩状态，不跳过 PB 核验。", "Skip unresolved identities and unsupported events; DNS stays a result status and does not skip PB verification.", "人物同定が未解決の行と対象外種目を除外する。DNS は競技結果の状態として保持し、PB の検証は除外しない。", "신원을 확인한 인물과 지원 종목만 검증합니다. DNS는 경기 상태로 유지합니다."],
    ["成绩可解析且来源可靠度至少为 3。", "Require a valid mark and source reliability of at least 3.", "解析可能な記録と 3 以上の出典信頼度を要する。", "해석 가능한 기록이고 출처 신뢰도가 3 이상이어야 합니다."],
    ["常规项目原值为空时新增，已有 PB 仅在同项目新成绩更快时更新；马拉松（marathon）单场成绩不从零新建 PB，仅在已有更慢 PB 时刷新（显式申报 PB 除外）。来源达到最低可信门槛后，不比较新旧来源评级或资料新旧；同批候选取最快值，更新时自动写入赛事日期与赛事名。", "For standard events, create a missing PB or update an existing PB only with a faster mark; for marathon, single-race finishes never create a PB from scratch and only improve a slower existing PB (unless explicitly marked isDeclaredPb). Once the source meets the minimum reliability threshold, neither relative source ratings nor source recency block an improvement. Keep the fastest candidate per batch and populate the race date and competition name on update.", "通常種目は未登録なら追加し、既存 PB は同種目でより速い記録の場合のみ更新する。マラソン単発レース記録は新規 PB を作成せず、既存の遅い PB を更新する場合のみ反映する（明示的な申告 PB を除く）。出典が最低信頼度を満たせば、新旧出典の信頼度差や資料の新旧で改善を妨げない。同一バッチでは最速値を採用し、更新時に大会日と大会名を保存する。", "일반 종목은 기존 값이 없으면 추가하고 더 빠른 기록일 때만 갱신합니다. 마라톤 단일 경기 기록은 새 PB를 생성하지 않고 기존보다 빠른 경우에만 갱신합니다(명시적 신고 PB 제외). 기준을 통과한 후보 중 가장 빠른 기록과 경기 날짜·대회명을 저장합니다."],
    ["来源缺失或可靠度低于 3、成绩无法解析、现有成绩不可比较时记录 unresolved；更慢或相同成绩正常跳过。", "Report unresolved when the source is missing or rated below 3, or the mark cannot be parsed or compared. Slower or equal marks are routine skips.", "出典がない、出典信頼度が 3 未満、または記録を解析・比較できない場合は unresolved とする。遅い記録や同記録は通常のスキップとする。", "신뢰할 수 있는 출처가 없거나 기록을 해석 또는 비교하기 어려우면 미해결로 표시합니다. 더 느리거나 같은 기록은 건너뜁니다."],
  ] },
  { id: "collect_person_fact_conflicts", label: ["汇总个人事实冲突", "Collect person-fact conflicts", "人物情報の矛盾を集約", "인물 정보 충돌 집계"], kind: "graph", checks: [
    ["收集个人事实冲突与证据不足项；不调用 LLM，未解决问题会进入最终治理计划。", "Collect person-fact conflicts and insufficient-evidence findings; no LLM is called, and unresolved findings flow into the final governance plan.", "人物情報の矛盾と証拠不足を集約する。LLM は呼び出さず、未解決項目は最終計画へ引き継ぐ。", "인물 정보 충돌과 근거가 부족한 항목을 수집합니다. 미해결 항목은 최종 계획에 포함합니다."],
  ] },
  { id: "validate_person_fact_decisions", label: ["校验个人事实决定", "Validate person-fact decisions", "人物情報の判断を検証", "인물 정보 결정 검증"], kind: "graph", checks: [
    ["有效变更继续进入计划；不能安全裁决的事实以 unresolved 呈现，不静默丢弃。", "Keep valid changes in the plan; surface facts that cannot be safely decided as unresolved instead of silently dropping them.", "有効な変更は計画に残し、安全に判断できない事実は黙って捨てず unresolved として表示する。", "유효한 변경을 계획에 포함하고 확정하기 어려운 정보는 미해결로 표시합니다."],
  ] },
  { id: "fact_result", label: ["拟议个人事实变更", "Proposed fact changes", "人物情報の変更案", "인물 정보 변경안"], kind: "result" },
  { id: "aggregate_governance_result", label: ["汇总治理计划", "Assemble governance plan", "ガバナンス計画の集約", "거버넌스 계획 집계"], kind: "result", checks: [
    ["身份 unresolved、映射冲突或循环证据未解除的来源行保留为 unresolved，不创建临时人物，也不生成该行的正式赛果或人物来源映射；履历日期冲突不阻止已确认身份的成绩独立写入。", "Keep rows with unresolved identity, mapping conflicts or circular evidence unresolved; do not create temporary people, race results or person source mappings for them. Affiliation-date conflicts do not block results for confirmed identities.", "人物同定の未解決・対応付けの矛盾・循環証拠が残る行は unresolved とし、仮人物・正式な競技結果・人物の出典対応付けを作成しません。所属期間の矛盾は、人物同定が確定した行の記録を妨げません。", "신원, 매핑 충돌, 순환 근거 문제가 남은 행은 미해결로 저장합니다. 신원을 확인한 행은 소속 기간 충돌이 남아 있어도 성적을 별도로 저장할 수 있습니다."],
  ] },
  { id: "business_writer", label: ["业务 Writer · 计划后写入", "Business Writer · persist after planning", "業務 Writer · 計画後に保存", "업무 데이터 Writer · 계획 적용"], kind: "result", checks: [
    ["dry_run 仅保存计划；apply 在版本校验后通过事务写入，支持驿传多支分队（squadLabel）与快照队伍（teamNameSnapshot），并在存在官方罗马音时生成可读 slug、合并实体时记录旧 slug 别名。", "dry_run stores the plan only; apply writes in a transaction after version checks, supporting multi-squad ekiden teams (squadLabel), snapshot-only teams (teamNameSnapshot), readable romanized slugs when official romaji is present, and former-slug aliases on merge.", "dry_run は計画のみを保存し、apply はバージョン確認後にトランザクションで書き込む。駅伝の複数編成（squadLabel）やスナップショットチーム（teamNameSnapshot）、公式ローマ字からの可読 slug 生成、統合時の旧 slug 別名記録に対応する。", "dry_run은 계획을 저장하고 apply는 버전 검증 후 트랜잭션으로 적용합니다. 역전 다중 팀(squadLabel), 스냅샷 팀(teamNameSnapshot), 공식 로마자 기반 슬러그 생성 및 병합 시 이전 슬러그 별칭 기록을 지원합니다."],
  ] },
  { id: "llm_org", label: ["LLM · 组织批量判断", "LLM · organization batch", "LLM · 組織の一括判定", "LLM · 조직 일괄 판단"], kind: "llm", trigger: ["有未确定组织候选；不联网。", "Unresolved organization candidates; no web search.", "未確定の組織候補がある場合。ウェブ検索なし。", "미확정 조직 후보가 있을 때 실행하며 웹 검색은 사용하지 않습니다."], checks: [
    ["判断普通简称或名称变体，不用人物结论反证组织。", "Assess common abbreviations and variants without using provisional person matches.", "略称・表記ゆれを判断し、暫定的な人物同定を組織の証拠にしない。", "조직의 통상적인 약칭과 이름 변형을 확인합니다. 인물 판단에는 별도 증거를 사용합니다."],
  ], outcomes: [["匹配、可区分或未解决。", "Match, distinct or unresolved.", "一致・別組織・未解決。", "일치, 별개 조직 또는 미해결로 판정합니다."]] },
  { id: "llm_person", label: ["LLM · 人物批量判断", "LLM · person batch", "LLM · 人物の一括判定", "LLM · 인물 일괄 판단"], kind: "llm", trigger: ["有人物候选；不联网。", "Person candidates exist; no web search.", "人物候補がある場合。ウェブ検索なし。", "인물 후보가 있을 때 실행하며 웹 검색은 사용하지 않습니다."], checks: [
    ["逐个评价姓名关系和同人可能性，结合生日、所属时间与独立证据。", "Assess each name relation and identity likelihood using birth date, affiliation time and independent evidence.", "候補ごとに氏名関係と同一人物の可能性を、生年月日・所属期間・独立証拠から評価する。", "이름의 관계, 생년월일, 소속 기간, 독립적인 근거를 확인해 동일 인물인지 판단합니다."],
    ["同名、同读音、同所属都不足以单独确认；生日冲突不可匹配。", "Name, reading or affiliation alone is insufficient; conflicting birth dates cannot match.", "同名・同音・同所属だけでは確定せず、生年月日が矛盾すれば一致としない。", "이름, 발음, 소속은 다른 근거와 함께 확인합니다. 생년월일이 충돌하면 연결하지 않습니다."],
    ["同名同读音、同校且学年时间线相容的独立记录可综合支持同人，无需强制生日或注册号；核查实际矛盾与竞争候选。", "Independent records with matching name, reading and school and a compatible academic timeline can jointly support a match without a required birth date or registration number; check actual conflicts and competing candidates.", "同名・同じ読み・同じ学校で学年と時系列が整合する独立記録を総合して同一人物と判断でき、生年月日や登録番号は必須ではない。実際の矛盾と競合候補を確認する。", "이름과 발음이 같고 같은 학교의 학년 이력이 서로 맞는 자료로 동일 인물 여부를 검증할 수 있습니다. 충돌과 다른 후보도 확인합니다."],
  ], outcomes: [["证据充分则匹配；均可排除则不同；否则未解决。", "Match with evidence, distinct if all are excluded, otherwise unresolved.", "証拠が十分なら一致、全候補を除外できれば別人、それ以外は未解決。", "근거가 충분하면 연결하고 후보를 모두 제외할 수 있으면 별개 인물로 구분합니다. 그 외에는 미해결로 표시합니다."]] },
  { id: "llm_cross", label: ["LLM · 交叉核查", "LLM · cross-check", "LLM · 横断検証", "LLM · 교차 검증"], kind: "llm", trigger: ["存在组织不确定性、轻量匹配、告警或确定性冲突时触发（大组自动分片并发）；纯规则无争议或干净组织且仅剩待深研/已排除项时跳过；不联网。", "Runs when organization uncertainty, lightweight matches, warnings or deterministic conflicts exist (large batches run chunked with bounded concurrency); skipped on zero-dispute rule batches or clean-org unresolved/distinct-only chunks without affecting deep research; no web search.", "組織の不確実性・軽量一致・警告・確定的矛盾がある場合に実行（大規模バッチは分割し有界並列実行）。ルールのみで無矛盾、または組織確定済みで未解決／別人物判定のみの場合は後続の詳細調査に影響せず省略。ウェブ検索なし。", "조직이 불확실하거나 간이 연결, 경고, 명확한 충돌이 있으면 검증합니다. 큰 그룹은 나누어 병렬로 실행합니다. 규칙으로 해결한 행과 심층 조사 또는 제외만 남은 문제없는 조직은 건너뜁니다."], checks: [
    ["找组织与人物判断中的实质矛盾、循环证据。", "Find substantive conflicts and circular evidence across organization and person decisions.", "組織と人物の判断にある実質的な矛盾や循環証拠を探す。", "조직과 인물 판단 사이의 실질적인 모순과 순환 근거를 확인합니다."],
    ["DNS 不代表出场；成绩所属不自动证明 Membership。", "DNS is not participation; result affiliation does not prove membership.", "DNS は出場ではなく、記録上の所属だけで在籍を証明しない。", "DNS는 출전 증명이 아닙니다. 경기 당시 소속의 이력은 추가 근거를 확인합니다."],
  ], outcomes: [["只提出问题；没有实质矛盾则返回空清单。", "Report issues only; return an empty list if none are substantive.", "問題のみ報告し、実質的な矛盾がなければ空リストを返す。", "실질적인 모순을 문제 목록으로 반환합니다. 모순이 없으면 빈 목록을 반환합니다."]] },
  { id: "llm_adjudicate", label: ["LLM · 独立证据裁决", "LLM · independent adjudication", "LLM · 独立証拠による裁定", "LLM · 독립 근거 판정"], kind: "llm", trigger: ["需复核组织；不联网。", "Organization review requested; no web search.", "組織の再確認が必要な場合。ウェブ検索なし。", "조직을 다시 검증해야 할 때 실행하며 웹 검색은 사용하지 않습니다."], checks: [
    ["只用组织名称与独立来源，不用暂定人物同一结论。", "Use organization names and independent sources, not provisional person identity.", "組織名と独立した出典のみを使い、暫定的な人物同定を根拠にしない。", "조직명과 독립된 출처만 사용해 판단합니다."],
  ], outcomes: [["匹配、可区分或未解决。", "Match, distinct or unresolved.", "一致・別組織・未解決。", "일치, 별개 조직 또는 미해결로 판정합니다."]] },
  { id: "llm_org_net", label: ["LLM · 单组织研究", "LLM · single-organization research", "LLM · 個別組織の調査", "LLM · 개별 조직 조사"], kind: "llm", trigger: ["组织仍待确认；允许 Web Search。", "Organization remains uncertain; web search is available.", "組織が未確定の場合。ウェブ検索を利用可能。", "확정하기 어려운 조직이 있을 때 웹 검색을 사용할 수 있습니다."], checks: [
    ["优先官网与赛事名录，引用实际 URL 和支持结论的原文。", "Prefer official sites and race rosters; cite actual URLs and supporting text.", "公式サイトや大会名簿を優先し、実際の URL と根拠の原文を引用する。", "공식 사이트와 대회 명단을 우선 확인하고 실제 URL과 근거가 되는 원문을 인용합니다."],
    ["充分利用既有别名；旧称、更名或新体制须查官方沿革和继承关系。", "Use existing aliases; verify former names, renames and successor teams against official history.", "既存の別名を活用し、旧称・改称・新体制は公式の沿革と継承関係で確認する。", "기존 별칭을 활용합니다. 변경 전 이름, 이름 변경, 조직 개편은 공식 연혁과 승계 관계를 확인합니다."],
    ["仅同集团、名称近似或共同选手不足以认定同队；不在主图合并存量组织。", "Shared group, similar name or common athletes do not establish team identity; stored organizations are not merged here.", "同じ企業グループ・似た名称・共通選手だけでは同一チームとせず、既存組織もこの Graph では統合しない。", "같은 그룹, 비슷한 이름, 공통 선수 외의 근거를 확인합니다. 기존 조직 병합은 별도 작업에서 처리합니다."],
    ["不凭人物暂定结论证明组织，也不推断 Membership。", "Do not use provisional person matches or infer membership.", "暫定的な人物同定を組織の証拠にせず、所属履歴も推定しない。", "독립된 조직 근거로 판단하며 소속 관계는 별도 근거로 확인합니다."],
  ], outcomes: [["匹配既有候选、可区分或未解决。", "Match an existing candidate, distinct or unresolved.", "既存候補と一致・別組織・未解決。", "기존 후보와 일치, 별개 조직 또는 미해결로 판정합니다."]] },
  { id: "web_org", label: ["Web Search", "Web Search", "Web Search", "웹 검색"], kind: "web" },
  { id: "llm_reassess", label: ["LLM · 人物批量重评", "LLM · person reassessment", "LLM · 人物の一括再評価", "LLM · 인물 일괄 재평가"], kind: "llm", trigger: ["组织判断影响人物；不联网。", "Organization decision affects people; no web search.", "組織の判断が人物に影響した場合。ウェブ検索なし。", "조직 판단이 인물에 영향을 줄 때 실행하며 웹 검색은 사용하지 않습니다."], checks: [
    ["只重评受影响者；仍不能仅凭同名同所属确认。", "Reassess affected people only; name and affiliation alone remain insufficient.", "影響を受けた人物のみ再評価し、同名・同所属だけで確定しない。", "영향을 받은 인물만 다시 평가합니다. 이름과 소속 외의 근거도 확인합니다."],
    ["结合独立赛事记录与相容的学年时间线判断，并核查实际矛盾和竞争候选。", "Combine independent race records with a compatible academic timeline, checking actual conflicts and competing candidates.", "独立した大会記録と整合する学年・時系列を総合し、実際の矛盾と競合候補を確認する。", "독립적인 경기 기록과 학년 이력을 종합하고 충돌 및 다른 후보를 확인합니다."],
  ], outcomes: [["匹配、可区分或未解决。", "Match, distinct or unresolved.", "一致・別人・未解決。", "일치, 별개 조직 또는 미해결로 판정합니다."]] },
  { id: "llm_deep", label: ["LLM · 单人物深研", "LLM · deep person research", "LLM · 個別人物の詳細調査", "LLM · 개별 인물 심층 조사"], kind: "llm", trigger: ["疑难身份未解决且符合深研门槛；允许 Web Search。", "Unresolved identity meets the deep-research gate; web search is available.", "未解決の同定問題が詳細調査の条件を満たす場合。ウェブ検索を利用可能。", "심층 조사 기준을 충족한 미확정 인물에 대해 웹 검색을 사용할 수 있습니다."], checks: [
    ["核查生日冲突、交叉问题、同音异字或疑似误录。", "Investigate birth-date conflicts, cross-check issues, variant characters or suspected transcription errors.", "生年月日の矛盾、横断検証の問題、同音異字や入力誤りの疑いを調べる。", "생년월일 충돌, 교차 검증 문제, 동음이자, 오기 가능성을 확인합니다."],
    ["轻量判断只是待验证假设，不是独立证据。", "Triage is a hypothesis, not independent evidence.", "一次判断は仮説であり、独立した証拠ではない。", "간이 판단은 검증할 가설입니다. 독립 근거를 별도로 확인합니다."],
    ["综合独立记录与相容的学年时间线；生日或注册号并非必备，须核查实际矛盾和竞争候选。", "Consider independent records and compatible academic timelines together; birth dates and registration numbers are not mandatory, but actual conflicts and competing candidates must be checked.", "独立記録と整合する学年・時系列を総合する。生年月日や登録番号は必須ではないが、実際の矛盾と競合候補を確認する。", "독립된 기록과 일관된 학년 이력을 종합합니다. 생년월일과 등록 번호가 없는 경우에도 모순과 다른 후보를 검토합니다."],
    ["合并须明确保留及待合并档案，校验允许的 ID 和各档案间的同赛事成绩冲突；无效输出有限重试。", "A merge must identify the retained and duplicate profiles; validate allowed IDs and same-race conflicts across profiles, with bounded retries for invalid output.", "統合では保持する人物と重複人物を明示し、許可された ID と各人物間の同一大会の記録衝突を検証する。不正な出力は有限回再試行する。", "병합에서 유지할 기록과 병합 대상 기록을 명시합니다. 허용된 ID와 같은 경기 성적의 충돌 여부를 확인한 후 필요한 경우 제한적으로 재시도합니다."],
  ], outcomes: [["匹配、可区分或未解决。", "Match, distinct or unresolved.", "一致・別人・未解決。", "일치, 별개 조직 또는 미해결로 판정합니다."]] },
  { id: "web_person", label: ["Web Search", "Web Search", "Web Search", "웹 검색"], kind: "web" },
  { id: "llm_membership", label: ["LLM · 按人履历冲突研究", "LLM · per-person affiliation research", "LLM · 人物単位の所属履歴調査", "LLM · 인물별 소속 이력 충돌 조사"], kind: "llm", trigger: ["同一人物存在一个或多个实质履历冲突；每人一次研究，可使用 Web Search。", "A person has one or more substantive affiliation conflicts; one research request per person, with Web Search available.", "一人に一つ以上の実質的な所属履歴の矛盾がある場合、人物単位で一回調査し、Web Search を利用できる。", "실질적인 소속 이력 충돌이 있는 인물마다 한 번 조사합니다. 웹 검색을 사용할 수 있습니다."], checks: [
    ["完整审视该人的履历、冲突和历史证据；赛事日不是入离队日或持续所属证明。", "Review the person's full history, conflicts and historical evidence; race date is not a joining, leaving or ongoing-affiliation date.", "人物の全履歴・矛盾・過去の証拠を確認し、大会日を加入日・離脱日・継続所属の証拠にしない。", "해당 인물의 이력, 충돌, 과거 근거를 모두 검토합니다. 가입일, 이탈일, 지속 소속에는 경기 날짜 외의 근거가 필요합니다."],
    ["可有证据地维持原状结案；仅有年份则保留空具体日期，不拿公告日补入离队日。", "With evidence, keeping current records may resolve the issue; year-only evidence keeps exact dates blank, and announcement dates are not substituted.", "証拠があれば現状維持で解決できる。年のみ分かる場合は具体日を空にし、発表日を加入・離脱日へ転用しない。", "근거가 있으면 기존 값을 유지할 수 있습니다. 연도만 확인된 경우 상세 날짜를 비워 둡니다."],
    ["更正只修改有证据的字段；删除错误具体日期要显式 clear 标记。", "Correct only evidenced fields; clearing an incorrect exact date requires an explicit clear flag.", "証拠のある項目だけを修正し、誤った具体日を消すには明示的な clear フラグを要する。", "근거가 있는 필드만 수정합니다. 잘못된 상세 날짜를 제거하려면 clear 표시가 필요합니다."],
  ], outcomes: [["keep_membership、correct_membership 或 unresolved；结果还要经过独立校验。", "keep_membership, correct_membership or unresolved; a separate validation stage follows.", "keep_membership・correct_membership・unresolved のいずれかを返し、別段階で検証する。", "keep_membership, correct_membership 또는 unresolved를 반환하고 결과를 별도로 검증합니다."]] },
  { id: "web_membership", label: ["Web Search", "Web Search", "Web Search", "웹 검색"], kind: "web" },
];

const byId = Object.fromEntries(nodes.map((node) => [node.id, node])) as Record<string, Node>;
const summaries: Record<string, Text> = {
  load_batch_context: ["读取批次数据和历史上下文，初始化治理状态。", "Load batch data and historical context; initialize governance state.", "バッチデータと過去の文脈を読み込み、処理状態を初期化する。", "배치 데이터와 이전 맥락을 불러와 거버넌스 상태를 초기화합니다."],
  organization_light_batch: ["对未确定的组织候选进行批量 LLM 判断（按 ≤15 项 / 70KB 自动分片并受控并发执行），不开放 Web Search。", "Batch LLM triage for uncertain organizations (automatically chunked at ≤15 items / 70KB with bounded concurrency); no Web Search.", "未確定の組織候補を LLM で一括判定する（15 件・70KB 上限で自動分割し制御された並列度で実行）。Web Search は使わない。", "미확정 조직 후보를 모델이 일괄 판단합니다(15건·70KB 단위로 자동 분할해 제한된 병렬도로 실행하며 웹 검색은 사용하지 않습니다)."],
  person_light_batch: ["对未确定的人物候选进行批量 LLM 判断（按 ≤15 项 / 70KB 自动分片并受控并发执行），不开放 Web Search。", "Batch LLM triage for uncertain people (automatically chunked at ≤15 items / 70KB with bounded concurrency); no Web Search.", "未確定の人物候補を LLM で一括判定する（15 件・70KB 上限で自動分割し制御された並列度で実行）。Web Search は使わない。", "미확정 인물 후보를 모델이 일괄 판단합니다(15건·70KB 단위로 자동 분할해 제한된 병렬도로 실행하며 웹 검색은 사용하지 않습니다)."],
  prepare_cross_check: ["复制当前归一化状态；若全批组织与人物均已由规则无争议解决，则跳过交叉核查与后续重研直接汇总。", "Copy the current normalization state; if every organization and person resolved cleanly via rules with zero disputes, skip cross-check and research directly to finalize.", "現在の同定状態を複製する。全件がルールのみで矛盾なく確定している場合は横断検証と追加調査を省略し、そのまま確定へ進む。", "현재 정규화 상태를 복사합니다. 규칙으로 모든 인물과 조직을 확정한 배치는 바로 집계합니다."],
  normalization_cross_check: ["核查组织、人物和证据之间的实质矛盾，只提出问题；大组按上限自动分片并发执行，干净组织且仅剩待深研/已排除项时跳过冗余 LLM 调用而不影响深研。", "Check substantive conflicts among organizations, people and evidence; report issues only, chunked with bounded concurrency for large batches, skipping redundant LLM calls on clean-org unresolved/distinct-only chunks without affecting deep research.", "組織・人物・証拠の実質的な矛盾を調べ、問題のみ報告する（大規模バッチは自動分割・有界並列実行。組織が確定済みで未解決／別人物判定のみの場合は後続の詳細調査に影響せず冗長な呼出を省略）。", "조직, 인물, 근거 사이의 실질적인 모순을 제기합니다. 큰 그룹은 한도에 맞춰 분할합니다. 심층 조사 또는 제외만 남은 깨끗한 조직은 중복 호출을 건너뜁니다."],
  organization_adjudication: ["仅用独立组织证据补充裁决需复核的组织。", "Adjudicate organizations requiring review using independent organization evidence.", "独立した組織の証拠のみで、再確認が必要な組織を裁定する。", "재검증이 필요한 조직을 독립적인 조직 근거로 판정합니다."],
  organization_network_research: ["按受控并发（默认 4，上限 8）逐个研究仍待确认的组织；模型可以按需搜索。", "Research uncertain organizations with bounded concurrency (default 4, max 8); the model may search when needed.", "未確定の組織を制御された並列度（既定 4・最大 8）で個別に調査し、必要に応じて検索できる。", "미확정 조직을 한 곳씩 조사합니다. 기본 동시 실행 수는 4개이며 최대 8개입니다. 필요한 경우 웹 검색을 사용합니다."],
  affected_person_reassessment: ["组织判断变化后，只重评受影响人物。", "Reassess only people affected by a changed organization decision.", "組織の判断が変わった場合、影響を受けた人物のみ再評価する。", "조직 판단이 바뀌면 영향을 받은 인물만 다시 평가합니다."],
  normalization_deep_research: ["按受控并发（默认 4，上限 8）仅对符合身份疑难门槛的人物深研；可选 Web Search。", "Deep research only for eligible identity disputes with bounded concurrency (default 4, max 8); Web Search is available.", "条件を満たす人物同定の難件のみ制御された並列度（既定 4・最大 8）で詳細調査する。Web Search を利用できる。", "기준을 충족한 인물만 심층 조사합니다. 기본 동시 실행 수는 4개이며 최대 8개입니다. 웹 검색을 사용할 수 있습니다."],
  finalize_normalization: ["汇总实体映射，并根据输入决定后续治理路径。", "Finalize entity mappings and route to downstream governance as needed.", "エンティティの対応付けを確定し、入力に応じて後続の処理を選ぶ。", "인물·조직 매핑을 집계하고 입력에 따라 다음 단계를 선택합니다."],
  govern_membership: ["编译子 Graph 包含九个真实节点（完整批次执行八个，单独运行前先补齐关系目标组织）；图中展开规则、条件分支和按人研究。", "This compiled child Graph has nine real nodes (eight in a full batch, plus organization resolution when run standalone), with rules, conditional routing and per-person research expanded here.", "このコンパイル済みサブ Graph は九つの実ノード（完全バッチでは八つ、単独実行時は所属先組織の同定を追加）で構成され、ルール・条件分岐・人物単位の調査を展開している。", "컴파일된 하위 Graph에 노드 9개가 있습니다. 전체 배치는 8개를 실행하며 단독 실행은 소속 대상 조직 확인부터 시작합니다. 그래프에서 규칙, 조건, 인물별 조사를 확인할 수 있습니다."],
  membership_rules: ["严格去重后整合来源履历、确认组织的参赛观察、学校时间窗口与冲突规则。", "After strict deduplication, combine source history, confirmed team observations, school windows and conflict rules.", "厳密に重複整理した後、出典履歴・確認済み組織の大会観測・学校期間・矛盾ルールを統合する。", "중복을 제거한 뒤 출처 이력, 확인된 조직의 참가 기록, 학력 기간과 충돌 규칙을 종합합니다."],
  membership_deep_research: ["按受控并发（默认 4，上限 8）为每个冲突人物发起一次完整履历研究，模型可按需联网。", "Make one full-history research request per person with conflicts using bounded concurrency (default 4, max 8); the model may search as needed.", "矛盾のある人物ごとに制御された並列度（既定 4・最大 8）で全履歴を一回調査し、必要に応じてウェブ検索できる。", "충돌이 있는 인물마다 이력을 한 번 조사합니다. 기본 동시 실행 수는 4개이며 최대 8개입니다. 필요할 때 웹 검색을 사용합니다."],
  member_result: ["生成拟议履历新增、更新、严格重复删除和未解决事项，不直接写入业务数据库。", "Produce proposed affiliation creates, updates, strict duplicate deletions and unresolved issues without writing business data.", "所属履歴の新規・更新・厳密な重複削除案と未解決事項を作り、業務データベースへ直接書き込まない。", "소속 이력 추가, 갱신, 완전 중복 제거와 미해결 항목을 변경안으로 생성합니다."],
  verify_person_facts: ["个人事实子 Graph 比较出生日期、出身地、登录陆协和 PB，汇总冲突并校验决定；不调用 LLM。", "The person-facts child Graph compares birth date, hometown, registered association and PB, then collects conflicts and validates decisions; no LLM is called.", "人物情報サブ Graph は生年月日・出身地・登録陸協・PB を比較し、矛盾の集約と判断の検証を行います。LLM は呼び出しません。", "인물 정보 하위 Graph는 생년월일, 출신지, 등록 육상협회, 개인 최고 기록을 비교해 충돌을 집계하고 결정을 검증합니다."],
  fact_result: ["生成拟议个人事实变更，不直接写入业务数据库。", "Produce proposed person-fact changes without writing business data directly.", "人物情報の変更案を作成し、業務データベースへ直接書き込まない。", "인물 정보 변경안을 생성합니다. 저장은 Writer가 담당합니다."],
  aggregate_governance_result: ["在每个批次内合并归一化、履历与个人事实结果，生成治理计划。", "Combine normalization, affiliation and person-fact results into a per-batch governance plan.", "バッチごとに同定・所属履歴・人物情報の結果をまとめ、ガバナンス計画を作成する。", "각 배치에서 정규화, 소속 이력, 인물 정보 결과를 합쳐 거버넌스 계획을 작성합니다."],
  business_writer: ["Runner 在计划保存后调用 Writer；只有 apply 会在版本校验后事务写入业务数据。", "The runner calls the Writer after saving the plan; only apply writes business data in a transaction after version checks.", "Runner は計画保存後に Writer を呼び出す。業務データへのトランザクション書き込みは、バージョン確認後の apply のみ。", "Runner는 계획을 저장한 뒤 Writer를 호출합니다. apply는 버전 검증 후 트랜잭션으로 데이터를 저장합니다."],
  web_org: ["Responses API 内部可选工具，只有实际搜索时才产生调用。", "Optional Responses API tool; a call exists only when the model searches.", "Responses API 内の任意ツール。モデルが実際に検索した場合のみ呼び出しが発生する。", "Responses API에서 선택적으로 사용하는 도구입니다. 실제로 검색한 경우에 호출 수를 기록합니다."],
  web_person: ["Responses API 内部可选工具，只有实际搜索时才产生调用。", "Optional Responses API tool; a call exists only when the model searches.", "Responses API 内の任意ツール。モデルが実際に検索した場合のみ呼び出しが発生する。", "Responses API에서 선택적으로 사용하는 도구입니다. 실제로 검색한 경우에 호출 수를 기록합니다."],
  web_membership: ["Responses API 内部可选工具，只有实际搜索时才产生调用。", "Optional Responses API tool; a call exists only when the model searches.", "Responses API 内の任意ツール。モデルが実際に検索した場合のみ呼び出しが発生する。", "Responses API에서 선택적으로 사용하는 도구입니다. 실제로 검색한 경우에 호출 수를 기록합니다."],
};
const order = ["load_batch_context", "organization_rules", "organization_light_batch", "person_rules", "person_light_batch", "prepare_cross_check", "normalization_cross_check", "validate_cross_check", "organization_adjudication", "organization_network_research", "affected_person_reassessment", "normalization_deep_research", "finalize_normalization"];
const auxiliary: Array<[string, string, Text]> = [
  ["organization_light_batch", "llm_org", ["有组织候选", "Candidates", "組織候補あり", "조직 후보 있음"]],
  ["person_light_batch", "llm_person", ["有人物候选", "Candidates", "人物候補あり", "인물 후보 있음"]],
  ["normalization_cross_check", "llm_cross", ["存在争议或需核查", "Disputes / review needed", "確認対象あり", "충돌 또는 검증 대상 있음"]],
  ["organization_adjudication", "llm_adjudicate", ["需复核组织", "Review needed", "再確認が必要", "조직 재검증 필요"]],
  ["organization_network_research", "llm_org_net", ["待确认组织", "Uncertain organization", "未確定の組織", "미확정 조직"]],
  ["llm_org_net", "web_org", ["模型按需", "If needed", "必要に応じて", "필요한 경우 모델이 사용"]],
  ["affected_person_reassessment", "llm_reassess", ["受影响人物", "Affected people", "影響を受けた人物", "영향을 받은 인물"]],
  ["normalization_deep_research", "llm_deep", ["身份疑难符合门槛", "Deep-research gate", "詳細調査の条件", "심층 조사 기준 충족"]],
  ["llm_deep", "web_person", ["模型按需", "If needed", "必要に応じて", "필요한 경우 모델이 사용"]],
  ["membership_deep_research", "llm_membership", ["按人研究", "Per-person research", "人物単位の調査", "인물별 조사"]],
  ["llm_membership", "web_membership", ["模型按需", "If needed", "必要に応じて", "필요한 경우 모델이 사용"]],
];
const label = (text: Text, language: GraphLanguage) => {
  if (language === "zh") return text[0];
  if (language === "zh-Hant") return cnToTw(text[0]);
  if (language === "ja") return text[2];
  if (language === "ko") return text[3];
  return text[1];
};
const declaration = (id: string, language: GraphLanguage) => `${id}["${label(byId[id].label, language)}"]`;
const edge = (from: string, to: string, connector = "-->") => `${from} ${connector} ${to}`;

export function graphNode(id: string) { return byId[id]; }
export function graphSummary(id: string) { return summaries[id]; }
export function graphText(text: Text, language: GraphLanguage) { return label(text, language); }
export function buildGraphSource(language: GraphLanguage) {
  const lines = ["flowchart TB", `START(("${label(["开始", "Start", "開始", "시작"], language)}")) --> ${declaration(order[0], language)}`,
    `subgraph NORMALIZATION["${label(["01 · 实体归一化与交叉核查", "01 · Entity normalization and cross-check", "01 · エンティティ同定と横断検証", "01 · 인물·조직 정규화 및 교차 검증"], language)}"]`, "direction TB"];
  for (let i = 1; i < order.length; i++) lines.push(edge(order[i - 1], declaration(order[i], language)));
  lines.push(`prepare_cross_check -. "${label(["无争议规则直通", "Zero-dispute fast path", "矛盾なし直行", "규칙으로 확정"], language)}" .-> finalize_normalization`);
  for (const [from, to, text] of auxiliary.slice(0, 9)) lines.push(`${from} -. "${label(text, language)}" .-> ${declaration(to, language)}`);
  lines.push("end", `subgraph MEMBERSHIP["${label(["02 · 履历治理", "02 · Affiliation governance", "02 · 所属履歴の管理", "02 · 소속 이력 관리"], language)}"]`, "direction TB", declaration("govern_membership", language));
  lines.push(declaration("resolve_membership_organizations", language),
    `MEMBERSHIP_ONLY(("${label(["Membership 单独运行", "Standalone Membership", "所属履歴の単独実行", "소속 이력 단독 실행"], language)}")) --> resolve_membership_organizations`,
    "resolve_membership_organizations --> prepare_membership_context");
  const membershipOrder = ["prepare_membership_context", "membership_deduplication", "membership_rules", "membership_timeline", "collect_membership_conflicts", "membership_deep_research", "validate_membership_decisions", "finalize_membership"];
  for (const id of membershipOrder) lines.push(declaration(id, language));
  for (const id of ["member_dedup", "member_source", "member_window", "member_conflict", "member_result"]) lines.push(declaration(id, language));
  lines.push("govern_membership --> prepare_membership_context", "prepare_membership_context --> membership_deduplication", "membership_deduplication --> membership_rules", "membership_rules --> membership_timeline", "membership_timeline --> collect_membership_conflicts",
    `collect_membership_conflicts -. "${label(["有实质冲突", "Conflicts found", "実質的な矛盾あり", "실질적 충돌 있음"], language)}" .-> membership_deep_research`,
    `collect_membership_conflicts -. "${label(["无冲突", "No conflicts", "矛盾なし", "충돌 없음"], language)}" .-> finalize_membership`,
    "membership_deep_research --> validate_membership_decisions", "validate_membership_decisions --> finalize_membership",
    "membership_deduplication -.-> member_dedup", "membership_rules -.-> member_source", "membership_timeline -.-> member_window", "collect_membership_conflicts -.-> member_conflict", "finalize_membership -.-> member_result");
  for (const [from, to, text] of auxiliary.slice(9)) lines.push(`${from} -. "${label(text, language)}" .-> ${declaration(to, language)}`);
  lines.push("end", `subgraph FACTS["${label(["03 · 个人事实治理", "03 · Person fact governance", "03 · 人物情報の管理", "03 · 인물 정보 관리"], language)}"]`, "direction TB", declaration("verify_person_facts", language));
  lines.push(`PERSON_FACTS_ONLY(("${label(["个人事实单独运行", "Standalone Person Facts", "人物情報の単独実行", "인물 정보 단독 실행"], language)}")) --> compare_person_facts`);
  for (const id of ["compare_person_facts", "fact_birth_date", "fact_hometown", "fact_registration", "fact_pb", "collect_person_fact_conflicts", "validate_person_fact_decisions", "fact_result"]) lines.push(declaration(id, language));
  lines.push("verify_person_facts --> compare_person_facts", "compare_person_facts -.-> fact_birth_date", "compare_person_facts -.-> fact_hometown", "compare_person_facts -.-> fact_registration", "compare_person_facts -.-> fact_pb", "compare_person_facts --> collect_person_fact_conflicts", "collect_person_fact_conflicts --> validate_person_fact_decisions", "validate_person_fact_decisions --> fact_result", "end");
  lines.push(`finalize_normalization -. "${label(["有履历、确认组织或既有履历", "Affiliation input or history", "所属情報または既存履歴あり", "소속 정보, 확인된 조직 또는 기존 이력 있음"], language)}" .-> govern_membership`,
    `finalize_normalization -. "${label(["出生日期 / 籍贯 / 登录陆协 / PB", "Birth date / hometown / association / PB", "生年月日／出身地／登録陸協／PB", "생년월일 / 출신지 / 등록 육상협회 / 개인 최고 기록"], language)}" .-> verify_person_facts`,
    `finalize_normalization -. "${label(["无需下游治理", "No downstream work", "後続処理なし", "후속 처리 없음"], language)}" .-> ${declaration("aggregate_governance_result", language)}`,
    `finalize_membership -. "${label(["还有个人事实待核查", "Person facts remain", "人物情報の確認あり", "검증할 인물 정보 있음"], language)}" .-> verify_person_facts`,
    `finalize_membership -. "${label(["无需个人事实核查", "No fact check", "人物情報の確認なし", "인물 정보 검증 불필요"], language)}" .-> aggregate_governance_result`, "validate_person_fact_decisions --> aggregate_governance_result",
    "aggregate_governance_result --> business_writer", `business_writer --> END(("${label(["结束", "End", "終了", "종료"], language)}"))`);
  const classes: Record<Kind, string> = { graph: "fill:#e5f1f5,stroke:#5790a5,color:#244f60", child: "fill:#eee5ee,stroke:#967096,color:#63485f", internal: "fill:#fff8ed,stroke:#bd914b,color:#6d512b,stroke-dasharray:4 3", llm: "fill:#e5eef8,stroke:#427eae,color:#214b70,stroke-dasharray:4 3", web: "fill:#fff0e6,stroke:#cf8152,color:#7d472d,stroke-dasharray:4 3", result: "fill:#e7f0e3,stroke:#5b835e,color:#36523a" };
  for (const [kind, style] of Object.entries(classes)) lines.push(`classDef ${kind === "graph" ? "graphNode" : kind} ${style},stroke-width:1.5px;`);
  for (const node of nodes) lines.push(`class ${node.id} ${node.kind === "graph" ? "graphNode" : node.kind};`);
  lines.push("style NORMALIZATION fill:#f8faf9,stroke:#d4e1dc,color:#3f6055", "style MEMBERSHIP fill:#fbf8fb,stroke:#e2d5e1,color:#6f5670", "style FACTS fill:#fafaf6,stroke:#e0dfcf,color:#6c6b42");
  return lines.join("\n");
}
