"use client";

import { useMemo } from "react";
import { ArrowRightLeft, CheckCircle2, Users } from "lucide-react";
import { Transaction, Profile } from "@/types";
import { formatCurrency } from "@/lib/period";
import { cn } from "@/lib/utils";
import { AuthorBadge } from "@/components/transactions/author-badge";
import { Payer, personName } from "@/lib/credit-card";

interface MemberSummaryProps {
  /** Transações já filtradas pelo período (antes do filtro por membro). */
  transacoes: Transaction[];
  periodLabel: string;
  selectedMemberId?: string | null;
  onSelectMember?: (memberId: string | null) => void;
  /**
   * Quem pagou cada lançamento. Padrão: quem lançou. Com cartões com dono,
   * a compra no cartão conta para o dono do cartão.
   */
  resolvePayer?: (t: Transaction) => Payer;
  /** Mostra a nota explicando que o cartão conta para o dono. */
  hasCardOwners?: boolean;
}

const defaultPayer = (t: Transaction): Payer => ({
  key: t.author?.id ?? t.user_id ?? "desconhecido",
  author: t.author ?? null,
});

interface MemberTotals {
  key: string;
  name: string;
  author: Profile | null;
  income: number;
  expense: number;
  count: number;
}

export function MemberSummary({
  transacoes,
  periodLabel,
  selectedMemberId,
  onSelectMember,
  resolvePayer = defaultPayer,
  hasCardOwners = false,
}: MemberSummaryProps) {
  const members = useMemo(() => {
    const map = new Map<string, MemberTotals>();

    for (const t of transacoes) {
      const payer = resolvePayer(t);
      const key = payer.key;
      const name = payer.author ? personName(payer.author) : "Sem autor";
      const entry = map.get(key) ?? {
        key,
        name,
        author: payer.author,
        income: 0,
        expense: 0,
        count: 0,
      };

      if (t.type === "income") entry.income += Number(t.amount);
      else entry.expense += Number(t.amount);
      entry.count += 1;

      map.set(key, entry);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.income + b.expense - (a.income + a.expense)
    );
  }, [transacoes, resolvePayer]);

  // Só faz sentido com mais de uma pessoa lançando (some no modo visitante).
  if (members.length < 2) return null;

  const totalExpensesAll = members.reduce((sum, m) => sum + m.expense, 0);

  // Cálculo automático do acerto 50/50 quando há 2 pessoas com despesas
  let settlement: {
    from: string;
    to: string;
    amount: number;
  } | null = null;

  if (members.length === 2 && totalExpensesAll > 0) {
    const [a, b] = members;
    const diff = (a.expense - b.expense) / 2;
    if (Math.abs(diff) >= 1) {
      settlement =
        diff > 0
          ? { from: b.name, to: a.name, amount: diff }
          : { from: a.name, to: b.name, amount: Math.abs(diff) };
    }
  }

  return (
    <div className="surface-card rounded-2xl p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Por pessoa</h2>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {periodLabel}
        </span>
      </div>

      <ul className="space-y-3">
        {members.map((member) => {
          const sharePct =
            totalExpensesAll > 0
              ? Math.round((member.expense / totalExpensesAll) * 100)
              : 0;
          const isSelected = selectedMemberId === member.key;

          return (
            <li key={member.key}>
              <button
                type="button"
                onClick={() =>
                  onSelectMember?.(isSelected ? null : member.key)
                }
                className={cn(
                  "w-full rounded-xl p-2.5 -mx-2.5 text-left transition-colors space-y-2",
                  onSelectMember && "cursor-pointer hover:bg-muted/60",
                  isSelected && "bg-primary/8 ring-1 ring-primary/30"
                )}
              >
                <div className="flex items-center gap-3">
                  <AuthorBadge author={member.author} size="md" withTooltip={false} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {member.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {member.count}{" "}
                      {member.count === 1 ? "lançamento" : "lançamentos"}
                      {member.expense > 0 ? ` · ${sharePct}% das saídas` : ""}
                    </p>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-semibold text-expense">
                      −{formatCurrency(member.expense)}
                    </p>
                    {member.income > 0 && (
                      <p className="text-xs font-medium text-income">
                        +{formatCurrency(member.income)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/75 transition-all duration-500"
                    style={{ width: `${sharePct}%` }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Acerto automático 50/50 das despesas */}
      {totalExpensesAll > 0 && members.length === 2 && (
        <div className="mt-4 rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-xs">
          {hasCardOwners && (
            <p className="mb-1.5 text-[11px] text-muted-foreground">
              Compras no cartão contam para o dono do cartão.
            </p>
          )}
          {settlement ? (
            <div className="flex items-center gap-2 text-foreground">
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                <strong>Acerto (50/50):</strong> {settlement.from} transfere{" "}
                <strong className="text-primary tabular-nums">
                  {formatCurrency(settlement.amount)}
                </strong>{" "}
                para {settlement.to}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-income font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Despesas divididas igualmente neste período!</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
