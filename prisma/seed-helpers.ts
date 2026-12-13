import { DataStatus, type EventDiscipline, type PrismaClient } from "@prisma/client";

export function markToMilliseconds(mark: string) {
  const normalized = mark.trim();

  if (!normalized) {
    return null;
  }

  const [timePart, fractionPart] = normalized.split(".");
  const segments = timePart.split(":").map((part) => Number(part));

  if (segments.some((value) => Number.isNaN(value))) {
    return null;
  }

  let milliseconds = 0;
  if (segments.length === 3) {
    milliseconds =
      segments[0] * 60 * 60 * 1000 +
      segments[1] * 60 * 1000 +
      segments[2] * 1000;
  } else if (segments.length === 2) {
    milliseconds = segments[0] * 60 * 1000 + segments[1] * 1000;
  } else if (segments.length === 1) {
    milliseconds = segments[0] * 1000;
  } else {
    return null;
  }

  if (!fractionPart) {
    return milliseconds;
  }

  const fraction = fractionPart.padEnd(3, "0").slice(0, 3);
  const fractionValue = Number(fraction);

  return Number.isNaN(fractionValue) ? milliseconds : milliseconds + fractionValue;
}

function normalizeMarkToCanonical(mark: string | null | undefined) {
  if (!mark) {
    return null;
  }

  const normalized = mark
    .trim()
    .replace(/\s+/g, "")
    .replace(/：/g, ":")
    .replace(/．/g, ".");

  if (!normalized) {
    return null;
  }

  if (/^\d+(?::\d{1,2}){1,2}(?:\.\d+)?$/.test(normalized)) {
    const [timePart, fractionPart] = normalized.split(".");
    const segments = timePart.split(":").map((segment) => Number(segment));

    if (segments.some((segment) => Number.isNaN(segment))) {
      return normalized;
    }

    if (segments.length === 3) {
      const [hours, minutes, seconds] = segments;
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}${fractionPart ? `.${fractionPart}` : ""}`;
    }

    if (segments.length === 2) {
      const [minutes, seconds] = segments;
      return `${minutes}:${String(seconds).padStart(2, "0")}${fractionPart ? `.${fractionPart}` : ""}`;
    }

    return `${segments[0]}${fractionPart ? `.${fractionPart}` : ""}`;
  }

  const jpMatch = normalized.match(/^(?:(\d+)時間)?(?:(\d+)分)?(?:(\d+)秒)?(?:\.(\d+))?$/);
  if (!jpMatch) {
    return normalized;
  }

  const hours = Number(jpMatch[1] ?? 0);
  const minutes = Number(jpMatch[2] ?? 0);
  const seconds = Number(jpMatch[3] ?? 0);
  const fraction = jpMatch[4] ?? null;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}${fraction ? `.${fraction}` : ""}`;
  }

  if (minutes > 0) {
    return `${minutes}:${String(seconds).padStart(2, "0")}${fraction ? `.${fraction}` : ""}`;
  }

  if (seconds > 0) {
    return `${seconds}${fraction ? `.${fraction}` : ""}`;
  }

  return normalized;
}

function resolveSourceRecency(source: {
  publishedOn: Date | null;
  accessedOn: Date | null;
  createdAt: Date;
} | null | undefined) {
  return source?.publishedOn ?? source?.accessedOn ?? source?.createdAt ?? null;
}

export async function upsertPersonalBestSnapshot(prisma: PrismaClient, input: {
  personId: string;
  discipline: EventDiscipline;
  mark: string;
  notes: string;
  sourceId: string;
}) {
  const canonicalMark = normalizeMarkToCanonical(input.mark) ?? input.mark;
  const incomingMarkMillis = markToMilliseconds(canonicalMark);
  const incomingSource = await prisma.source.findUnique({
    where: { id: input.sourceId },
    select: {
      id: true,
      reliability: true,
      publishedOn: true,
      accessedOn: true,
      createdAt: true,
    },
  });
  const existing = await prisma.personalBest.findFirst({
    where: {
      personId: input.personId,
      discipline: input.discipline,
    },
    include: {
      source: {
        select: {
          id: true,
          reliability: true,
          publishedOn: true,
          accessedOn: true,
          createdAt: true,
        },
      },
    },
    orderBy: [{ createdAt: "asc" }],
  });

  if (!existing) {
    await prisma.personalBest.create({
      data: {
        personId: input.personId,
        discipline: input.discipline,
        mark: canonicalMark,
        markMillis: incomingMarkMillis,
        status: DataStatus.pending,
        notes: input.notes,
        sourceId: input.sourceId,
      },
    });
    return;
  }

  const existingMarkMillis = existing.markMillis ?? markToMilliseconds(existing.mark);
  const existingSourceReliability = existing.source?.reliability ?? 0;
  const incomingSourceReliability = incomingSource?.reliability ?? 0;
  const reliabilityDelta = incomingSourceReliability - existingSourceReliability;
  const existingRecency = resolveSourceRecency(existing.source);
  const incomingRecency = resolveSourceRecency(incomingSource);
  const recencyDelta =
    existingRecency && incomingRecency
      ? incomingRecency.getTime() - existingRecency.getTime()
      : 0;
  const isIncomingOlder = recencyDelta < 0;
  const isIncomingFaster =
    incomingMarkMillis !== null &&
    (existingMarkMillis === null || incomingMarkMillis < existingMarkMillis);
  const isIncomingSlower =
    incomingMarkMillis !== null &&
    existingMarkMillis !== null &&
    incomingMarkMillis > existingMarkMillis;

  const shouldReplace =
    isIncomingFaster &&
    (reliabilityDelta > 0 || (reliabilityDelta === 0 && !isIncomingOlder));

  if (!shouldReplace) {
    if (
      (isIncomingSlower && reliabilityDelta > 0) ||
      (isIncomingFaster && (reliabilityDelta < 0 || (reliabilityDelta === 0 && isIncomingOlder)))
    ) {
      await prisma.personalBest.update({
        where: { id: existing.id },
        data: {
          status: DataStatus.conflicting,
          notes: [
            existing.notes,
            `conflict: ${input.notes}`,
            `incoming_reliability=${incomingSourceReliability}`,
            `existing_reliability=${existingSourceReliability}`,
            `incoming_recency=${incomingRecency?.toISOString() ?? "unknown"}`,
            `existing_recency=${existingRecency?.toISOString() ?? "unknown"}`,
          ].filter(Boolean).join(" | "),
        },
      });
    }
    return;
  }

  await prisma.personalBest.update({
    where: { id: existing.id },
    data: {
      mark: canonicalMark,
      markMillis: incomingMarkMillis,
      status: DataStatus.pending,
      notes: input.notes,
      sourceId: input.sourceId,
    },
  });
}
