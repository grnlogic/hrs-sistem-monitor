"use client";

import React from "react";
import { NAMA_PT } from "@/lib/constants/perusahaan";

export type CompanyCode = "" | "PJP" | "SP" | "PRIMA";

export const COMPANIES: { value: CompanyCode; label: string; short: string }[] = [
  { value: "", label: "Semua Perusahaan", short: "Semua" },
  { value: "PJP", label: "PT. Padud Jaya Putera", short: "PJP" },
  { value: "SP", label: NAMA_PT.SP, short: "SP" },
  { value: "PRIMA", label: "PT. Primajaya Tobacco", short: "PRIMA" },
];

interface CompanySwitcherProps {
  value: string;
  onChange: (value: CompanyCode) => void;
  allowAll?: boolean;
  placeholderLabel?: string;
  className?: string;
}

export function getCompanySwitcherOptions(
  allowAll = true,
  placeholderLabel?: string
): { value: CompanyCode; label: string; short: string }[] {
  if (allowAll) return COMPANIES;
  const companyItems = COMPANIES.filter((c) => c.value !== "");
  if (placeholderLabel) {
    return [
      { value: "", label: placeholderLabel, short: "" },
      ...companyItems,
    ];
  }
  return companyItems;
}

export function CompanySwitcher({
  value,
  onChange,
  allowAll = true,
  placeholderLabel,
  className = "",
}: CompanySwitcherProps) {
  const options = getCompanySwitcherOptions(allowAll, placeholderLabel);

  return (
    <select
      aria-label="Pilih perusahaan"
      value={value}
      onChange={(e) => onChange(e.target.value as CompanyCode)}
      className={`hrd-select w-auto min-w-[200px] ${className}`}
    >
      {options.map((c) => (
        <option key={c.value || "__empty"} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  );
}
