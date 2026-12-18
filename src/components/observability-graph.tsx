"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";
import { buildGraphSource, graphNode, graphSummary, graphText, type GraphLanguage } from "@/lib/observability-graph";

const copy = {
  zh: { graph: "真实 Graph 节点", child: "编译子 Graph", rule: "内部规则", result: "拟议结果", llm: "LLM 请求", web: "Web Search 工具", flow: "编排顺序", conditional: "条件 / 内部调用", membership: "履历治理", facts: "个人事实", zoomIn: "放大", zoomOut: "缩小", fullscreen: "全屏查看", exitFullscreen: "退出全屏", trigger: "触发条件", checks: "规则与核查项", outcomes: "可能结果", note: "完整批次按归一化 → Membership → 个人事实 → 汇总 → Writer 顺序执行；Membership 和个人事实也可独立运行。Membership 单跑先补齐未映射的关系目标组织，保留已确认人物身份。虚线展示条件或节点内部逻辑；Graph 只生成计划，Writer 才正式写入业务数据。", error: "图暂时无法显示。" },
  "zh-Hant": { graph: "真實 Graph 節點", child: "編譯子 Graph", rule: "內部規則", result: "擬議結果", llm: "LLM 請求", web: "Web Search 工具", flow: "編排順序", conditional: "條件 / 內部呼叫", membership: "履歷治理", facts: "個人事實", zoomIn: "放大", zoomOut: "縮小", fullscreen: "全螢幕檢視", exitFullscreen: "退出全螢幕", trigger: "觸發條件", checks: "規則與核查項", outcomes: "可能結果", note: "完整批次按歸一化 → Membership → 個人事實 → 彙總 → Writer 順序執行；Membership 與個人事實亦可獨立運行。Membership 單跑先補齊未映射的關係目標組織，保留已確認人物身分。虛線展示條件或節點內部邏輯；Graph 只生成計畫，Writer 才正式寫入業務資料。", error: "圖表暫時無法顯示。" },
  en: { graph: "Graph node", child: "Compiled child Graph", rule: "Internal rule", result: "Proposed result", llm: "LLM request", web: "Web Search tool", flow: "Execution order", conditional: "Condition / internal call", membership: "Affiliations", facts: "Person facts", zoomIn: "Zoom in", zoomOut: "Zoom out", fullscreen: "Full screen", exitFullscreen: "Exit full screen", trigger: "When it runs", checks: "Rules and checks", outcomes: "Possible outcomes", note: "A full batch runs in order: normalization → Membership → person facts → aggregation → Writer. Membership and person-facts Graphs can also run independently. Standalone Membership first resolves unmapped affiliation organizations while preserving confirmed person identities. Dashed lines show conditions or internal logic; Graphs produce plans and the Writer is the only business-data writer.", error: "The graph is temporarily unavailable." },
  ja: { graph: "Graph ノード", child: "コンパイル済みサブ Graph", rule: "内部ルール", result: "変更案", llm: "LLM リクエスト", web: "Web Search ツール", flow: "実行順序", conditional: "条件／内部呼び出し", membership: "所属履歴", facts: "人物情報", zoomIn: "拡大", zoomOut: "縮小", fullscreen: "全画面表示", exitFullscreen: "全画面を終了", trigger: "実行条件", checks: "ルールと確認項目", outcomes: "考えられる結果", note: "完全なバッチは同定処理 → 所属履歴 → 人物情報 → 集約 → Writer の順に実行します。所属履歴と人物情報の Graph は単独実行もできます。所属履歴の単独実行では人物同定を保持し、未対応の所属先組織を先に補完します。破線は条件または内部処理を示し、業務データへ書き込むのは Writer だけです。", error: "現在グラフを表示できません。" },
  ko: { graph: "Graph 노드", child: "컴파일된 하위 Graph", rule: "내부 규칙", result: "변경안", llm: "LLM 요청", web: "Web Search 도구", flow: "실행 순서", conditional: "조건 / 내부 호출", membership: "소속 이력", facts: "인물 정보", zoomIn: "확대", zoomOut: "축소", fullscreen: "전체 화면", exitFullscreen: "전체 화면 종료", trigger: "실행 조건", checks: "규칙 및 검증 항목", outcomes: "예상 결과", note: "전체 배치는 정규화 → 소속 이력 → 인물 정보 → 집계 → Writer 순서로 실행됩니다. 소속 이력과 인물 정보 Graph는 단독 실행도 가능합니다. 점선은 조건 또는 내부 로직을 나타내며, 실제 비즈니스 데이터 저장은 Writer만 수행합니다.", error: "현재 그래프를 표시할 수 없습니다." },
} as const;

