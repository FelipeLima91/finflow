"use client";

import { useMemo } from "react";
import { ArrowRightLeft, CheckCircle2, Users } from "lucide-react";
import { Transaction, Profile } from "@/types";
import { formatCurrency } from "@/lib/period";
import { cn } from "@/lib/utils";
import { AuthorBadge } from "@/components/transactions/author-badge";
import { Payer, personName } from "@/lib/credit-card";
import { isInvestmentCategory } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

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
  /** Entradas sem resgate de investimento (salário, freelance...). */
  income: number;
  /** Saídas sem aporte de investimento (o que foi consumido). */
  spent: number;
  /** Aportes − resgates no período (pode ser negativo se resgatou mais). */
  invested: number;
  count: number;
}

/** Quanto sobrou: entrou − gastou − investiu. */
const leftover = (m: MemberTotals) => m.income - m.spent - m.invested;

const pct = (part: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, (part / total) * 100)) : 0;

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
        spent: 0,
        invested: 0,
        count: 0,
      };

      const amount = Number(t.amount);
      const investment = isInvestmentCategory(t.category);
      if (t.type === "income") {
        if (investment) entry.invested -= amount; // resgate
        else entry.income += amount;
      } else if (investment) {
        entry.invested += amount; // aporte
      } else {
        entry.spent += amount;
      }
      entry.count += 1;

      map.set(key, entry);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.income + b.spent - (a.income + a.spent)
    );
  }, [transacoes, resolvePayer]);

  // Só faz sentido com mais de uma pessoa lançando (some no modo visitante).
  if (members.length < 2) return null;

  const totalSpentAll = members.reduce((sum, m) => sum + m.spent, 0);

  // Acerto 50/50 dos GASTOS (investimento não entra: é patrimônio, não consumo)
  let settlement: { from: string; to: string; amount: number } | null = null;
  if (members.length === 2 && totalSpentAll > 0) {
    const [a, b] = members;
    const diff = (a.spent - b.spent) / 2;
    if (Math.abs(diff) >= 1) {
      settlement =
        diff > 0
          ? { from: b.name, to: a.name, amount: diff }
          : { from: a.name, to: b.name, amount: Math.abs(diff) };
    }
  }

  return (
    <div className="surface-card rounded-2xl p-5 md:p-6">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Por pessoa</h2>
        </div>
        <Badge variant="muted" size="sm">
          {periodLabel}
        </Badge>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        De onde vem e para onde vai o dinheiro de cada um. Toque numa pessoa
        para filtrar a tela.
      </p>

      <ul className="space-y-3">
        {members.map((member) => {
          const isSelected = selectedMemberId === member.key;
          const rest = leftover(member);
          const spentShare = Math.round(pct(member.spent, totalSpentAll));
          // Barra: do que entrou, quanto foi gasto, investido e quanto sobrou
          const base = Math.max(member.income, member.spent + Math.max(0, member.invested));
          const wSpent = pct(member.spent, base);
          const wInvested = pct(Math.max(0, member.invested), base);
          const wLeft = pct(Math.max(0, rest), base);

          return (
            <li key={member.key}>
              <button
                type="button"
                onClick={() => onSelectMember?.(isSelected ? null : member.key)}
                aria-pressed={isSelected}
                className={cn(
                  "w-full space-y-2.5 rounded-xl border border-border/60 p-3 text-left transition-colors",
                  onSelectMember && "cursor-pointer hover:bg-muted/50",
                  isSelected && "border-primary/40 bg-primary/5 ring-1 ring-primary/30"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <AuthorBadge author={member.author} size="md" withTooltip={false} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {member.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {member.spent > 0
                        ? `${spentShare}% dos gastos da casa`
                        : "Sem gastos no período"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      {rest >= 0 ? "Sobrou" : "Faltou"}
                    </p>
                    <p
                      className={cn(
                        "text-sm font-bold tabular-nums",
                        rest >= 0 ? "text-income" : "text-expense"
                      )}
                    >
                      {formatCurrency(Math.abs(rest))}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <MiniStat label="Entrou" value={member.income} className="text-income" />
                  <MiniStat label="Gastou" value={member.spent} className="text-expense" />
                  <MiniStat
                    label={member.invested < 0 ? "Resgatou" : "Investiu"}
                    value={Math.abs(member.invested)}
                    className="text-primary"
                  />
                </div>

                {base > 0 && (
                  <div
                    className="flex h-2 w-full overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`${member.name}: ${Math.round(wSpent)}% gasto, ${Math.round(
                      wInvested
                    )}% investido, ${Math.round(wLeft)}% sobrou`}
                  >
                    <div className="h-full bg-expense/80" style={{ width: `${wSpent}%` }} />
                    <div className="h-full bg-primary/80" style={{ width: `${wInvested}%` }} />
                    <div className="h-full bg-income/80" style={{ width: `${wLeft}%` }} />
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <Legend className="bg-expense/80" label="Gastou" />
        <Legend className="bg-primary/80" label="Investiu" />
        <Legend className="bg-income/80" label="Sobrou" />
      </div>

      {/* Acerto automático 50/50 dos gastos */}
      {totalSpentAll > 0 && members.length === 2 && (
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
            <div className="flex items-center gap-2 font-medium text-income">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Gastos divididos igualmente neste período!</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className="rounded-lg bg-muted/50 px-1.5 py-1.5">
      <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("truncate text-xs font-semibold tabular-nums", className)}>
        {formatCurrency(value)}
      </p>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-2 w-2 rounded-full", className)} />
      {label}
    </span>
  );
}
