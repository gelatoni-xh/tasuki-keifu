"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import type { CompetitionCategoryKey } from "@/lib/public-competitions";

export type CompetitionSelectorOption = {
  id: string;
  slug: string;
  label: string;
  searchText: string;
  editionCount?: number;
};

export type CompetitionSelectorGroup = {
  key: CompetitionCategoryKey;
  label: string;
  items: CompetitionSelectorOption[];
};

type CompetitionCascadingSelectorProps = {
  allLabel: string;
  categoryLabel: string;
  groups: CompetitionSelectorGroup[];
  searchPlaceholder: string;
  selectedCategory: CompetitionCategoryKey | "";
  selectedCompetition: string;
  seriesLabel: string;
};

function normalizeQuery(value: string) {
  return value.replace(/\s+/g, "").toLocaleLowerCase();
}

export function CompetitionCascadingSelector({
  allLabel,
  categoryLabel,
  groups,
  searchPlaceholder,
  selectedCategory,
  selectedCompetition,
  seriesLabel,
}: CompetitionCascadingSelectorProps) {
  const [category, setCategory] = useState<CompetitionCategoryKey | "">(selectedCategory);
  const [competition, setCompetition] = useState<string>(selectedCompetition);
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState<CompetitionCategoryKey>(
    selectedCategory || groups[0]?.key || "university_ekiden",
  );
  const [filterText, setFilterText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const categoryInputRef = useRef<HTMLInputElement>(null);
  const competitionInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedGroup = groups.find((g) => g.key === category) ?? null;
  let selectedItem: { group: CompetitionSelectorGroup; item: CompetitionSelectorOption } | null = null;
  if (competition) {
    for (const g of groups) {
      const found = g.items.find((item) => item.slug === competition);
      if (found) {
        selectedItem = { group: g, item: found };
        break;
      }
    }
  }

  const activePaneGroup = groups.find((g) => g.key === hoveredCategory) ?? groups[0] ?? null;

  const normalizedFilter = normalizeQuery(filterText);

  // When typing a keyword in the popover search box, search across all groups in any language.
  const searchMatches = normalizedFilter
    ? groups.flatMap((g) =>
        g.items
          .filter((item) => matchesMultilingualQueryClient([item.searchText, item.label], filterText))
          .map((item) => ({ group: g, item })),
      )
    : null;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFilterText("");
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setFilterText("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const triggerDisplayText = selectedItem
    ? selectedItem.item.label
    : selectedGroup
      ? `${selectedGroup.label}（${allLabel}）`
      : allLabel;

  const triggerCategoryTag = selectedItem ? selectedItem.group.label : null;

  function handleOpenToggle() {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setHoveredCategory(category || selectedItem?.group.key || groups[0]?.key || "university_ekiden");
        setFilterText("");
      }
      return next;
    });
  }

  function commitAndSubmit(nextCategory: CompetitionCategoryKey | "", nextCompetition: string) {
    setCategory(nextCategory);
    setCompetition(nextCompetition);
    setIsOpen(false);
    setFilterText("");
    if (categoryInputRef.current) categoryInputRef.current.value = nextCategory;
    if (competitionInputRef.current) competitionInputRef.current.value = nextCompetition;
    containerRef.current?.closest("form")?.requestSubmit();
  }

  function handleSelectAll() {
    commitAndSubmit("", "");
  }

  function handleSelectCategoryOnly(catKey: CompetitionCategoryKey) {
    commitAndSubmit(catKey, "");
  }

  function handleSelectCompetition(catKey: CompetitionCategoryKey, slug: string) {
    commitAndSubmit(catKey, slug);
  }

  const hasSelection = Boolean(category || competition);

  return (
    <div className="filter-field" ref={containerRef}>
      <span className="filter-label">{seriesLabel}</span>
      <input ref={categoryInputRef} name="category" type="hidden" value={category} />
      <input ref={competitionInputRef} name="competition" type="hidden" value={competition} />

      <div className="relative">
        <button
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className={`filter-input flex w-full cursor-pointer items-center justify-between gap-2 text-left transition ${
            isOpen ? "border-[#0c1117] bg-white ring-2 ring-slate-900/10" : ""
          }`}
          onClick={handleOpenToggle}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {triggerCategoryTag ? (
              <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[0.68rem] font-bold text-slate-700">
                {triggerCategoryTag}
              </span>
            ) : null}
            <span className={`truncate text-sm ${hasSelection ? "font-semibold text-[#0c1117]" : "text-slate-600"}`}>
              {triggerDisplayText}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {hasSelection ? (
              <span
                aria-label="Clear"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectAll();
                }}
                role="button"
                tabIndex={-1}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            ) : null}
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-[#0c1117]" : ""}`}
              aria-hidden="true"
            />
          </span>
        </button>

        {isOpen ? (
          <div
            aria-label={seriesLabel}
            className="absolute top-full left-0 z-50 mt-2 flex max-h-[60dvh] w-[calc(100vw-4.25rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:block sm:max-h-none sm:w-[580px] lg:w-[600px]"
            role="dialog"
          >
          {/* Compact search bar at top of popover */}
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              ref={searchInputRef}
              autoFocus
              className="w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={searchPlaceholder}
              type="search"
              value={filterText}
            />
            {filterText ? (
              <button
                className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700"
                onClick={() => setFilterText("")}
                type="button"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {searchMatches ? (
            /* Flat filtered search results (capped height) */
            <div className="max-h-[320px] overflow-y-auto p-2">
              {searchMatches.length > 0 ? (
                <ul className="space-y-0.5">
                  {searchMatches.map(({ group, item }) => {
                    const isSelected = competition === item.slug;
                    return (
                      <li key={item.id}>
                        <button
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                            isSelected
                              ? "bg-[#0c1117] font-bold text-white"
                              : "text-slate-700 hover:bg-slate-100 hover:text-[#0c1117]"
                          }`}
                          onClick={() => handleSelectCompetition(group.key, item.slug)}
                          type="button"
                        >
                          <span className="truncate">{item.label}</span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[0.68rem] font-semibold ${
                              isSelected ? "bg-white/15 text-slate-200" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {group.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="py-8 text-center text-xs text-slate-400">—</p>
              )}
            </div>
          ) : (
            /* Two-pane cascading layout: Left = Level 1 categories, Right = Level 2 competitions */
            <div className="flex min-h-0 flex-1 flex-col sm:grid sm:h-[344px] sm:grid-cols-[236px_1fr]">
              {/* Left pane: Level 1 Categories */}
              <div
                aria-label={categoryLabel}
                className="flex shrink-0 flex-wrap gap-1 border-b border-slate-100 bg-slate-50/70 p-2 sm:flex-col sm:flex-nowrap sm:overflow-y-auto sm:border-r sm:border-b-0"
              >
                <button
                  className={`flex shrink-0 cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-bold transition sm:w-full ${
                    !hasSelection
                      ? "bg-[#0c1117] text-white"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-[#0c1117]"
                  }`}
                  onClick={handleSelectAll}
                  type="button"
                >
                  <span>{allLabel}</span>
                  {!hasSelection ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                </button>

                <div className="my-1 hidden border-t border-slate-200/70 sm:block" />

                {groups.map((group) => {
                  const isActivePane = activePaneGroup?.key === group.key;
                  const isSelectedCat = category === group.key;
                  return (
                    <button
                      key={group.key}
                      className={`flex shrink-0 cursor-pointer items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-bold transition sm:w-full ${
                        isActivePane
                          ? "bg-white text-[#0c1117] shadow-2xs ring-1 ring-slate-200/90"
                          : isSelectedCat
                            ? "bg-slate-200/60 text-[#0c1117]"
                            : "text-slate-600 hover:bg-slate-200/50 hover:text-[#0c1117]"
                      }`}
                      onClick={() => setHoveredCategory(group.key)}
                      onMouseEnter={() => setHoveredCategory(group.key)}
                      type="button"
                    >
                      <span className="truncate">{group.label}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="font-mono text-[0.68rem] text-slate-400">{group.items.length}</span>
                        <ChevronRight className="hidden h-3.5 w-3.5 text-slate-400 sm:inline" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right pane: Level 2 Competitions in active category */}
              <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:max-h-none">
                {activePaneGroup ? (
                  <ul className="space-y-0.5">
                    <li>
                      <button
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition ${
                          category === activePaneGroup.key && !competition
                            ? "bg-[#0c1117] text-white"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#0c1117]"
                        }`}
                        onClick={() => handleSelectCategoryOnly(activePaneGroup.key)}
                        type="button"
                      >
                        <span className="truncate">
                          {activePaneGroup.label} — {allLabel}
                        </span>
                        {category === activePaneGroup.key && !competition ? (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : null}
                      </button>
                    </li>
                    <li aria-hidden="true" className="my-1.5 border-t border-slate-100" />
                    {activePaneGroup.items.map((item) => {
                      const isSelected = competition === item.slug;
                      return (
                        <li key={item.id}>
                          <button
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                              isSelected
                                ? "bg-[#0c1117] font-bold text-white"
                                : "text-slate-700 hover:bg-slate-100 hover:text-[#0c1117]"
                            }`}
                            onClick={() => handleSelectCompetition(activePaneGroup.key, item.slug)}
                            type="button"
                          >
                            <span className="truncate">{item.label}</span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {item.editionCount !== undefined ? (
                                <span
                                  className={`stat-num font-mono text-[0.7rem] ${
                                    isSelected ? "text-slate-300" : "text-slate-400"
                                  }`}
                                >
                                  {item.editionCount}
                                </span>
                              ) : null}
                              {isSelected ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>
          )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
