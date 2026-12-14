"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  IconButton,
} from "@bhetly/design-system";
import { QuestPanel } from "@/features/quests/QuestPanel";

export function HeaderQuestAction() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <IconButton
        icon={<Trophy size={18} />}
        label="Quests"
        onClick={() => setIsOpen(true)}
        className="rounded-full"
      />
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy size={18} className="text-primary" />
              Quests
            </DialogTitle>
          </DialogHeader>
          <QuestPanel showHeading={false} />
        </DialogContent>
      </Dialog>
    </>
  );
}
