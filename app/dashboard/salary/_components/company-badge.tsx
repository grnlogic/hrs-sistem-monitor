"use client";

import React from "react";
import { type LokasiCode } from "@/lib/api";
import { NAMA_PT } from "@/lib/constants/perusahaan";
import { Tag } from "@/components/ui/hrd";

export function CompanyBadge({ lokasi }: { lokasi?: LokasiCode | null }) {
  if (!lokasi) return null;
  const normalized = String(lokasi).toUpperCase();

  return (
    <span title={`Perusahaan Tetap: ${NAMA_PT[normalized] || normalized}`}>
      <Tag>{normalized}</Tag>
    </span>
  );
}
