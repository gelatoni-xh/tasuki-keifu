import fs from "node:fs";
import path from "node:path";
import "dotenv/config";
import type { EventDiscipline } from "@prisma/client";
import { prisma } from "../src/lib/prisma";

type WaRecord = {
  rank: number;
  mark: string;
  markMillis: number;
  athleteName: string;
  yearOfBirth: number | null;
  place: string;
  venue: string;
  achievedOn: string;
  resultScore: number | null;
  waAthleteId: string | null;
  waAthleteUrl: string | null;
};

type WaArchive = {
  source: string;
  capturedAt: string;
  disciplines: Record<string, WaRecord[]>;
};

const WA_ID_TO_PERSON_SLUG: Record<string, string> = {
  "14516746": "watanabe-sota", // WA romanization typo "Shota WATANABE" -> 渡邉奏太 (2026-07-04 Chitose 13:30.89)
  "14886071": "kobayashi-ayumu", // 小林歩 (駒澤大/NTT西日本/SUBARU)
  "15185644": "kato-taisei", // 加藤大誠 (旭化成, 2026-01-25 Osaka Half 1:00:53)
  "14669127": "person-hiramatsu-hospital-7b3f71fe", // 栃木渡
  "14818170": "person-chudenko-42be253c", // 岡原仁志
  "14856630": "tomita-naoki", // WA typo "Naoki YOMITA" -> 冨田直樹 (2026-07-05 Gold Coast 2:09:28)
};

