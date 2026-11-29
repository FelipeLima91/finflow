"use client";

import { useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  CheckCircle2,
  Loader2,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { categoriesForType, getCategoryIcon } from "@/lib/constants";
import { currentMonthKey, formatCurrency, monthLabel } from "@/lib/period";
import { cn } from "@/lib/utils";
import { RecurringTemplate, Transaction } from "@/types";

interface RecurringModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: RecurringTemplate[];
  /** Mês alvo ("YYYY-MM" ou "all" -> usa mês atual). */
  targetPeriod: string;
  /** Transações já existentes para evitar lançar duplicado no mesmo mês. */
  allTransactions: Transaction[];
  onCreateTemplate: (
    template: Omit<RecurringTemplate, "id" | "active">
  ) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onApplyPending: (items: Omit<Transaction, "id">[]) => Promise<void>;
}

export function RecurringModal({
  open,
  onOpenChange,
  templates,
  targetPeriod,
  allTransactions,
  onCreateTemplate,
  onDeleteTemplate,
  onApplyPending,
}: RecurringModalProps) {
  const effectiveMonth =
    targetPeriod === "all" ? currentMonthKey() : targetPeriod;

  const [showAdd, setShowAdd] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState("Casa");
  const [dayOfMonth, setDayOfMonth] = useState("5");
  const [busy, setBusy] = useState(false);

  const categories = categoriesForType(type);

  // Verifica quais templates ainda não foram lançados no mês alvo
  const pendingTemplates = useMemo(() => {
    const existingKeys = new Set(
      allTransactions
        .filter((t) => t.date.startsWith(effectiveMonth))
        .map((t) => `${t.type}::${t.description.trim().toLowerCase()}`)
    );

    return templates.filter(
      (tpl) =>
        tpl.active &&
        !existingKeys.has(
          `${tpl.type}::${tpl.description.trim().toLowerCase()}`
        )
    );
  }, [templates, allTransactions, effectiveMonth]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, "");
    if (!clean) {
      setAmount("");
      return;
    }
    setAmount(formatCurrency(Number(clean) / 100));
  };

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount.replace(/\D/g, "")) / 100;
    const day = Math.min(31, Math.max(1, Number(dayOfMonth) || 5));
    if (!description.trim() || numericAmount <= 0 || !category) return;

    setBusy(true);
    try {
      await onCreateTemplate({
        description: description.trim(),
        amount: numericAmount,
        type,
        category,
        day_of_month: day,
      });
      setDescription("");
      setAmount("");
      setShowAdd(false);
    } catch {
      // erro já avisado por toast; mantém o formulário como está
    } finally {
      setBusy(false);
    }
  }

  async function handleLaunchPending() {
    if (pendingTemplates.length === 0) return;
    setBusy(true);
    try {
      const [year, month] = effectiveMonth.split("-").map(Number);
      const maxDay = new Date(year, month, 0).getDate();
      const items: Omit<Transaction, "id">[] = pendingTemplates.map((tpl) => {
        const day = Math.min(tpl.day_of_month, maxDay);
        return {
          description: tpl.description,
          amount: Number(tpl.amount),
          type: tpl.type,
          category: tpl.category,
          date: `${effectiveMonth}-${String(day).padStart(2, "0")}T09:00:00`,
        };
      });
      await onApplyPending(items);
      toast.success(
        items.length === 1
          ? "1 conta fixa lançada"
          : `${items.length} contas fixas lançadas`
      );
    } catch {
      // erro já avisado por toast; mantém o formulário como está
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary" />
            Contas fixas e recorrentes
          </DialogTitle>
          <DialogDescription>
            Cadastre receitas ou despesas mensais (aluguel, internet, salário) e
            lance tudo de {monthLabel(effectiveMonth)} com 1 clique.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Ação rápida de lançar pendentes */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3">
            <div className="text-xs">
              {pendingTemplates.length > 0 ? (
                <span className="font-medium text-foreground">
                  {pendingTemplates.length}{" "}
                  {pendingTemplates.length === 1
                    ? "item pendente"
                    : "itens pendentes"}{" "}
                  para {monthLabel(effectiveMonth)}
                </span>
              ) : templates.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-income">
                  <CheckCircle2 className="h-4 w-4" />
                  Todas as fixas já foram lançadas em{" "}
                  {monthLabel(effectiveMonth)}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Nenhuma conta fixa cadastrada ainda.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {pendingTemplates.length > 0 && (
                <Button
                  size="sm"
                  onClick={handleLaunchPending}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Repeat className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Lançar pendentes ({pendingTemplates.length})
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAdd((prev) => !prev)}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Nova fixa
              </Button>
            </div>
          </div>

          {/* Formulário de nova fixa */}
          {showAdd && (
            <form
              onSubmit={handleCreate}
              className="space-y-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => {
                    setType("expense");
                    setCategory("Casa");
                  }}
                  className={cn(
                    "rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    type === "expense"
                      ? "bg-expense text-expense-foreground shadow-2xs"
                      : "text-muted-foreground"
                  )}
                >
                  Saída fixa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType("income");
                    setCategory("Salário");
                  }}
                  className={cn(
                    "rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    type === "income"
                      ? "bg-income text-income-foreground shadow-2xs"
                      : "text-muted-foreground"
                  )}
                >
                  Entrada fixa
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="rec-desc" className="text-xs">
                    Descrição
                  </Label>
                  <Input
                    id="rec-desc"
                    placeholder="Ex: Aluguel, Internet..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rec-amount" className="text-xs">
                    Valor
                  </Label>
                  <Input
                    id="rec-amount"
                    inputMode="numeric"
                    placeholder="R$ 0,00"
                    value={amount}
                    onChange={handleAmountChange}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="rec-cat" className="text-xs">
                    Categoria
                  </Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger id="rec-cat" className="w-full">
                      <SelectValue placeholder="Escolha..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c} value={c}>
                          <span className="text-muted-foreground">{getCategoryIcon(c)}</span>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="rec-day" className="text-xs">
                    Dia do vencimento
                  </Label>
                  <Input
                    id="rec-day"
                    type="number"
                    min={1}
                    max={31}
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAdd(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={busy || !description.trim() || !amount}
                >
                  Salvar fixa
                </Button>
              </div>
            </form>
          )}

          {/* Lista de fixas cadastradas */}
          {templates.length > 0 && (
            <ul className="divide-y divide-border/60">
              {templates.map((tpl) => {
                const isPending = pendingTemplates.some((p) => p.id === tpl.id);
                return (
                  <li
                    key={tpl.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4",
                          tpl.type === "income"
                            ? "bg-income-muted text-income"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {getCategoryIcon(tpl.category)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {tpl.description}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {tpl.category} · Todo dia {tpl.day_of_month} ·{" "}
                          <span
                            className={
                              isPending ? "text-amber-600 dark:text-amber-400" : "text-income"
                            }
                          >
                            {isPending
                              ? `Pendente em ${monthLabel(effectiveMonth)}`
                              : `Lançada em ${monthLabel(effectiveMonth)}`}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          tpl.type === "income"
                            ? "text-income"
                            : "text-foreground"
                        )}
                      >
                        {formatCurrency(Number(tpl.amount))}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        onClick={() => onDeleteTemplate(tpl.id).catch(() => {})}
                        aria-label={`Remover ${tpl.description}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
