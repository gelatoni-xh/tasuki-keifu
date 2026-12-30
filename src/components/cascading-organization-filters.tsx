"use client";

import type { Locale } from "@/lib/i18n";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";

type OrganizationOption = {
  id: string;
  label: string;
  searchText?: string;
  slug: string;
  type: string;
};

type CascadingOrganizationFiltersProps = {
  allLabel: string;
  locale: Locale;
  organizationLabel: string;
  organizationOptions: OrganizationOption[];
  organizationSearchPlaceholder: string;
  organizationTypeLabel: string;
  organizationTypes: Array<{
    label: string;
    value: string;
  }>;
  selectedOrganization: string;
  selectedOrganizationType: string;
};

const MAX_VISIBLE_OPTIONS = 80;

function normalizeFilterQuery(value: string) {
  return value.replace(/\s+/g, "").toLocaleLowerCase();
}

export function CascadingOrganizationFilters({
  allLabel,
  locale,
  organizationLabel,
  organizationOptions,
  organizationSearchPlaceholder,
  organizationTypeLabel,
  organizationTypes,
  selectedOrganization,
  selectedOrganizationType,
}: CascadingOrganizationFiltersProps) {
  const [organizationType, setOrganizationType] = useState(selectedOrganizationType);
  const [organization, setOrganization] = useState(selectedOrganization);
  const [optionsByType, setOptionsByType] = useState<Record<string, OrganizationOption[]>>(() =>
    selectedOrganizationType ? { [selectedOrganizationType]: organizationOptions } : {},
  );
  const [loadingType, setLoadingType] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const abortControllerRef = useRef<AbortController | null>(null);
  const comboboxRef = useRef<HTMLDivElement>(null);

  const filteredOrganizationOptions = useMemo(
    () => (organizationType ? (optionsByType[organizationType] ?? []) : []),
    [optionsByType, organizationType],
  );
  const selectedOption = useMemo(
    () => filteredOrganizationOptions.find((option) => option.slug === organization) ?? null,
    [filteredOrganizationOptions, organization],
  );

  const [inputValue, setInputValue] = useState(selectedOption?.label ?? "");

  const isOrganizationSelectDisabled = !organizationType || loadingType === organizationType;
  const normalizedInput = normalizeFilterQuery(inputValue);
  const isShowingSelectedLabel = Boolean(selectedOption && inputValue === selectedOption.label);

  const matchingOptions = useMemo(() => {
    if (!normalizedInput || isShowingSelectedLabel) {
      return filteredOrganizationOptions;
    }

    return filteredOrganizationOptions.filter((option) =>
      matchesMultilingualQueryClient([option.searchText, option.label], inputValue),
    );
  }, [filteredOrganizationOptions, inputValue, isShowingSelectedLabel, normalizedInput]);

  const visibleOptions = matchingOptions.slice(0, MAX_VISIBLE_OPTIONS);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        setInputValue(selectedOption?.label ?? "");
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [selectedOption]);

  async function loadOptionsForType(nextType: string) {
    abortControllerRef.current?.abort();

    if (!nextType || optionsByType[nextType]) {
      setLoadingType(null);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLoadingType(nextType);

    try {
      const response = await fetch(`/api/organizations/options?type=${encodeURIComponent(nextType)}&locale=${locale}`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as OrganizationOption[];
      setOptionsByType((previous) => ({
        ...previous,
        [nextType]: data,
      }));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
    } finally {
      if (abortControllerRef.current === controller) {
        setLoadingType(null);
      }
    }
  }

  function selectOption(option: OrganizationOption | null) {
    setOrganization(option?.slug ?? "");
    setInputValue(option?.label ?? "");
    setIsOpen(false);
    setHighlightedIndex(-1);
  }

  return (
    <>
      <label className="filter-field">
        <span className="filter-label">{organizationTypeLabel}</span>
        <select
          className="filter-input"
          name="organizationType"
          onChange={(event) => {
            const nextOrganizationType = event.currentTarget.value;
            setOrganizationType(nextOrganizationType);
            setOrganization("");
            setInputValue("");
            setIsOpen(false);
            setHighlightedIndex(-1);
            void loadOptionsForType(nextOrganizationType);
          }}
          value={organizationType}
        >
          <option value="">{allLabel}</option>
          {organizationTypes.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </label>

      <div className="filter-field relative" ref={comboboxRef}>
        <label className="filter-label" htmlFor="players-organization-search">
          {organizationLabel}
        </label>
        <input name="organization" type="hidden" value={selectedOption ? selectedOption.slug : ""} />
        <div
          className={`flex items-center gap-1 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-2 focus-within:border-[#0c1117] focus-within:bg-white ${
            isOrganizationSelectDisabled ? "cursor-not-allowed opacity-60" : ""
          }`}
        >
          <input
            aria-autocomplete="list"
            aria-controls="players-organization-listbox"
            aria-expanded={isOpen}
            autoComplete="off"
            className="w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
            disabled={isOrganizationSelectDisabled}
            id="players-organization-search"
            onChange={(event) => {
              const nextValue = event.currentTarget.value;
              setInputValue(nextValue);
              if (!nextValue.trim() || (selectedOption && nextValue !== selectedOption.label)) {
                setOrganization("");
              }
              setIsOpen(true);
              setHighlightedIndex(0);
            }}
            onFocus={() => {
              if (!isOrganizationSelectDisabled) {
                setIsOpen(true);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIsOpen(true);
                setHighlightedIndex((prev) =>
                  visibleOptions.length === 0 ? -1 : Math.min(prev + 1, visibleOptions.length - 1),
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setHighlightedIndex((prev) => Math.max(prev - 1, -1));
              } else if (event.key === "Enter" && isOpen) {
                if (highlightedIndex >= 0 && visibleOptions[highlightedIndex]) {
                  event.preventDefault();
                  selectOption(visibleOptions[highlightedIndex]);
                } else if (visibleOptions.length === 1 && !isShowingSelectedLabel) {
                  event.preventDefault();
                  selectOption(visibleOptions[0]);
                }
              } else if (event.key === "Escape") {
                setIsOpen(false);
                setHighlightedIndex(-1);
                setInputValue(selectedOption?.label ?? "");
              }
            }}
            placeholder={organizationType ? organizationSearchPlaceholder : allLabel}
            role="combobox"
            type="text"
            value={inputValue}
          />
          {!isOrganizationSelectDisabled && (inputValue || selectedOption) ? (
            <button
              aria-label={allLabel}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-200/70 hover:text-[#0c1117]"
              onClick={() => {
                selectOption(null);
              }}
              type="button"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              aria-label={organizationLabel}
              className="text-slate-400 transition hover:text-[#0c1117] disabled:cursor-not-allowed"
              disabled={isOrganizationSelectDisabled}
              onClick={() => {
                setIsOpen((prev) => !prev);
              }}
              type="button"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {isOpen && !isOrganizationSelectDisabled ? (
          <div
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
            id="players-organization-listbox"
            role="listbox"
          >
            {!normalizedInput || isShowingSelectedLabel ? (
              <button
                aria-selected={!selectedOption}
                className={`block w-full px-3 py-2 text-left text-sm transition hover:bg-slate-50 ${
                  !selectedOption ? "bg-slate-100 font-semibold text-[#0c1117]" : "text-slate-600"
                }`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectOption(null);
                }}
                role="option"
                type="button"
              >
                {allLabel}
              </button>
            ) : null}

            {visibleOptions.length > 0 ? (
              <>
                {visibleOptions.map((option, index) => {
                  const isSelected = option.slug === selectedOption?.slug;
                  const isHighlighted = index === highlightedIndex;

                  return (
                    <button
                      aria-selected={isSelected}
                      className={`block w-full truncate px-3 py-2 text-left text-sm transition ${
                        isSelected
                          ? "bg-slate-100 font-semibold text-[#0c1117]"
                          : isHighlighted
                            ? "bg-slate-50 text-[#0c1117]"
                            : "text-slate-700 hover:bg-slate-50"
                      }`}
                      key={option.id}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectOption(option);
                      }}
                      role="option"
                      type="button"
                    >
                      {option.label}
                    </button>
                  );
                })}
                {matchingOptions.length > MAX_VISIBLE_OPTIONS ? (
                  <p className="border-t border-slate-100 px-3 py-1.5 text-xs text-slate-400">
                    +{matchingOptions.length - MAX_VISIBLE_OPTIONS}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="px-3 py-2 text-sm text-slate-400">-</p>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
