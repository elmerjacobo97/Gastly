"use client";

import { XIcon } from "lucide-react";
import { type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogContent as BaseDialogContent,
} from "@/components/ui/dialog";

type DialogContentProps = Omit<
  ComponentProps<typeof BaseDialogContent>,
  "showCloseButton"
>;

/** The shadcn dialog names its close button in English. */
export function DialogContent({ children, ...props }: DialogContentProps) {
  return (
    <BaseDialogContent {...props} showCloseButton={false}>
      {children}
      <DialogClose
        render={
          <Button
            variant="ghost"
            className="absolute top-2 right-2"
            size="icon-sm"
          />
        }
      >
        <XIcon />
        <span className="sr-only">Cerrar</span>
      </DialogClose>
    </BaseDialogContent>
  );
}
