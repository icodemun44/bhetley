"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Gift, Send } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@nepchat/design-system";

const DEFAULT_SEND_AMOUNT = 10;
const MIN_SEND_AMOUNT = 1;

export interface SendCoinsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (amount: number) => void;
  isSubmitting: boolean;
  errorMessage?: string | undefined;
}

export function SendCoinsDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  errorMessage,
}: SendCoinsDialogProps) {
  const t = useTranslations("coins");
  const [amount, setAmount] = useState(DEFAULT_SEND_AMOUNT);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift size={18} className="text-primary" />
            {t("sendDialogTitle")}
          </DialogTitle>
          <DialogDescription>{t("sendDialogDescription")}</DialogDescription>
        </DialogHeader>
        <Input
          type="number"
          label={t("sendAmountLabel")}
          min={MIN_SEND_AMOUNT}
          value={amount}
          onChange={(event) => setAmount(Number(event.target.value))}
        />
        {errorMessage && (
          <p className="text-sm text-destructive" aria-live="polite">
            {errorMessage}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancelButton")}
          </Button>
          <Button
            isLoading={isSubmitting}
            disabled={amount < MIN_SEND_AMOUNT}
            onClick={() => onSubmit(amount)}
          >
            <Send size={15} />
            {t("sendButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
