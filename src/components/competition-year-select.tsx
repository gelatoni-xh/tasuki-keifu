"use client";

type YearOption = {
  year: number;
  label: string;
};

type CompetitionYearSelectProps = {
  allLabel: string;
  label: string;
  options: YearOption[];
  selectedYear: number | null;
};

export function CompetitionYearSelect({
  allLabel,
  label,
  options,
  selectedYear,
}: CompetitionYearSelectProps) {
  return (
    <label className="filter-field">
      <span className="filter-label">{label}</span>
      <select
        className="filter-input cursor-pointer"
        defaultValue={selectedYear ? String(selectedYear) : ""}
        name="year"
        onChange={(event) => {
          event.currentTarget.form?.requestSubmit();
        }}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.year} value={String(option.year)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
