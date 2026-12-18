import type React from "react";
import { useState } from "react";
import { Tag } from "@/components/ui/hrd";
import { getActiveLeaveCountdown } from "@/lib/cuti-display";
import { getStatusBadge } from "./utils";

interface EmployeeProfileCardProps {
  employee: any;
  avatarSrc: string;
  leaveInfo: any;
  leaveHistory?: any[];
  uploadError: string;
  uploading: boolean;
  handleUploadFoto: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function EmployeeProfileCard({
  employee,
  avatarSrc,
  leaveInfo,
  leaveHistory = [],
  uploadError,
  uploading,
  handleUploadFoto,
}: EmployeeProfileCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const activeLeaveCountdown = getActiveLeaveCountdown(leaveHistory);

  const initials = String(employee?.name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n: string) => n[0])
    .join("")
    .toUpperCase();

  const hasCustomAvatar =
    Boolean(avatarSrc) &&
    !avatarSrc.includes("avatar-human.svg") &&
    !imgFailed;

  return (
    <section className="hrd-tile hrd-c12">
      <div className="hrd-who flex-wrap" style={{ gap: 20 }}>
        <div className="flex flex-col items-center gap-2">
          <span className="hrd-avatar lg">
            {hasCustomAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarSrc}
                alt={employee.name}
                className="h-full w-full object-cover"
                onError={() => setImgFailed(true)}
              />
            ) : (
              initials
            )}
          </span>
          <label
            htmlFor="upload-foto"
            className="hrd-btn sm cursor-pointer"
          >
            {uploading ? "Mengupload..." : "Ganti foto"}
          </label>
          <input
            id="upload-foto"
            type="file"
            accept="image/*"
            onChange={handleUploadFoto}
            className="hidden"
            disabled={uploading}
          />
        </div>

        <div className="flex-1 min-w-[260px]">
          <h2 className="cap m-0 text-[26px] font-bold leading-tight">
            {String(employee.name || "-").toLowerCase()}
          </h2>
          <div className="dim text-[15px] mt-0.5">{employee.position}</div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[14px]">
            <span className="mono">NIK {employee.nip}</span>
            {getStatusBadge(employee.status)}
            {employee.isNonStaffBulanan && <Tag>Non-Staff (Bulanan)</Tag>}
            {activeLeaveCountdown && (
              <Tag className="border-[var(--warn)] text-[var(--warn)]">
                {activeLeaveCountdown.label}
              </Tag>
            )}
          </div>
          {uploadError && (
            <p className="mt-2 text-[14px] text-[var(--danger)]" role="alert">
              {uploadError}
            </p>
          )}
        </div>

        <div
          className="hrd-kv"
          style={{ gridTemplateColumns: "repeat(4, auto)", gap: "8px 28px" }}
        >
          <div>
            <span>Departemen</span>
            <b>{employee.department || "-"}</b>
          </div>
          <div>
            <span>Telepon</span>
            <b>{employee.phone || "-"}</b>
          </div>
          <div>
            <span>Bergabung</span>
            <b>
              {employee.joinDate
                ? new Date(employee.joinDate).toLocaleDateString("id-ID")
                : "-"}
            </b>
          </div>
          <div>
            <span>Sisa cuti</span>
            <b>
              {leaveInfo
                ? `${leaveInfo.sisaCuti}/${leaveInfo.batasMaksimal} hari`
                : "-"}
            </b>
          </div>
        </div>
      </div>
    </section>
  );
}
