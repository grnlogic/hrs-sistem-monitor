import React from "react";
import { StatTile } from "@/components/ui/hrd";

interface StatCardProps {
  title: string;
  value: string | number;
  description: string;
  icon?: React.ReactNode;
  valueTone?: "default" | "ok" | "warn" | "danger";
}

export function StatCard({
  title,
  value,
  description,
  valueTone = "default",
}: StatCardProps) {
  return (
    <StatTile
      span={3}
      label={title}
      value={value}
      note={description}
      valueTone={valueTone}
    />
  );
}
