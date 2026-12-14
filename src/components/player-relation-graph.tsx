"use client";

import Link from "@/components/app-link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { matrixCopy } from "@/lib/player-relations/matrix-copy";
import type { Locale } from "@/lib/i18n";

type RelationNode = { id: string; slug: string; name: string; matchupCount: number; sameHometown: boolean; origins: { highSchool: boolean; university: boolean; corporateTeam: boolean }; overlapYears: { highSchool?: number; university?: number; corporateTeam?: number }; hasHeadToHeadDetail: boolean };

function heatColor(count: number, maximum: number) {
  const strength = maximum <= 1 ? 0 : Math.max(0, Math.min(1, (count - 1) / (maximum - 1)));
  const stops = [[191, 219, 254], [247, 232, 226], [185, 28, 28]];
  const segment = strength <= 0.5 ? 0 : 1;
  const weight = strength <= 0.5 ? strength * 2 : (strength - 0.5) * 2;
  return `rgb(${stops[segment].map((value, index) => Math.round(value + (stops[segment + 1][index] - value) * weight)).join(", ")})`;
}

export function PlayerRelationGraph({ locale, playerSlug, nodes }: { locale: Locale; playerSlug: string; nodes: RelationNode[] }) {
  const t = matrixCopy[locale];
  const [limit, setLimit] = useState(20);
  const rows = nodes.slice(0, limit);
  const maximum = Math.max(1, ...nodes.map((node) => node.matchupCount));
  return <section className="panel">
    <div className="mb-4 flex justify-end"><div className="flex max-w-full items-center gap-2 text-xs text-slate-500" aria-label={t.legend}><span>1 {t.count}</span><div className="flex h-3 w-44 max-w-[45vw] overflow-hidden rounded-full">{Array.from({ length: maximum }, (_, i) => <i key={i} className="h-full min-w-0 flex-1" title={`${i + 1} ${t.count}`} style={{ backgroundColor: heatColor(i + 1, maximum) }} />)}</div><span>{maximum} {t.count}</span></div></div>
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"><table className="w-full min-w-[720px] border-collapse text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr>{[t.player, t.hometown, t.school, t.university, t.team, t.matches, t.details].map((label, index) => <th key={label} scope="col" className={`px-2 py-3 font-bold ${index === 0 ? "text-left" : "text-center"}`}>{label}</th>)}</tr></thead><tbody>{rows.map((node) => <tr key={node.id} className="border-b border-slate-100 hover:bg-slate-50/70"><th scope="row" className="py-3 pr-3 text-left font-bold"><Link href={`/${locale}/players/${node.slug}`} className="text-[#0c1117] hover:underline">{node.name}</Link></th><td className="text-center text-xs text-slate-500">{node.sameHometown ? t.hometown : "—"}</td>{(["highSchool", "university", "corporateTeam"] as const).map((stage) => <td key={stage} className="text-center text-xs text-slate-500">{node.overlapYears[stage] ? <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-teal-600" />{node.overlapYears[stage]} {t.years}</span> : node.origins[stage] ? <span title={t.originHint}>{t.origin}</span> : "—"}</td>)}<td className="text-center"><span className="inline-flex min-w-12 justify-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums" style={{ backgroundColor: node.matchupCount ? heatColor(node.matchupCount, maximum) : undefined, color: maximum > 1 && (node.matchupCount - 1) / (maximum - 1) > 0.7 ? "white" : "#0c1117" }}>{node.matchupCount} {t.count}</span></td><td className="text-center">{node.hasHeadToHeadDetail ? <Link className="inline-flex items-center gap-1 text-xs font-bold text-[#0c1117] hover:underline" href={`/${locale}/players/${playerSlug}/head-to-head/${node.slug}`}>{t.details}<ArrowRight className="h-3 w-3" aria-hidden="true" /></Link> : "—"}</td></tr>)}</tbody></table></div>
    <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500"><span className="stat-num">{rows.length} / {nodes.length} {t.people}</span>{limit < nodes.length && <button type="button" className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-bold text-[#0c1117] transition hover:bg-[#0c1117] hover:text-white" onClick={() => setLimit((value) => value + 20)}>{t.more}</button>}</div>
  </section>;
}
