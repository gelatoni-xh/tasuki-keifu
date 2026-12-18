import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { PageShell } from "@/components/page-shell";
import { ObservabilityGraph } from "@/components/observability-graph";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getObservabilityOverview } from "@/lib/observability";
import { OBSERVABILITY_COOKIE, verifySessionToken } from "@/lib/observability-auth";
import { observabilityText } from "@/lib/observability-copy";
import type { GraphLanguage } from "@/lib/observability-graph";

export const dynamic = "force-dynamic";
interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ task?: string; view?: string }>;
}
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const language: GraphLanguage = isLocale(locale) ? locale : "en";
  return {
    title: observabilityText(language, "数据治理观测", "Data governance"),
    robots: { index: false, follow: false },
  };
}
function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="border border-line px-2 py-1 font-mono text-xs">
      {children}
    </span>
  );
}
const records = (value: unknown): Record<string, unknown>[] => Array.isArray(value)
  ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object") : [];
const number = (v: unknown) => Number(v ?? 0).toLocaleString();
const metric = (v: unknown, suffix = "") =>
  v === null || v === undefined ? "—" : `${number(v)}${suffix}`;
export default async function ObservabilityPage({
  params,
  searchParams,
}: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const language: GraphLanguage = locale;
  const t = (zh: string, en: string) => observabilityText(language, zh, en);
  const query = await searchParams;
  const detailView = query.view === "details";
  const signedIn = verifySessionToken((await cookies()).get(OBSERVABILITY_COOKIE)?.value);
  const statusLabel = (value: string) => ({
    queued: t("排队中", "Queued"),
    running: t("运行中", "Running"),
    completed: t("已完成", "Completed"),
    completed_with_unresolved: t("已完成（有未解决）", "Completed with unresolved"),
    failed: t("失败", "Failed"),
    partial: t("部分完成", "Partial"),
    succeeded: t("已成功", "Succeeded"),
    skipped: t("已跳过", "Skipped"),
    planned: t("已计划", "Planned"),
    applied: t("已应用", "Applied"),
    superseded: t("已替代", "Superseded"),
    pending: t("待发送", "Pending"),
    sending: t("发送中", "Sending"),
    sent: t("已发送", "Sent"),
  }[value] ?? value);
  const modeLabel = (value: string) => ({
    dry_run: t("试运行", "Dry run"),
    apply: t("执行修复", "Apply changes"),
  }[value] ?? value);
  const operationLabel = (value: string) => ({
    create: t("新增", "Create"),
    update: t("更新", "Update"),
    delete: t("删除", "Delete"),
    create_organization: t("新建组织", "Create organization"),
    create_person: t("新建人物", "Create person"),
    source_mapping: t("来源映射", "Source mapping"),
    name_variant: t("名称变体", "Name variant"),
    membership: t("更新履历", "Upsert affiliation"),
    delete_membership: t("删除重复履历", "Delete duplicate affiliation"),
    person_fact: t("更新个人事实", "Update person fact"),
    personal_best: t("更新 PB", "Update PB"),
    race_result: t("写入比赛成绩", "Upsert race result"),
    team_result: t("写入队伍成绩", "Upsert team result"),
    merge_person: t("合并人物", "Merge person"),
    merge_organization: t("合并组织", "Merge organization"),
    split_person: t("拆分人物", "Split person"),
  }[value] ?? value);
  const resolutionLabel = (value: string) => ({
    unresolved: t("未解决", "Unresolved"),
    resolved: t("已解决", "Resolved"),
    ignored: t("已忽略", "Ignored"),
    informational: t("提示信息", "Informational"),
    skipped: t("已跳过", "Skipped"),
  }[value] ?? value);
  const severityLabel = (value: string) => ({
    serious: t("严重", "Serious"),
    warning: t("警告", "Warning"),
    info: t("提示", "Info"),
  }[value] ?? value);
  const findingCodeLabel = (value: string) => ({
    mapping_conflict: t("关联冲突", "Mapping conflict"),
    person_fact_conflict: t("个人事实冲突", "Person fact conflict"),
    insufficient_evidence: t("证据不足", "Insufficient evidence"),
    identity_unresolved: t("身份未确定", "Identity unresolved"),
    membership_conflict: t("履历冲突", "Affiliation conflict"),
    membership_unresolved: t("履历未确定", "Affiliation unresolved"),
    membership_organization_unresolved: t("履历组织未确定", "Affiliation organization unresolved"),
    circular_evidence: t("循环证据", "Circular evidence"),
    organization_variant: t("组织变体待核查", "Organization variant"),
    organization_duplicate_candidates: t("存量组织重复候选", "Duplicate stored organizations"),
    research_budget_exhausted: t("研究预算耗尽", "Research budget exhausted"),
  }[value] ?? value);
  const data = detailView ? await getObservabilityOverview(query.task, signedIn) : null;
  const current = data?.tasks.find((task) => task.id === data.selectedTaskId);
  const manualCorrection = current?.summary?.manualCorrection as Record<string, unknown> | undefined;
  const metrics = current?.summary?.observability as
    | Record<string, unknown>
    | undefined;
  const modelUsage = Array.isArray(metrics?.modelUsage)
    ? metrics.modelUsage.filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      )
    : [];
  return (
    <PageShell locale={locale} path="/observability">
          <section className="space-y-8">
      <header className="border-b border-line pb-6">
        <p className="page-kicker">{getDictionary(locale).social.siteName}</p>
        <h1 className="page-title">{t("数据治理观测", "Data governance")}</h1>
        <p className="page-description">
          {t(
            "按赛事、区组和 Agent 追踪导入、修复与未解决事项。",
            "Follow event imports, batch corrections and unresolved issues.",
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Link href={`/${locale}`} className="text-slate-600 transition hover:text-[#0c1117]">
            {t("返回首页", "Home")}
          </Link>
          <span className="text-slate-300" aria-hidden="true">/</span>
          {signedIn ? <form action="/api/auth/logout" method="post">
            <button className="text-slate-600 transition hover:text-[#0c1117]" type="submit">{t("退出登录", "Sign out")}</button>
          </form> : <Link href={`/login?next=${encodeURIComponent(`/${locale}/observability?view=details`)}`} className="text-slate-600 transition hover:text-[#0c1117]">{t("登录查看治理问题与依据", "Sign in for findings and evidence")}</Link>}
        </div>
      </header>
      <nav className="flex gap-6 border-b border-line text-sm" aria-label={t("数据治理观测", "Data governance")}>
        <Link href={`/${locale}/observability`} aria-current={!detailView ? "page" : undefined} className={`border-b-2 pb-3 font-medium ${!detailView ? "border-[#0c1117] text-[#0c1117]" : "border-transparent text-slate-600 hover:text-[#0c1117]"}`}>{language === "zh" ? "治理流程图" : language === "zh-Hant" ? "治理流程圖" : language === "ja" ? "ガバナンスのフロー図" : language === "ko" ? "거버넌스 흐름도" : "Governance graph"}</Link>
        <Link href={`/${locale}/observability?view=details${query.task ? `&task=${encodeURIComponent(query.task)}` : ""}`} aria-current={detailView ? "page" : undefined} className={`border-b-2 pb-3 font-medium ${detailView ? "border-[#0c1117] text-[#0c1117]" : "border-transparent text-slate-600 hover:text-[#0c1117]"}`}>{language === "zh" ? "治理详情" : language === "zh-Hant" ? "治理詳情" : language === "ja" ? "ガバナンスの詳細" : language === "ko" ? "거버넌스 상세" : "Governance details"}</Link>
      </nav>
      {!detailView ? <ObservabilityGraph language={language} /> : data && <>
      {data.source !== "configured" && (
        <p className="panel">
          {data.source === "missing"
            ? t(
                "尚未配置治理只读数据连接。",
                "Governance read connection is not configured.",
              )
            : t(
                "暂时无法读取治理数据。",
                "Governance data is temporarily unavailable.",
              )}
        </p>
      )}
      <nav
        className="flex flex-wrap gap-3"
        aria-label={t("赛事任务", "Event tasks")}
      >
        {data.tasks.map((task) => (
          <Link
            key={task.id}
            href={`/${locale}/observability?view=details&task=${task.id}`}
            className={`border px-3 py-2 text-xs ${task.id === data.selectedTaskId ? "border-ink bg-slate-100" : "border-line"}`}
          >
            <span className="font-mono">{task.id.slice(0, 8)}</span> ·{" "}
            {statusLabel(task.status)} · {modeLabel(task.mode)}
          </Link>
        ))}
      </nav>
      {current && (
        <div className="panel space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge>{statusLabel(current.status)}</Badge>
            <Badge>{modeLabel(current.mode)}</Badge>
          </div>
          <p className="break-all font-mono text-xs">{current.id}</p>
          {signedIn && current.errorMessage && (
            <p className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
              {t("失败原因", "Failure reason")}: {current.errorMessage}
            </p>
          )}
          {current.mode === "dry_run" && <p className="text-sm text-slate-600">{t("试运行只生成计划，不写入业务数据；下方统计保留该次运行的历史结果。", "A dry run produces plans without writing business data. The figures below preserve that run's historical results.")}</p>}
          <p>
            {t("导入", "Imported")} {number(current.summary?.importedRows)} ·{" "}
            {t("修复", "Repairs")} {number(current.summary?.repairs)} ·{" "}
            {t("计划修复", "Planned repairs")}{" "}
            {number(current.summary?.plannedRepairs)} · {t("未解决项", "Unresolved")}{" "}
            {number(current.summary?.unresolved)}
          </p>
          {manualCorrection && <section className="space-y-2 border-t border-line pt-3 text-sm">
            <h2 className="font-semibold">{t("后续人工修复（独立于 Graph 运行）", "Subsequent manual correction (separate from Graph execution)")}</h2>
            <p>{t("人工核验行数", "Manually reviewed rows")} {number(manualCorrection.reviewedRows)} · {t("新增学校履历", "School affiliations added")} {number(manualCorrection.membershipsAdded)} · {t("补充或恢复时间的履历", "Affiliations with dates filled or restored")} {number(manualCorrection.membershipDatesUpdated)} · {t("其中恢复被清空的推算日期", "Including restored inferred dates")} {number(manualCorrection.restoredInferredDates)}</p>
            <p>{t("人工处理后剩余学校冲突", "School conflicts remaining after manual review")} {number(manualCorrection.remainingSchoolConflicts)} · {String(manualCorrection.performedAt ?? "")}</p>
            <p className="text-slate-600">{t("未重新执行 Agent；原运行状态、计划数量、LLM 调用和成本保持原记录，人工修复不计入 Graph 自动修复。", "The Agent was not rerun. Original status, plans, LLM calls and costs remain unchanged; manual corrections are not counted as Graph repairs.")}</p>
            {signedIn && <p className="break-all font-mono text-xs">{String(manualCorrection.auditBatchId ?? "")}</p>}
          </section>}
          {metrics && (
            <div className="space-y-4 border-t border-line pt-4">
              <div>
                <h2 className="mb-2 text-sm font-semibold">
                  {t("运行性能", "Runtime")}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
                  <div><dt className="text-slate-500">{t("赛事耗时", "Event duration")}</dt><dd className="font-mono">{metric(metrics.eventDurationMs, " ms")}</dd></div>
                  <div><dt className="text-slate-500">{t("排队等待", "Queue wait")}</dt><dd className="font-mono">{metric(metrics.queueWaitMs, " ms")}</dd></div>
                  <div><dt className="text-slate-500">{t("尝试 / 重试", "Attempts / retries")}</dt><dd className="font-mono">{metric(metrics.attemptCount)} / {metric(metrics.retryCount)}</dd></div>
                  <div><dt className="text-slate-500">{t("尝试执行耗时", "Attempt time")}</dt><dd className="font-mono">{metric(metrics.attemptDurationMs, " ms")}</dd></div>
                  <div><dt className="text-slate-500">{t("重试耗时", "Retry time")}</dt><dd className="font-mono">{metric(metrics.retryDurationMs, " ms")}</dd></div>
                  <div><dt className="text-slate-500">{t("Agent 执行 / 累计耗时", "Agent runs / total time")}</dt><dd className="font-mono">{metric(metrics.agentExecutions)} / {metric(metrics.agentDurationMs, " ms")}</dd></div>
                  {typeof metrics.codeCommitSha === "string" && metrics.codeCommitSha && (
                    <div><dt className="text-slate-500">{t("代码版本", "Code commit")}</dt><dd className="font-mono">{metrics.codeCommitSha.slice(0, 12)}</dd></div>
                  )}
                </dl>
              </div>
              <div>
                <h2 className="mb-2 text-sm font-semibold">
                  {t("成本与治理效果", "Cost and outcomes")}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
                  <div><dt className="text-slate-500">LLM / {t("网络查询", "Web searches")}</dt><dd className="font-mono">{metric(metrics.llmCalls)} / {metric(metrics.networkCalls)}</dd></div>
                  <div><dt className="text-slate-500">{t("模型 tokens 输入 / 输出", "Tokens · input / output")}</dt><dd className="font-mono">{metric(metrics.inputTokens)} / {metric(metrics.outputTokens)}</dd></div>
                  <div><dt className="text-slate-500">{t("估算费用", "Estimated cost")}</dt><dd className="font-mono">{(metrics.estimatedCostUsd == null || (Number(metrics.llmCalls) > 0 && metrics.costKnown !== true && Number(metrics.estimatedCostUsd) === 0)) ? t("未知", "Unknown") : `$${Number(metrics.estimatedCostUsd).toFixed(6)}`}</dd></div>
                  <div><dt className="text-slate-500">{t("规则判断", "Rule decisions")}</dt><dd className="font-mono">{metric(metrics.ruleDecisions)}</dd></div>
                  <div><dt className="text-slate-500">{t("已解决 / 未解决", "Resolved / unresolved")}</dt><dd className="font-mono">{metric(metrics.resolved)} / {metric(metrics.unresolvedFindings)}</dd></div>
                  <div><dt className="text-slate-500">{t("每导入行成本", "Cost / imported row")}</dt><dd className="font-mono">{metrics.costPerImportedRowUsd == null ? "—" : `$${Number(metrics.costPerImportedRowUsd).toFixed(6)}`}</dd></div>
                  <div><dt className="text-slate-500">{t("每计划行成本", "Cost / planned row")}</dt><dd className="font-mono">{metrics.costPerPlannedRowUsd == null ? "—" : `$${Number(metrics.costPerPlannedRowUsd).toFixed(6)}`}</dd></div>
                </dl>
                {modelUsage.length > 0 && (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-line text-slate-500">
                        <tr><th className="py-2 pr-4">{t("模型", "Model")}</th><th className="py-2 pr-4">{t("调用", "Calls")}</th><th className="py-2 pr-4">{t("输入 tokens", "Input tokens")}</th><th className="py-2">{t("输出 tokens", "Output tokens")}</th></tr>
                      </thead>
                      <tbody>
                        {modelUsage.map((item, index) => (
                          <tr className="border-b border-line last:border-0" key={`${String(item.model)}-${index}`}>
                            <td className="py-2 pr-4 font-mono">{String(item.model ?? "—")}</td><td className="py-2 pr-4 font-mono">{metric(item.calls)}</td><td className="py-2 pr-4 font-mono">{metric(item.inputTokens)}</td><td className="py-2 font-mono">{metric(item.outputTokens)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t("区 / 组", "Batches")}</h2>
        {data.batches.map((batch) => (
          <article key={batch.id} id={batch.id} className="panel space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge>
                {batch.unitType} {batch.unitKey}
              </Badge>
              <Badge>{statusLabel(batch.status)}</Badge>
            </div>
            <p className="text-sm">
              {t("当前节点", "Current node")}:{" "}
              <code>{batch.currentNode ?? "—"}</code>
              {batch.attemptNo != null && (
                <span className="ml-3 text-slate-500">
                  {t("尝试", "Attempt")} #{batch.attemptNo}
                  {batch.attemptStatus ? ` (${statusLabel(batch.attemptStatus)})` : ""}
                </span>
              )}
            </p>
            {signedIn && batch.attemptError && (
              <p className="text-xs text-red-800">
                {t("尝试异常", "Attempt error")}: {batch.attemptError}
              </p>
            )}
            <p className="text-sm">
              {t("导入", "Imported")} {number(batch.summary?.importedRows)} ·{" "}
              {t("修复", "Repairs")} {number(batch.summary?.repairs)} ·{" "}
              {t("计划修复", "Planned repairs")}{" "}
              {number(batch.summary?.plannedRepairs)} · {t("未解决项", "Unresolved")}{" "}
              {number(batch.summary?.unresolved)}
            </p>
            <details>
              <summary className="cursor-pointer text-sm">
                Agent {t("执行记录", "executions")}
              </summary>
              <div className="mt-3 space-y-2">
                {data.agents
                  .filter((a) => a.batchId === batch.id)
                  .map((a) => (
                    <div
                      key={a.id}
                      className="border-t border-line pt-2 text-xs"
                    >
                      <code>{a.agentKey}</code> · {statusLabel(a.status)} · v{a.agentVersion}
                      <p className="mt-1 text-slate-500">
                        LLM {number(a.metrics?.llmCalls)} · {t("网络", "web")}{" "}
                        {number(a.metrics?.networkCalls)} · tokens{" "}
                        {number(
                          Number(a.metrics?.inputTokens ?? 0) +
                            Number(a.metrics?.outputTokens ?? 0),
                        )}{" "}
                        · {number(a.metrics?.durationMs)} ms
                      </p>
                      {a.metrics?.membershipOrganizations != null && (
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-slate-500">
                          <span>{t("关系目标组织", "Affiliation organizations")}</span>
                          {[
                            ["considered", t("待解析", "Considered")],
                            ["matched", t("匹配已有", "Matched existing")],
                            ["created", t("拟新建", "Proposed creates")],
                            ["unresolved", t("组织未决", "Unresolved organizations")],
                          ].map(([key, label]) => <span key={key}>{label}: {metric((a.metrics?.membershipOrganizations as Record<string, unknown>)?.[key])}</span>)}
                        </div>
                      )}
                      {records(a.metrics?.normalizationStages).length > 0 && (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-left">
                            <caption className="text-left font-medium">{t("归一化阶段", "Normalization stages")}</caption>
                            <thead><tr><th>{t("阶段", "Stage")}</th><th>{t("输入", "Input")}</th><th>{t("本阶段解决", "Resolved in stage")}</th><th>{t("剩余", "Remaining")}</th><th>ms</th></tr></thead>
                            <tbody>{records(a.metrics?.normalizationStages).map((stage, i) => (
                              <tr key={i}><td className="pr-3 font-mono">{String(stage.stage)}</td><td>{metric(stage.inputCount)}</td><td>{metric(stage.resolvedCount)}</td><td>{metric(stage.remainingCount)}</td><td>{metric(stage.durationMs)}</td></tr>
                            ))}</tbody>
                          </table>
                          <p className="mt-1 text-slate-500">{t("阶段解决数口径不同，不累加为最终解决人数。", "Stage counts have different scopes; do not sum them as final resolved people.")}</p>
                        </div>
                      )}
                      {a.metrics?.normalizationSummary != null && (
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-slate-500">
                          {[
                            ["crossCheckIssues", t("交叉问题", "Cross-check issues")],
                            ["organizationCorrections", t("组织修正", "Organization corrections")],
                            ["affectedPeople", t("受影响选手", "Affected people")],
                            ["reassessedPeople", t("模型重评选手", "People reassessed by model")],
                            ["affectedPeopleResolved", t("受影响选手最终解决", "Affected people finally resolved")],
                          ].map(([key, label]) => <span key={key}>{label}: {metric((a.metrics?.normalizationSummary as Record<string, unknown> | undefined)?.[key])}</span>)}
                        </div>
                      )}
                      {signedIn && records(a.metrics?.researchCalls).length > 0 && (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-left">
                            <caption className="text-left font-medium">{t("模型物理请求", "Physical model requests")}</caption>
                            <thead><tr><th>{t("类型 / 阶段", "Category / stage")}</th><th>{t("对象数", "Items")}</th><th>Tokens in / out</th><th>ms</th><th>{t("停止原因", "Stop reason")}</th></tr></thead>
                            <tbody>{records(a.metrics?.researchCalls).map((call, i) => (
                              <tr key={i}><td className="pr-3 font-mono">{String(call.category)} / {String(call.stage ?? "—")}</td><td>{metric(call.itemCount)}</td><td>{metric(call.inputTokens)} / {metric(call.outputTokens)}</td><td>{metric(call.durationMs)}</td><td>{String(call.stoppedReason ?? "—")}</td></tr>
                            ))}</tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </details>
          </article>
        ))}
      </section>
      {signedIn && <>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          {t("治理问题与依据", "Findings and evidence")}
        </h2>
        {data.findings.map((f) => (
          <article className="panel space-y-3" key={f.id}>
            <div className="flex flex-wrap gap-2">
              <Badge>{f.unitType} {f.unitKey}</Badge>
              <Badge>{resolutionLabel(f.resolutionStatus)}</Badge>
              <Badge>{severityLabel(f.severity)}</Badge>
              <code className="text-xs">{findingCodeLabel(f.findingCode)}</code>
            </div>
            <p>{f.reason}</p>
            <p className="break-all text-xs text-slate-500">{f.subjectRef}</p>
            {f.evidence.map((e, i) =>
              e.url && /^https?:\/\//.test(e.url) ? (
                <p key={i} className="text-sm">
                  <a
                    href={e.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {e.url}
                  </a>
                  {e.quote && <span> — {e.quote.slice(0, 400)}</span>}
                </p>
              ) : (e.sourceKey || e.quote) ? (
                <p key={i} className="break-all text-xs text-slate-600">
                  {e.sourceKey && <code>{e.sourceKey}</code>}
                  {e.quote && <span>{e.sourceKey ? " — " : ""}{e.quote.slice(0, 400)}</span>}
                </p>
              ) : null,
            )}
          </article>
        ))}
        {!data.findings.length && (
          <p className="text-slate-500">
            {t("暂无治理问题记录。", "No findings recorded.")}
          </p>
        )}
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t("治理变更", "Changes")}</h2>
        {data.changes.map((c) => (
          <article className="panel space-y-2" key={c.id}>
            <div className="flex flex-wrap gap-2">
              <Badge>{statusLabel(c.status)}</Badge>
              <code className="text-xs">{operationLabel(c.operation)}</code>
            </div>
            <p className="text-sm">{c.reason}</p>
            {c.diff && (
              <details>
                <summary className="cursor-pointer text-sm">
                  {t("变更前后", "Before / after")}
                </summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all text-xs">
                  {JSON.stringify(c.diff, null, 2)}
                </pre>
              </details>
            )}
            <p className="break-all font-mono text-xs text-slate-500">
              {c.entityRef}
            </p>
            {c.businessAuditRef && (
              <p className="font-mono text-xs">
                AuditLog: {c.businessAuditRef}
              </p>
            )}
          </article>
        ))}
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          {t("邮件投递", "Mail delivery")}
        </h2>
        {data.notifications.map((n) => (
          <article key={n.id} className="panel space-y-2 text-sm">
            <Badge>{statusLabel(n.status)}</Badge> <code>{n.kind}</code>
            <p>
              {t("尝试次数", "Attempts")}: {n.attemptCount}
              {n.sentAt ? ` · ${n.sentAt}` : ""}
            </p>
            {n.errorMessage && <p>{n.errorMessage}</p>}
          </article>
        ))}
      </section>
      </>}
      <p className="text-xs text-slate-500">
        {t(
          "最近 20 个任务；所选任务最多展示 300 个批次、300 条最新尝试执行与 100 条问题 / 变更。",
          "Latest 20 tasks; up to 300 batches, 300 latest-attempt executions, and 100 findings / changes for the selected task.",
        )}
      </p>
      </>}
          </section>
    </PageShell>
  );
}
