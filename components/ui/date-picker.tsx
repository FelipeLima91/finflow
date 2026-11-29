"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

const pad = (n: number) => String(n).padStart(2, "0")

/** "YYYY-MM-DD" -> Date local (sem o desvio de fuso do `new Date("YYYY-MM-DD")`). */
function parseKey(key: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return undefined
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

const toKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Rótulo amigável: "Hoje", "Ontem" ou "29/11/2026". */
function friendlyLabel(key: string): string {
  const date = parseKey(key)
  if (!date) return "Escolha uma data"
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (key === toKey(today)) return "Hoje"
  if (key === toKey(yesterday)) return "Ontem"
  return date.toLocaleDateString("pt-BR")
}

/**
 * Campo de data com o calendário do shadcn, sempre em pt-BR (o input nativo
 * mostra 11/29/2026 dependendo do navegador). Trabalha com "YYYY-MM-DD".
 */
function DatePicker({
  id,
  value,
  onChange,
  max,
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  /** Data máxima ("YYYY-MM-DD"), ex.: não deixar lançar no futuro. */
  max?: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const selected = parseKey(value)
  const maxDate = max ? parseKey(max) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-between font-normal tabular-nums",
            !selected && "text-muted-foreground",
            className
          )}
        >
          {friendlyLabel(value)}
          <CalendarIcon className="h-4 w-4 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align="end">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          captionLayout="dropdown"
          startMonth={new Date(2020, 0)}
          endMonth={maxDate ?? new Date(new Date().getFullYear() + 2, 11)}
          disabled={maxDate ? { after: maxDate } : undefined}
          onSelect={(date) => {
            if (!date) return
            onChange(toKey(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker }
