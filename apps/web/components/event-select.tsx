"use client";

import { ChevronsUpDownIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type EventRef } from "@/lib/event-types";

type EventSelectProps = {
  events: EventRef[];
  value: string;
  onChange: (eventId: string) => void;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  id?: string;
};

export function EventSelect({
  events,
  value,
  onChange,
  disabled,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  id,
}: EventSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = events.find((event) => event.id === value);

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-invalid={ariaInvalid}
              aria-describedby={ariaDescribedBy}
              disabled={disabled}
              className="min-w-0 flex-1 justify-between font-normal"
            />
          }
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: selected.color }}
              />
              <span className="truncate">{selected.name}</span>
              {selected.status === "archived" && (
                <span className="shrink-0 text-xs text-muted-foreground">
                  (Archivado)
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">Sin evento</span>
          )}
          <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) p-0">
          <Command>
            <CommandList>
              <CommandEmpty>Sin eventos activos.</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="__none__"
                  keywords={["sin evento", "ninguno"]}
                  data-checked={value === ""}
                  onSelect={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  <span className="text-muted-foreground">Sin evento</span>
                </CommandItem>
                {events.map((event) => (
                  <CommandItem
                    key={event.id}
                    value={event.name}
                    data-checked={event.id === value}
                    onSelect={() => {
                      onChange(event.id);
                      setOpen(false);
                    }}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: event.color }}
                    />
                    <span className="truncate">{event.name}</span>
                    {event.status === "archived" && (
                      <span className="ml-auto text-xs text-muted-foreground">
                        Archivado
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selected && !disabled && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Quitar evento"
          onClick={() => onChange("")}
        >
          <XIcon className="size-4" />
        </Button>
      )}
    </div>
  );
}
