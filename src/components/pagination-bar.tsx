import Link from "@/components/app-link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationItem = number | "ellipsis";

type PaginationBarProps = {
  currentPage: number;
  totalPages: number;
  items: PaginationItem[];
  summary: string;
  previousLabel: string;
  nextLabel: string;
  buildHref: (page: number) => string;
};

export function PaginationBar({
  currentPage,
  totalPages,
  items,
  summary,
  previousLabel,
  nextLabel,
  buildHref,
}: PaginationBarProps) {
  return (
    <nav className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-5 sm:flex-row">
      <p className="stat-num text-sm text-slate-500">{summary}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Link
          aria-disabled={currentPage <= 1}
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
            currentPage <= 1
              ? "pointer-events-none border-slate-200 text-slate-300"
              : "border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
          }`}
          href={buildHref(currentPage - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {previousLabel}
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-1">
          {items.map((item, index) =>
            item === "ellipsis" ? (
              <span className="px-2 py-2 text-sm text-slate-400" key={`ellipsis-${index}`}>
                ...
              </span>
            ) : (
              <Link
                aria-current={item === currentPage ? "page" : undefined}
                className={`stat-num inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-semibold ${
                  item === currentPage
                    ? "border-[#0c1117] bg-[#0c1117] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                }`}
                href={buildHref(item)}
                key={item}
              >
                {item}
              </Link>
            ),
          )}
        </div>
        <Link
          aria-disabled={currentPage >= totalPages}
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
            currentPage >= totalPages
              ? "pointer-events-none border-slate-200 text-slate-300"
              : "border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
          }`}
          href={buildHref(currentPage + 1)}
        >
          {nextLabel}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}
