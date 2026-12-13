"use client";

import React from "react";

export type CompanyCode = "" | "PJP" | "SP" | "PRIMA";

export const COMPANIES: { value: CompanyCode; label: string; short: string }[] = [
  { value: "", label: "Semua Perusahaan", short: "Semua" },
  { value: "PJP", label: "PT. Padud Jaya Putera", short: "PJP" },
  { value: "SP", label: "PT. Surya Putra", short: "SP" },
  { value: "PRIMA", label: "PT. Primajaya Tobacco", short: "PRIMA" },
];

interface CompanySwitcherProps {
  value: string;
  onChange: (value: CompanyCode) => void;
  allowAll?: boolean;
  className?: string;
}

export function CompanySwitcher({
  value,
  onChange,
  allowAll = true,
  className = "",
}: CompanySwitcherProps) {
  const options = allowAll ? COMPANIES : COMPANIES.filter((c) => c.value !== "");

  return (
    <select
      aria-label="Pilih perusahaan"
      value={value}
      onChange={(e) => onChange(e.target.value as CompanyCode)}
      className={`hrd-select w-auto min-w-[200px] ${className}`}
    >
      {options.map((c) => (
        <option key={c.value || "all"} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  );
}
