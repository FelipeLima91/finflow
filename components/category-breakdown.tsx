"use client";

import { useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  PieChart as PieChartIcon,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { EXPENSE_CATEGORIES, getCategoryIcon } from "@/lib/constants";
import { formatCurrency } from "@/lib/period";
import { cn } from "@/lib/utils";
import { CategoryBudget, Transaction } from "@/types";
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
import { Hint } from "@/components/ui/tooltip";

interface CategoryBreakdownProps {
  transacoes: Transaction[];
  periodLabel: string;
  budgets?: CategoryBudget[];
  onSaveBudget?: (category: string, monthlyLimit: number) => Promise<void>;
  onDeleteBudget?: (id: string) => Promise<void>;
}

const BAR_COLORS = [
  "bg-primary",
  "bg-cyan-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
];

export function CategoryBreakdown({
  transacoes,
  periodLabel,
  budgets = [],
  onSaveBudget,
  onDeleteBudget,
}: CategoryBreakdownProps) {
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [selectedCat, setSelectedCat] = useState(EXPENSE_CATEGORIES[0]);
  const [limitInput, setLimitInput] = useState("");
  const [saving, setSaving] = useState(false);

  const budgetMap = useMemo(() => {
    const m = new Map<string, CategoryBudget>();
    for (const b of budgets) m.set(b.category, b);
    return m;
  }, [budgets]);

  const { items, totalExpense } = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const t of transacoes) {
      if (t.type !== "expense") continue;
      const val = Number(t.amount);
      total += val;
      map.set(t.category, (map.get(t.category) ?? 0) + val);
    }

    // Inclui categorias com orçamento definido mesmo se ainda tiverem R$ 0 no mês
    for (const b of budgets) {
      if (!map.has(b.category)) map.set(b.category, 0);
    }

    const sorted = Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        budget: budgetMap.get(name),
      }))
      .sort((a, b) => {
        // Prioriza categorias com orçamento estourado/perto ou maior gasto
        const aHasBudget = a.budget ? 1 : 0;
        const bHasBudget = b.budget ? 1 : 0;
        if (aHasBudget !== bHasBudget) return bHasBudget - aHasBudget;
        return b.value - a.value;
      })
      .slice(0, 5);
    return { items: sorted, totalExpense: total };
  }, [transacoes, budgets, budgetMap]);

  const handleLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, "");
    if (!clean) {
      setLimitInput("");
      return;
    }
    setLimitInput(formatCurrency(Number(clean) / 100));
  };

  async function handleSaveLimit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveBudget) return;
    const val = Number(limitInput.replace(/\D/g, "")) / 100;
    if (val <= 0) return;
    setSaving(true);
    try {
      await onSaveBudget(selectedCat, val);
      setLimitInput("");
    } catch {
      // erro já avisado por toast; mantém o formulário como está
    } finally {
      setSaving(false);
    }
  }

  if (items.length === 0 && !onSaveBudget) return null;

  return (
    <>
      <div className="surface-card rounded-2xl p-5 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PieChartIcon className="h-4 w-4 shrink-0 text-primary" />
            <h2 className="text-base font-semibold text-foreground whitespace-nowrap">
              Maiores gastos
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
              {periodLabel}
            </span>
            {onSaveBudget && (
              <Hint label="Definir limite mensal por categoria">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBudgetModalOpen(true)}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-primary"
                >
                  <SlidersHorizontal className="mr-1 h-3 w-3" />
                  Limites
                </Button>
              </Hint>
            )}
          </div>
        </div>

        {items.length > 0 ? (
          <ul className="space-y-3.5">
            {items.map((item, idx) => {
              const limit = item.budget ? Number(item.budget.monthly_limit) : null;
              const pct = limit
                ? (item.value / limit) * 100
                : totalExpense > 0
                ? (item.value / totalExpense) * 100
                : 0;
              const isOver = limit !== null && item.value > limit;
              const isWarning = limit !== null && pct >= 80 && !isOver;

              const barColor = isOver
                ? "bg-expense"
                : isWarning
                ? "bg-amber-500"
                : BAR_COLORS[idx % BAR_COLORS.length];

              return (
                <li key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 min-w-0 font-medium text-foreground">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground [&_svg]:h-3.5 [&_svg]:w-3.5">
                        {getCategoryIcon(item.name)}
                      </span>
                      <span className="truncate">{item.name}</span>
                      {isOver && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-expense-muted px-1.5 py-0.5 text-[10px] font-semibold text-expense">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Passou
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span
                        className={cn(
                          "font-semibold",
                          isOver ? "text-expense" : "text-foreground"
                        )}
                      >
                        {formatCurrency(item.value)}
                      </span>
                      {limit ? (
                        <span className="ml-1 text-muted-foreground">
                          / {formatCurrency(limit)}
                        </span>
                      ) : (
                        <span className="ml-1.5 text-muted-foreground">
                          {pct.toFixed(0)}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        barColor
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(item.value > 0 ? 4 : 0, pct))}%`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            Sem despesas neste período. Clique em <strong>Limites</strong> para
            definir metas mensais.
          </p>
        )}
      </div>

      {/* Modal de configuração de limites */}
      {onSaveBudget && (
        <Dialog open={budgetModalOpen} onOpenChange={setBudgetModalOpen}>
          <DialogContent className="w-[95vw] max-w-[460px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <SlidersHorizontal className="h-4.5 w-4.5 text-primary" />
                Limites por categoria
              </DialogTitle>
              <DialogDescription>
                Defina um teto mensal para acompanhar quando estiver perto de
                estourar.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveLimit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="budget-cat" className="text-xs">
                    Categoria
                  </Label>
                  <Select value={selectedCat} onValueChange={setSelectedCat}>
                    <SelectTrigger id="budget-cat" className="w-full">
                      <SelectValue placeholder="Escolha..." />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          <span className="text-muted-foreground">{getCategoryIcon(c)}</span>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="budget-val" className="text-xs">
                    Limite mensal
                  </Label>
                  <Input
                    id="budget-val"
                    inputMode="numeric"
                    placeholder="R$ 1.200,00"
                    value={limitInput}
                    onChange={handleLimitChange}
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="sm"
                className="w-full"
                disabled={saving || !limitInput}
              >
                {saving ? "Salvando..." : "Salvar limite"}
              </Button>
            </form>

            {budgets.length > 0 && (
              <div className="mt-2 border-t border-border pt-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Limites ativos
                </p>
                <ul className="divide-y divide-border/60 max-h-48 overflow-y-auto">
                  {budgets.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="font-medium text-foreground">
                        {b.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold text-foreground">
                          {formatCurrency(Number(b.monthly_limit))}
                        </span>
                        {onDeleteBudget && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => onDeleteBudget(b.id).catch(() => {})}
                            aria-label={`Remover limite de ${b.category}`}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
