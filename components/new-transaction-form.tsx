"use client";

import * as React from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  ChevronsUpDown,
  Layers,
  Loader2,
  MoreHorizontal,
  Plus,
  Repeat,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { CATEGORY_ICONS, categoriesForType } from "@/lib/constants";
import { addMonthsClamped, formatCurrency } from "@/lib/period";
import { Button } from "@/components/ui/button";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { RecurringTemplate, Transaction } from "@/types";

interface NewTransactionFormProps {
  onSave: (dados: Omit<Transaction, "id">) => Promise<void>;
  onSaveMany?: (dados: Omit<Transaction, "id">[]) => Promise<void>;
  onSaveRecurring?: (
    template: Omit<RecurringTemplate, "id" | "active">
  ) => Promise<void>;
}

const QUICK_EXPENSE_CATEGORIES = [
  "Mercado",
  "Alimentação",
  "Casa",
  "Transporte",
];

const QUICK_INCOME_CATEGORIES = ["Salário", "Freelance", "Reembolso"];

/** "YYYY-MM-DD" de hoje, em horário LOCAL (toISOString() converteria pra UTC). */
function todayLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function NewTransactionForm({
  onSave,
  onSaveMany,
  onSaveRecurring,
}: NewTransactionFormProps) {
  const [amount, setAmount] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState("");
  const [inputValue, setInputValue] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [type, setType] = React.useState<"entrada" | "saida">("saida");
  const [date, setDate] = React.useState(todayLocal());
  const [installments, setInstallments] = React.useState(1);
  const [isRecurring, setIsRecurring] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);

  const activeCategories = categoriesForType(
    type === "entrada" ? "income" : "expense"
  );
  const quickChips =
    type === "entrada" ? QUICK_INCOME_CATEGORIES : QUICK_EXPENSE_CATEGORIES;

  const handleTypeChange = (next: "entrada" | "saida") => {
    setType(next);
    if (next === "entrada") {
      setInstallments(1);
    }
    const nextCategories = categoriesForType(
      next === "entrada" ? "income" : "expense"
    );
    if (category && !nextCategories.includes(category)) {
      setCategory("");
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanValue = value.replace(/\D/g, "");

    if (!cleanValue) {
      setAmount("");
      return;
    }

    const numericValue = Number(cleanValue) / 100;
    const formatted = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(numericValue);

    setAmount(formatted);
  };

  const numericAmount = amount ? Number(amount.replace(/\D/g, "")) / 100 : 0;
  const installmentAmount =
    installments > 1 && numericAmount > 0
      ? Math.round((numericAmount / installments) * 100) / 100
      : numericAmount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!description.trim() || !amount || !category) return;

    setIsSubmitting(true);

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    const localDate = `${date}T${time}`;
    const dbType = type === "entrada" ? "income" : "expense";

    try {
      if (installments > 1 && dbType === "expense" && onSaveMany) {
        // Distribui eventuais centavos de arredondamento na 1ª parcela
        const baseParcel = Math.floor((numericAmount / installments) * 100) / 100;
        const remainder =
          Math.round((numericAmount - baseParcel * installments) * 100) / 100;

        const items: Omit<Transaction, "id">[] = Array.from(
          { length: installments },
          (_, i) => ({
            description: `${description.trim()} (${i + 1}/${installments})`,
            amount:
              i === 0 ? Number((baseParcel + remainder).toFixed(2)) : baseParcel,
            category,
            type: dbType,
            date: addMonthsClamped(localDate, i),
          })
        );
        await onSaveMany(items);
      } else {
        await onSave({
          description: description.trim(),
          amount: numericAmount,
          category,
          type: dbType,
          date: localDate,
        });

        if (isRecurring && onSaveRecurring) {
          const day = Number(date.split("-")[2]) || 5;
          await onSaveRecurring({
            description: description.trim(),
            amount: numericAmount,
            category,
            type: dbType,
            day_of_month: day,
          });
        }
      }

      setDescription("");
      setAmount("");
      setCategory("");
      setInputValue("");
      setType("saida");
      setDate(todayLocal());
      setInstallments(1);
      setIsRecurring(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2200);
    } finally {
      setIsSubmitting(false);
    }
  }

  const trimmedInput = inputValue.trim();

  return (
    <div className="h-fit min-w-0">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Lançamento rápido
          </h2>
          <p className="text-xs text-muted-foreground">
            Registre uma entrada ou despesa
          </p>
        </div>
        {justSaved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-income-muted px-2.5 py-0.5 text-[11px] font-semibold text-income animate-in fade-in">
            <Check className="h-3 w-3" /> Salvo
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Seletor de tipo com preenchimento semântico */}
        <div
          role="radiogroup"
          aria-label="Tipo de transação"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/60 bg-muted/60 p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={type === "saida"}
            onClick={() => handleTypeChange("saida")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all cursor-pointer",
              type === "saida"
                ? "bg-expense text-expense-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowDownCircle className="h-4 w-4" />
            Saída
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={type === "entrada"}
            onClick={() => handleTypeChange("entrada")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all cursor-pointer",
              type === "entrada"
                ? "bg-income text-income-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowUpCircle className="h-4 w-4" />
            Entrada
          </button>
        </div>

        {/* Valor em destaque */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="valor">
              {installments > 1 ? "Valor total da compra" : "Valor"}
            </Label>
            {installments > 1 && numericAmount > 0 && (
              <span className="text-[11px] font-medium text-primary tabular-nums">
                {installments}x de {formatCurrency(installmentAmount)}
              </span>
            )}
          </div>
          <Input
            id="valor"
            type="text"
            inputMode="numeric"
            placeholder="R$ 0,00"
            value={amount || ""}
            onChange={handleAmountChange}
            maxLength={18}
            className={cn(
              "h-11 text-lg font-bold tabular-nums",
              amount && (type === "entrada" ? "text-income" : "text-expense")
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="descricao">Descrição</Label>
            <Input
              id="descricao"
              placeholder={
                type === "saida" ? "Ex: Mercado, Luz..." : "Ex: Salário..."
              }
              value={description || ""}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="data">Data</Label>
            <Input
              id="data"
              type="date"
              value={date}
              max={todayLocal()}
              onChange={(e) => setDate(e.target.value)}
              className="tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2 flex flex-col">
          <Label>Categoria</Label>

          {/* Atalhos rápidos em 1 clique */}
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => {
              const selected = category === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setCategory(chip)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer [&_svg]:h-3 [&_svg]:w-3",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {CATEGORY_ICONS[chip]}
                  {chip}
                </button>
              );
            })}
          </div>

          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className={cn(
                  "w-full justify-between font-normal",
                  !category && "text-muted-foreground"
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  {category ? (
                    <>
                      <span className="text-muted-foreground">
                        {CATEGORY_ICONS[category] || (
                          <MoreHorizontal className="h-4 w-4" />
                        )}
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {category}
                      </span>
                    </>
                  ) : (
                    "Ou busque todas as categorias..."
                  )}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[var(--radix-popover-trigger-width)] p-0"
              align="start"
            >
              <Command>
                <CommandInput
                  placeholder="Buscar ou criar categoria..."
                  value={inputValue}
                  onValueChange={setInputValue}
                />
                <CommandList>
                  <CommandEmpty>
                    {trimmedInput ? (
                      <button
                        type="button"
                        className="flex w-full items-center rounded-sm px-2.5 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground cursor-pointer"
                        onClick={() => {
                          setCategory(trimmedInput);
                          setInputValue("");
                          setOpen(false);
                        }}
                      >
                        <Plus className="mr-2 h-4 w-4 text-primary" />
                        Criar &ldquo;{trimmedInput}&rdquo;
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Digite para buscar ou criar...
                      </span>
                    )}
                  </CommandEmpty>
                  <CommandGroup>
                    {activeCategories.map((item) => (
                      <CommandItem
                        key={item}
                        value={item}
                        onSelect={() => {
                          setCategory(item);
                          setInputValue("");
                          setOpen(false);
                        }}
                      >
                        <span className="mr-2 text-muted-foreground">
                          {CATEGORY_ICONS[item] || (
                            <MoreHorizontal className="h-4 w-4" />
                          )}
                        </span>
                        <span className="flex-1 truncate">{item}</span>
                        <Check
                          className={cn(
                            "ml-2 h-4 w-4 text-primary",
                            category === item ? "opacity-100" : "opacity-0"
                          )}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {/* Opções extras: Parcelamento (saída) e Fixa mensal */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {type === "saida" && onSaveMany && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" />
              <span>Parcelas:</span>
              <select
                aria-label="Número de parcelas"
                value={installments}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setInstallments(val);
                  if (val > 1) setIsRecurring(false);
                }}
                className="bg-transparent font-semibold text-foreground outline-none cursor-pointer"
              >
                <option value={1}>À vista (1x)</option>
                {[2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </select>
            </label>
          )}

          {installments === 1 && onSaveRecurring && (
            <button
              type="button"
              onClick={() => setIsRecurring((prev) => !prev)}
              aria-pressed={isRecurring}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                isRecurring
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
              )}
            >
              <Repeat className="h-3.5 w-3.5" />
              Fixa mensal
            </button>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || !description.trim() || !amount || !category}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              {installments > 1
                ? `Lançar em ${installments}x`
                : type === "entrada"
                ? "Adicionar entrada"
                : "Adicionar saída"}
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
