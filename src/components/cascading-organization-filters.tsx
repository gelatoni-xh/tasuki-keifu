"use client";

import type { Locale } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";

type OrganizationOption = {
  id: string;
  label: string;
  slug: string;
  type: string;
};

type CascadingOrganizationFiltersProps = {
  allLabel: string;
  locale: Locale;
  organizationLabel: string;
  organizationOptions: OrganizationOption[];
  organizationTypeLabel: string;
  organizationTypes: Array<{
    label: string;
    value: string;
  }>;
  selectedOrganization: string;
  selectedOrganizationType: string;
};

export function CascadingOrganizationFilters({
  allLabel,
  locale,
  organizationLabel,
  organizationOptions,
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
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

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

  const filteredOrganizationOptions = organizationType
    ? (optionsByType[organizationType] ?? [])
    : [];
  const selectedOrganizationStillVisible = filteredOrganizationOptions.some(
    (option) => option.slug === organization,
  );
  const isOrganizationSelectDisabled = !organizationType || loadingType === organizationType;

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

      <label className="filter-field">
        <span className="filter-label">{organizationLabel}</span>
        <select
          className="filter-input disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isOrganizationSelectDisabled}
          name="organization"
          onChange={(event) => {
            setOrganization(event.currentTarget.value);
          }}
          value={selectedOrganizationStillVisible ? organization : ""}
        >
          <option value="">{allLabel}</option>
          {filteredOrganizationOptions.map((option) => (
            <option key={option.id} value={option.slug}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
