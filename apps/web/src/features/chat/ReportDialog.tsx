"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";
import { ReportReason } from "@nepchat/types";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@nepchat/design-system";

const REPORT_REASONS: ReportReason[] = [
  ReportReason.Nudity,
  ReportReason.SexualContent,
  ReportReason.Harassment,
  ReportReason.Violence,
  ReportReason.SuspectedMinor,
  ReportReason.Spam,
  ReportReason.Other,
];

export interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (reason: ReportReason) => void;
}

export function ReportDialog({ open, onOpenChange, onSubmit }: ReportDialogProps) {
  const t = useTranslations("chat");
  const [selectedReason, setSelectedReason] = useState<ReportReason>(ReportReason.Other);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelectedReason(ReportReason.Other);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("reportTitle")}</DialogTitle>
          <DialogDescription>{t("reportPickReason")}</DialogDescription>
        </DialogHeader>
        <fieldset className="flex flex-col overflow-hidden rounded-2xl border border-border">
          <legend className="sr-only">{t("reportTitle")}</legend>
          {REPORT_REASONS.map((reason, index) => {
            const isSelected = selectedReason === reason;
            return (
              <label
                key={reason}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 text-sm text-foreground transition-colors",
                  index > 0 && "border-t border-border",
                  isSelected ? "bg-muted font-semibold" : "hover:bg-muted/50",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]",
                    isSelected ? "border-[6px] border-primary bg-card" : "border-input",
                  )}
                />
                <input
                  type="radio"
                  name="report-reason"
                  value={reason}
                  checked={isSelected}
                  onChange={() => setSelectedReason(reason)}
                  className="sr-only"
                />
                {t(`reportReasons.${reason}`)}
              </label>
            );
          })}
        </fieldset>
        <div className="flex gap-2.5 rounded-2xl bg-warning-surface p-3.5">
          <AlertCircle size={18} strokeWidth={1.9} className="mt-0.5 shrink-0 text-warning" />
          <p className="text-sm text-warning">{t("reportDescription")}</p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("reportCancel")}
          </Button>
          <Button variant="danger" onClick={() => onSubmit(selectedReason)}>
            {t("reportSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
