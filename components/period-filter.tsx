"use client";

import { useState } from "react";
import { Calendar, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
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
      <div
        role="radiogroup"
        aria-label="Filtrar por período"
        className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/70 p-1"
      >
        <FilterButton active={value === "all"} onClick={() => onChange("all")}>
          Tudo
        </FilterButton>
        {items.map((option) => (
          <FilterButton
            key={option.value}
            active={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </FilterButton>
        ))}

        {older.length > 0 && (
          <Popover open={moreOpen} onOpenChange={setMoreOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                title="Meses anteriores"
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
      </div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer",
        active
          ? "bg-card font-semibold text-foreground shadow-2xs ring-1 ring-border/50"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}
