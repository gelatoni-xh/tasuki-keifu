import "server-only";
import postgres from "postgres";
import { sanitizeAgentMetrics, sanitizeTaskSummary } from "@/lib/observability-sanitize";

type Json = Record<string, unknown>;
export type GovernanceOverview = {
  source: "configured" | "missing" | "error";
  tasks: Array<{
    id: string;
    mode: string;
    status: string;
    errorMessage: string | null;
    createdAt: string;
    completedAt: string | null;
    summary: Json | null;
  }>;
  selectedTaskId: string | null;
  batches: Array<{
    id: string;
    unitType: string;
    unitKey: string;
    sequence: number;
    status: string;
    summary: Json | null;
    currentNode: string | null;
    attemptNo: number | null;
    attemptStatus: string | null;
    attemptError: string | null;
  }>;
  agents: Array<{
    id: string;
    batchId: string;
    agentKey: string;
    agentVersion: string;
    status: string;
    metrics: Json | null;
  }>;
  findings: Array<{
    id: string;
    batchId: string;
    unitType: string;
    unitKey: string;
    findingCode: string;
    subjectRef: string;
    severity: string;
    resolutionStatus: string;
    reason: string;
    evidence: Array<{ url?: string; quote?: string; sourceKey?: string; sourceId?: string }>;
  }>;
  notifications: Array<{
    id: string;
    batchId: string | null;
    kind: string;
    status: string;
    attemptCount: number;
    sentAt: string | null;
    errorMessage: string | null;
  }>;
  changes: Array<{
    id: string;
    batchId: string;
    operation: string;
    entityRef: string;
    status: string;
    businessAuditRef: string | null;
    reason: string | null;
    diff: { before: unknown; after: unknown } | null;
  }>;
};
let db: ReturnType<typeof postgres> | null = null;
export async function getObservabilityOverview(
  taskId?: string,
  includePrivateDetails = false,
): Promise<GovernanceOverview> {
  const empty: GovernanceOverview = {
    source: "missing",
    tasks: [],
    selectedTaskId: null,
    batches: [],
    agents: [],
    findings: [],
    changes: [],
    notifications: [],
  };
  const url = process.env.TASUKI_GOVERNANCE_READ_DATABASE_URL?.trim();
  if (!url) return empty;
  if (!db)
    db = postgres(url, {
      max: 2,
      idle_timeout: 20,
      connect_timeout: 5,
      prepare: false,
      connection: { application_name: "tasuki-keifu-governance-readonly" },
    });
  try {
    // Explicit projection: never expose inputManifest, payload references, prompt/state, or patches.
    const rawTasks = await db<
      GovernanceOverview["tasks"]
    >`SELECT id,mode,status,"errorMessage","createdAt","completedAt",summary FROM governance."EventImportTask" ORDER BY "createdAt" DESC LIMIT 20`;
    const selected =
      taskId && /^[0-9a-f-]{36}$/i.test(taskId) ? taskId : rawTasks[0]?.id;
    const redactTask = (task: GovernanceOverview["tasks"][number]) => ({
      ...task,
      errorMessage: includePrivateDetails ? task.errorMessage : null,
      summary: sanitizeTaskSummary(task.summary, includePrivateDetails),
    });
    if (!selected)
      return { ...empty, source: "configured", tasks: rawTasks.map(redactTask) };
    // A linked historical task (for example a manually corrected dry run) may
    // fall outside the recent list. Keep its summary visible with its batches.
    if (!rawTasks.some(task => task.id === selected)) {
      const historical = await db<GovernanceOverview["tasks"]>`SELECT id,mode,status,"errorMessage","createdAt","completedAt",summary FROM governance."EventImportTask" WHERE id=${selected}`;
      rawTasks.push(...historical);
    }
    const tasks = rawTasks.map(redactTask);
    const [rawBatches, rawAgents, findings, changes, notifications] =
      await Promise.all([
        db<
          GovernanceOverview["batches"]
        >`SELECT b.id,b."unitType",b."unitKey",b.sequence,b.status,b.summary,
            la.metrics->>'currentNode' AS "currentNode",
            la."attemptNo",
            la.status AS "attemptStatus",
            la."errorMessage" AS "attemptError"
          FROM governance."GovernanceBatch" b
          LEFT JOIN LATERAL (
            SELECT a.metrics,a."attemptNo",a.status,a."errorMessage"
            FROM governance."BatchAttempt" a
            WHERE a."batchId"=b.id
            ORDER BY a."attemptNo" DESC
            LIMIT 1
          ) la ON true
          WHERE b."eventTaskId"=${selected}
          ORDER BY b.sequence
          LIMIT 300`,
        db<
          GovernanceOverview["agents"]
        >`SELECT a.id,t."batchId",a."agentKey",a."agentVersion",a.status,a.metrics
          FROM governance."AgentExecution" a
          JOIN (
            SELECT DISTINCT ON (ba."batchId") ba.id, ba."batchId"
            FROM governance."BatchAttempt" ba
            JOIN governance."GovernanceBatch" gb ON gb.id=ba."batchId"
            WHERE gb."eventTaskId"=${selected}
            ORDER BY ba."batchId", ba."attemptNo" DESC
          ) t ON t.id=a."batchAttemptId"
          ORDER BY a."startedAt" ASC
          LIMIT 300`,
        includePrivateDetails ? db<
          GovernanceOverview["findings"]
        >`SELECT f.id,f."batchId",b."unitType",b."unitKey",f."findingCode",f."subjectRef",f.severity,f."resolutionStatus",f.reason,COALESCE(f."detailsAndEvidence"->'evidence','[]'::jsonb) AS evidence FROM governance."GovernanceFinding" f JOIN governance."GovernanceBatch" b ON b.id=f."batchId" WHERE b."eventTaskId"=${selected} ORDER BY (f."resolutionStatus"='unresolved') DESC,f."createdAt" DESC LIMIT 100` : Promise.resolve([]),
        includePrivateDetails ? db<
          GovernanceOverview["changes"]
        >`SELECT c.id,c."batchId",c.operation,c."entityRef",c.status,c."businessAuditRef",c."patchAndEvidence"->>'reason' AS reason,c."patchAndEvidence"->'appliedDiff' AS diff FROM governance."GovernanceChange" c JOIN governance."GovernanceBatch" b ON b.id=c."batchId" WHERE b."eventTaskId"=${selected} ORDER BY c."createdAt" DESC LIMIT 100` : Promise.resolve([]),
        includePrivateDetails ? db<
          GovernanceOverview["notifications"]
        >`SELECT n.id,n."batchId",n.kind,n.status,n."attemptCount",n."sentAt",n."errorMessage" FROM governance."NotificationDelivery" n LEFT JOIN governance."GovernanceBatch" b ON b.id=n."batchId" WHERE n."eventTaskId"=${selected} OR b."eventTaskId"=${selected} ORDER BY n."createdAt" DESC LIMIT 100` : Promise.resolve([]),
      ]);
    const batches = rawBatches.map((batch) => ({
      ...batch,
      attemptError: includePrivateDetails ? batch.attemptError : null,
    }));
    const agents = rawAgents.map((agent) => ({
      ...agent,
      metrics: sanitizeAgentMetrics(agent.metrics, includePrivateDetails),
    }));
    return {
      source: "configured",
      tasks,
      selectedTaskId: selected,
      batches,
      agents,
      findings,
      changes,
      notifications,
    };
  } catch {
    return { ...empty, source: "error" };
  }
}
