"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ReportReason } from "@nepchat/types";
import {
  Button,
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
          <DialogDescription>{t("reportDescription")}</DialogDescription>
        </DialogHeader>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{t("reportTitle")}</legend>
          {REPORT_REASONS.map((reason) => (
            <label
              key={reason}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground has-[:checked]:border-primary"
            >
              <input
                type="radio"
                name="report-reason"
                value={reason}
                checked={selectedReason === reason}
                onChange={() => setSelectedReason(reason)}
                className="size-4 accent-primary"
              />
              {t(`reportReasons.${reason}`)}
            </label>
          ))}
        </fieldset>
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