let renderNumber = 0;
function nodeId(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const id = target.closest("g.node")?.id.match(/-flowchart-(.+)-\d+$/)?.[1];
  return id && graphNode(id) ? id : null;
}

export function ObservabilityGraph({ language }: { language: GraphLanguage }) {
  const text = copy[language];
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const diagram = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState("");
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const diagramHtml = useMemo(() => ({ __html: svg }), [svg]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(document.fullscreenElement === section.current);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    import("mermaid").then(async ({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", flowchart: { curve: "basis", nodeSpacing: 30, rankSpacing: 38, padding: 10 }, themeVariables: { fontFamily: "Arial, sans-serif", fontSize: "13px", lineColor: "#84958e" } });
      const result = await mermaid.render(`observability-graph-${language}-${++renderNumber}`, buildGraphSource(language));
      if (!cancelled) { setSvg(result.svg); setError(false); setHovered(null); }
    }).catch((cause) => { console.error("Observability graph render failed", cause); if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [language]);

  useEffect(() => {
    const element = diagram.current?.querySelector("svg");
    if (!element || !canvas.current) return;
    const width = element.viewBox.baseVal.width;
    element.style.width = `${Math.max(1000, width)}px`;
    element.style.height = "auto";
    element.style.maxWidth = "none";
    diagram.current?.querySelectorAll("g.node").forEach((node) => {
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "button");
    });
    const firstNode = diagram.current?.querySelector('g.node[id*="-flowchart-load_batch_context-"]');
    if (firstNode) {
      const nodeBox = firstNode.getBoundingClientRect();
      const canvasBox = canvas.current.getBoundingClientRect();
      canvas.current.scrollLeft += nodeBox.left + nodeBox.width / 2 - canvasBox.left - canvasBox.width / 2;
    }
  }, [svg]);

  const jump = (id: string) => {
    const node = Array.from(diagram.current?.querySelectorAll("g.node") ?? []).find((item) => item.id.includes(`-flowchart-${id}-`));
    node?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  };
  const details = hovered ? graphNode(hovered) : null;
  const alias = hovered && ({ organization_light_batch: "llm_org", person_light_batch: "llm_person", normalization_cross_check: "llm_cross", organization_adjudication: "llm_adjudicate", organization_network_research: "llm_org_net", affected_person_reassessment: "llm_reassess", normalization_deep_research: "llm_deep", membership_deep_research: "llm_membership" } as Record<string, string>)[hovered];
  const inspection = alias ? graphNode(alias) : details;
  const sections = inspection ? [
    [text.trigger, inspection.trigger ? [inspection.trigger] : []],
    [text.checks, inspection.checks ?? []],
    [text.outcomes, inspection.outcomes ?? []],
  ] as const : [];
  const info = details && (
    <>
      <h3 className="text-base font-semibold text-[#243c33]">{graphText(details.label, language)}</h3>
      <code className="mt-1 block break-all text-[11px] text-[#66756f]">{details.id}</code>
      {graphSummary(details.id) && <p className="mt-2 text-xs leading-relaxed text-[#40534b]">{graphText(graphSummary(details.id), language)}</p>}
      {sections.map(([heading, items]) => items.length > 0 && <section key={heading} className="mt-3">
        <h4 className="text-[11px] font-semibold text-[#477264]">{heading}</h4>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#40534b]">{items.map((item, index) => <li key={index}>{graphText(item, language)}</li>)}</ul>
      </section>)}
    </>
  );

  const toggleFullscreen = async () => {
    if (document.fullscreenElement === section.current) await document.exitFullscreen();
    else await section.current?.requestFullscreen();
  };

  return <section ref={section} className={isFullscreen ? "fixed inset-0 z-50 flex flex-col gap-3 overflow-hidden bg-[#f7f8fa] p-4" : "space-y-3"} aria-label={text.graph}>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52635b]">
      <span><i className="mr-1 inline-block size-3 border border-[#5790a5] bg-[#e5f1f5]" />{text.graph}</span>
      <span><i className="mr-1 inline-block size-3 border border-[#967096] bg-[#eee5ee]" />{text.child}</span>
      <span><i className="mr-1 inline-block size-3 border border-dashed border-[#bd914b] bg-[#fff8ed]" />{text.rule}</span>
      <span><i className="mr-1 inline-block size-3 border border-[#5b835e] bg-[#e7f0e3]" />{text.result}</span>
      <span><i className="mr-1 inline-block size-3 border border-dashed border-[#427eae] bg-[#e5eef8]" />{text.llm}</span>
      <span><i className="mr-1 inline-block size-3 border border-dashed border-[#cf8152] bg-[#fff0e6]" />{text.web}</span>
      <span><i className="mr-1 inline-block w-5 border-t-2 border-[#84958e] align-middle" />{text.flow}</span>
      <span><i className="mr-1 inline-block w-5 border-t-2 border-dashed border-[#9e7798] align-middle" />{text.conditional}</span>
      <div className="ml-auto flex items-center gap-1">
        <button type="button" onClick={() => jump("govern_membership")} className="border border-line bg-white px-2 py-1 hover:bg-[#edf4f0]">{text.membership}</button>
        <button type="button" onClick={() => jump("verify_person_facts")} className="border border-line bg-white px-2 py-1 hover:bg-[#edf4f0]">{text.facts}</button>
        <button type="button" aria-label={text.zoomOut} title={text.zoomOut} onClick={() => setZoom((value) => Math.max(.6, value - .15))} className="border border-line bg-white p-1.5 hover:bg-[#edf4f0]"><ZoomOut size={16} /></button>
        <button type="button" aria-label={isFullscreen ? text.exitFullscreen : text.fullscreen} title={isFullscreen ? text.exitFullscreen : text.fullscreen} onClick={toggleFullscreen} className="border border-line bg-white p-1.5 hover:bg-[#edf4f0]">{isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}</button>
        <button type="button" aria-label={text.zoomIn} title={text.zoomIn} onClick={() => setZoom((value) => Math.min(1.6, value + .15))} className="border border-line bg-white p-1.5 hover:bg-[#edf4f0]"><ZoomIn size={16} /></button>
      </div>
    </div>
    <div ref={canvas} className={`${isFullscreen ? "min-h-0 flex-1" : "h-[65vh] min-h-[440px] lg:h-[78vh]"} overflow-auto border border-line bg-white`} onPointerMove={(event) => { if (event.pointerType !== "mouse") return; const id = nodeId(event.target); setHovered(id); setPointer({ x: event.clientX, y: event.clientY }); }} onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(null); }} onClick={(event) => { const id = nodeId(event.target); setHovered(id); setPointer({ x: event.clientX, y: event.clientY }); }} onFocusCapture={(event) => { const id = nodeId(event.target); if (!id) return; const box = (event.target as Element).getBoundingClientRect(); setHovered(id); setPointer({ x: box.right, y: box.top }); }} onBlurCapture={() => setHovered(null)}>
        {error ? <p className="p-6 text-sm">{text.error}</p> : <div ref={diagram} className="w-max min-w-full p-6" style={{ zoom }} dangerouslySetInnerHTML={diagramHtml} />}
    </div>
    <p className="text-xs leading-relaxed text-[#65746d]">{text.note}</p>
    {hovered && <div className="pointer-events-none fixed z-50 max-h-[65vh] w-[min(390px,calc(100vw-24px))] overflow-auto border border-[#afc8be] border-t-[3px] border-t-[#477264] bg-white p-4 shadow-xl" style={{ left: Math.max(12, Math.min(pointer.x + 14, typeof window === "undefined" ? 12 : window.innerWidth - 402)), top: Math.max(12, Math.min(pointer.y + 14, typeof window === "undefined" ? 12 : window.innerHeight - 400)) }} aria-hidden="true">{info}</div>}
  </section>;
}
