"use client";

import { Check, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { COLOR_KEYS, COLOR_LABELS, SOLID, type ColorKey, isColorKey } from "@/lib/colors";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Hint } from "@/components/ui/tooltip";

/**
 * Bolinhas de cor para escolher (círculo da pessoa, etiqueta do cartão).
 * "Automática" (null) mantém a cor padrão.
 */
export function ColorPicker({
  value,
  onChange,
  "aria-label": ariaLabel,
}: {
  value: string | null | undefined;
  onChange: (color: ColorKey | null) => void;
  "aria-label": string;
}) {
  const current = isColorKey(value) ? value : "auto";

  return (
    <ToggleGroup
      type="single"
      value={current}
      onValueChange={(v) => {
        if (!v) return;
        onChange(v === "auto" ? null : (v as ColorKey));
      }}
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5"
    >
      <Hint label="Automática">
        <ToggleGroupItem
          value="auto"
          aria-label="Automática"
          className="size-7 min-w-7 rounded-full border border-dashed border-border p-0 text-muted-foreground hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
        >
          <Sparkles className="size-3.5" />
        </ToggleGroupItem>
      </Hint>
      {COLOR_KEYS.map((key) => (
        <Hint key={key} label={COLOR_LABELS[key]}>
          <ToggleGroupItem
            value={key}
            aria-label={COLOR_LABELS[key]}
            className="size-7 min-w-7 rounded-full p-0 ring-offset-2 ring-offset-background hover:bg-transparent data-[state=on]:bg-transparent data-[state=on]:ring-2 data-[state=on]:ring-foreground/70"
          >
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full text-white transition-opacity hover:opacity-85",
                SOLID[key]
              )}
            >
              {current === key && <Check className="size-3.5" strokeWidth={3} />}
            </span>
          </ToggleGroupItem>
        </Hint>
      ))}
    </ToggleGroup>
  );
}
