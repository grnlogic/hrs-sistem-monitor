"use client";

import { Button } from "@/components/ui/form/button";
import type { RekapPopupState } from "./nonstaff-salary-shared";

type NonStaffRekapPopupProps = {
  rekapPopup: RekapPopupState;
  setRekapPopup: (state: RekapPopupState) => void;
};

export function NonStaffRekapPopup(props: NonStaffRekapPopupProps) {
  const { rekapPopup, setRekapPopup } = props;

  if (!rekapPopup.open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="w-full max-w-md border border-[var(--line)] bg-[var(--surface)] p-6">
        <h3 className="text-[18px] font-bold text-[var(--ink)]">
          {rekapPopup.title}
        </h3>
        <p className="mt-2 text-[14px] text-[var(--ink2)]">
          {rekapPopup.message}
        </p>

        {rekapPopup.type === "loading" ? (
          <div className="mt-4 inline-flex items-center border border-[var(--line)] bg-[var(--sunken)] px-3 py-2 text-[14px] font-medium text-[var(--ink)]">
            Memproses update status pembayaran...
          </div>
        ) : (
          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              onClick={() =>
                setRekapPopup({
                  open: false,
                  title: "",
                  message: "",
                  type: "loading",
                })
              }
            >
              Tutup
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
