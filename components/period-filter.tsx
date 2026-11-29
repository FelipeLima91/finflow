"use client";

import { useState } from "react";
import { Calendar, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** Visual do item: pílula branca quando ativo (mesmo estilo de antes). */
const FILTER_ITEM =
  "h-auto min-w-0 rounded-md px-3 py-1.5 text-xs sm:text-sm text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-2xs data-[state=on]:ring-1 data-[state=on]:ring-border/50";
import { MonthOption, Period } from "@/lib/period";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface PeriodFilterProps {
  value: Period;
  onChange: (period: Period) => void;
  options: MonthOption[];
  /** Quantos meses recentes mostrar como atalho. */
  limit?: number;
}

export function PeriodFilter({
  value,
  onChange,
  options,
  limit = 5,
}: PeriodFilterProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const visible = options.slice(0, limit);
  const older = options.slice(limit);

  // Se o mês selecionado for antigo (fora dos atalhos), ele entra na lista
  // para não sumir da barra enquanto está ativo.
  const selectedHidden =
    value !== "all" && !visible.some((o) => o.value === value)
      ? options.find((o) => o.value === value)
      : undefined;

  const items: MonthOption[] = selectedHidden
    ? [...visible, selectedHidden]
    : visible;

  return (
    <div className="flex items-center gap-1.5 max-w-full overflow-x-auto pb-0.5 sm:pb-0">
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(v) => v && onChange(v)}
        aria-label="Filtrar por período"
        className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/70 p-1"
      >
        <ToggleGroupItem value="all" className={FILTER_ITEM}>
          Tudo
        </ToggleGroupItem>
        {items.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={FILTER_ITEM}
          >
            {option.label}
          </ToggleGroupItem>
        ))}

        {older.length > 0 && (
          <Popover open={moreOpen} onOpenChange={setMoreOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                aria-label="Meses anteriores"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Anteriores</span>
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-44 p-1">
              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {older.map((option) => {
                  const isActive = value === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        onChange(option.value);
                        setMoreOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors",
                        isActive
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <span>{option.label}</span>
                      {isActive && <Check className="h-3.5 w-3.5 text-primary" />}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </ToggleGroup>
    </div>
  );
}