function normRoman(value: string | null | undefined): string[] {
  if (!value) return [];
  const cleaned = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];
  const parts = cleaned.split(" ");
  const variants = new Set<string>([cleaned]);
  if (parts.length === 2) {
    variants.add(`${parts[1]} ${parts[0]}`);
  }
  const simplify = (t: string) =>
    t
      .replace(/ou|oo|oh/g, "o")
      .replace(/uu/g, "u")
      .replace(/sy/g, "sh")
      .replace(/ty/g, "ch")
      .replace(/si/g, "shi")
      .replace(/ti/g, "chi")
      .replace(/tu/g, "tsu")
      .replace(/hu/g, "fu")
      .replace(/zi/g, "ji")
      .replace(/zy/g, "j")
      .replace(/mm/g, "nm")
      .replace(/mb/g, "nb")
      .replace(/mp/g, "np")
      .replace(/l/g, "r");
  for (const v of [...variants]) variants.add(simplify(v));
  return [...variants];
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const syncPb = args.includes("--sync-pb");
  const fileArg = args.find((a) => !a.startsWith("--"));
  const filePath = fileArg
    ? path.resolve(fileArg)
    : path.resolve(process.cwd(), "data/wa-2026-jpn-men-toplists.json");

  const archive = JSON.parse(fs.readFileSync(filePath, "utf8")) as WaArchive;
  const people = await prisma.person.findMany({
    select: {
      id: true,
      slug: true,
      displayNameJa: true,
      displayNameRoman: true,
      displayNameEn: true,
      birthDate: true,
      nameVariants: { select: { value: true } },
    },
  });

  const bySlug = new Map(people.map((p) => [p.slug, p]));
  const romanIndex = new Map<string, (typeof people)[number][]>();
  for (const p of people) {
    const keys = new Set<string>();
    for (const src of [p.displayNameRoman, p.displayNameEn, ...p.nameVariants.map((v) => v.value)]) {
      for (const k of normRoman(src)) keys.add(k);
    }
    for (const k of keys) {
      const list = romanIndex.get(k) ?? [];
      list.push(p);
      romanIndex.set(k, list);
    }
  }

  const planned: Array<{
    seasonYear: number;
    personId: string;
    personSlug: string;
    personNameJa: string;
    discipline: EventDiscipline;
    mark: string;
    markMillis: number;
    achievedOn: Date;
    venue: string | null;
    notes: string | null;
  }> = [];

  const allowedDisciplines: EventDiscipline[] = ["m5000", "m10000", "half_marathon", "marathon"];
  const unmatched: string[] = [];

  for (const disc of allowedDisciplines) {
    const rows = archive.disciplines[disc] ?? [];
    for (const r of rows) {
      let person = r.waAthleteId && WA_ID_TO_PERSON_SLUG[r.waAthleteId]
        ? bySlug.get(WA_ID_TO_PERSON_SLUG[r.waAthleteId]) ?? null
        : null;

      if (!person) {
        const candMap = new Map<string, (typeof people)[number]>();
        for (const k of normRoman(r.athleteName)) {
          for (const c of romanIndex.get(k) ?? []) candMap.set(c.id, c);
        }
        let cands = [...candMap.values()];
        if (cands.length > 1 && r.yearOfBirth) {
          const byYob = cands.filter((c) => c.birthDate && c.birthDate.getUTCFullYear() === r.yearOfBirth);
          if (byYob.length === 1) cands = byYob;
        }
        if (cands.length === 1) {
          person = cands[0];
        }
      }

      if (!person) {
        unmatched.push(`${disc} #${r.rank} ${r.athleteName} (${r.waAthleteId ?? "no-id"})`);
        continue;
      }

      planned.push({
        seasonYear: 2026,
        personId: person.id,
        personSlug: person.slug,
        personNameJa: person.displayNameJa,
        discipline: disc,
        mark: r.mark,
        markMillis: r.markMillis,
        achievedOn: new Date(`${r.achievedOn}T00:00:00.000Z`),
        venue: r.venue || null,
        notes: r.waAthleteId ? `WA:${r.waAthleteId}` : null,
      });
    }
  }

  console.log(`Mode: ${apply ? "APPLY" : "DRY-RUN"} | Matched: ${planned.length} | Unmatched: ${unmatched.length}`);
  if (unmatched.length > 0) {
    for (const u of unmatched) console.error("UNMATCHED:", u);
    process.exit(1);
  }

  if (!apply) {
    for (const disc of allowedDisciplines) {
      const subset = planned.filter((p) => p.discipline === disc);
      console.log(`  ${disc}: ${subset.length} rows | #1=${subset[0]?.personNameJa} ${subset[0]?.mark} | #${subset.length}=${subset.at(-1)?.personNameJa} ${subset.at(-1)?.mark}`);
    }
    await prisma.$disconnect();
    return;
  }

  const sourceUrl = "https://www.worldathletics.org/en/stats/top-lists";
  const sourceName = "World Athletics 2026 Season Top Lists (Japan Men Outdoor/Regular)";
  let source = await prisma.source.findFirst({
    where: { name: sourceName },
    select: { id: true },
  });
  if (!source) {
    source = await prisma.source.create({
      data: {
        name: sourceName,
        url: sourceUrl,
        type: "data_site",
        accessedOn: new Date(`${archive.capturedAt}T00:00:00.000Z`),
        reliability: 5,
        notes: archive.source,
      },
      select: { id: true },
    });
  }

  let upserted = 0;
  for (const item of planned) {
    await prisma.seasonBest.upsert({
      where: {
        seasonYear_personId_discipline_isIndoor: {
          seasonYear: item.seasonYear,
          personId: item.personId,
          discipline: item.discipline,
          isIndoor: false,
        },
      },
      update: {
        mark: item.mark,
        markMillis: item.markMillis,
        achievedOn: item.achievedOn,
        venue: item.venue,
        status: "verified",
        notes: item.notes,
        sourceId: source.id,
      },
      create: {
        seasonYear: item.seasonYear,
        personId: item.personId,
        discipline: item.discipline,
        mark: item.mark,
        markMillis: item.markMillis,
        achievedOn: item.achievedOn,
        venue: item.venue,
        isIndoor: false,
        status: "verified",
        notes: item.notes,
        sourceId: source.id,
      },
    });
    upserted += 1;
  }

  let pbCreated = 0;
  let pbUpdated = 0;
  if (syncPb) {
    const existingPbs = await prisma.personalBest.findMany({
      where: {
        personId: { in: [...new Set(planned.map((p) => p.personId))] },
        discipline: { in: allowedDisciplines },
      },
      select: { id: true, personId: true, discipline: true, mark: true, markMillis: true },
    });
    const pbByKey = new Map<string, (typeof existingPbs)[number]>();
    for (const pb of existingPbs) {
      const key = `${pb.personId}:${pb.discipline}`;
      const prev = pbByKey.get(key);
      if (!prev || ((pb.markMillis ?? Number.MAX_SAFE_INTEGER) < (prev.markMillis ?? Number.MAX_SAFE_INTEGER))) {
        pbByKey.set(key, pb);
      }
    }

    for (const item of planned) {
      const key = `${item.personId}:${item.discipline}`;
      const existing = pbByKey.get(key);
      if (!existing) {
        const created = await prisma.personalBest.create({
          data: {
            personId: item.personId,
            discipline: item.discipline,
            mark: item.mark,
            markMillis: item.markMillis,
            achievedOn: item.achievedOn,
            venue: item.venue,
            status: "verified",
            notes: item.notes,
            sourceId: source.id,
          },
        });
        await prisma.auditLog.create({
          data: {
            entityType: "PersonalBest",
            entityId: created.id,
            action: "create",
            fieldName: "mark",
            oldValue: undefined,
            newValue: {
              personId: item.personId,
              discipline: item.discipline,
              mark: item.mark,
              markMillis: item.markMillis,
              achievedOn: item.achievedOn.toISOString().slice(0, 10),
              venue: item.venue,
            },
            reasonType: "source_update",
            reasonNote: "Synced missing PB from World Athletics 2026 Japan Men Top 50",
            sourceId: source.id,
            actorType: "import_script",
            actorId: "import-season-best-2026",
          },
        });
        pbCreated += 1;
      } else if (!existing.markMillis || item.markMillis < existing.markMillis) {
        await prisma.personalBest.update({
          where: { id: existing.id },
          data: {
            mark: item.mark,
            markMillis: item.markMillis,
            achievedOn: item.achievedOn,
            venue: item.venue,
            status: "verified",
            sourceId: source.id,
          },
        });
        await prisma.auditLog.create({
          data: {
            entityType: "PersonalBest",
            entityId: existing.id,
            action: "update",
            fieldName: "mark",
            oldValue: {
              mark: existing.mark,
              markMillis: existing.markMillis,
            },
            newValue: {
              mark: item.mark,
              markMillis: item.markMillis,
              achievedOn: item.achievedOn.toISOString().slice(0, 10),
              venue: item.venue,
            },
            reasonType: "source_update",
            reasonNote: "Synced faster 2026 PB from World Athletics 2026 Japan Men Top 50",
            sourceId: source.id,
            actorType: "import_script",
            actorId: "import-season-best-2026",
          },
        });
        pbUpdated += 1;
      }
    }
  }

  await prisma.cacheInvalidation.upsert({
    where: { scope: "player-detail" },
    update: { version: new Date() },
    create: { scope: "player-detail", version: new Date() },
  });

  console.log(
    `Upserted ${upserted} SeasonBest records (sourceId=${source.id}), PB synced: +${pbCreated} created / ${pbUpdated} updated, and bumped player-detail cache.`,
  );
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
