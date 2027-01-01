"use client";

import { MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type RowActionsMenuProps = {
  /** Names the row, so screen readers can tell the menus apart. */
  itemName: string;
  onEdit?: () => void;
  onDelete: () => void;
  additionalActions?: {
    icon: ReactNode;
    label: string;
    onSelect: () => void;
    separatorBefore?: boolean;
  }[];
  editLabel?: string;
  deleteLabel?: string;
  triggerVariant?: "ghost" | "outline";
  disabled?: boolean;
  className?: string;
};

export function RowActionsMenu({
  itemName,
  onEdit,
  onDelete,
  additionalActions,
  editLabel = "Editar",
  deleteLabel = "Eliminar",
  triggerVariant = "ghost",
  disabled = false,
  className,
}: RowActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            variant={triggerVariant}
            size="icon"
            disabled={disabled}
            className={className ? `size-8 ${className}` : "size-8"}
          />
        }
      >
        <MoreHorizontalIcon />
        <span className="sr-only">Acciones de {itemName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {onEdit && (
          <DropdownMenuItem onClick={onEdit}>
            <PencilIcon />
            {editLabel}
          </DropdownMenuItem>
        )}
        {additionalActions?.map((action) => (
          <Fragment key={action.label}>
            {action.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem onClick={action.onSelect}>
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
        {(onEdit || (additionalActions && additionalActions.length > 0)) && (
          <DropdownMenuSeparator />
        )}
        <DropdownMenuItem onClick={onDelete} variant="destructive">
          <Trash2Icon />
          {deleteLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
