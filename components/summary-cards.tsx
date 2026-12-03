"use client";

import {
  ArrowDownCircle,
  ArrowUpCircle,
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Sparkles,
  CreditCard as CreditCardIcon,
} from "lucide-react";

import { cn, parseLocalDate } from "@/lib/utils";
import { formatShortDate } from "@/lib/credit-card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Transaction } from "@/types";
import {
  formatCurrency,
  percentChange,
  sumBalance,
  sumExpense,
  sumIncome,
} from "@/lib/period";
import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Badge } from "@/components/ui/badge";

interface SummaryCardsProps {
  /** Transações já filtradas pelo período selecionado. */
  transacoes: Transaction[];
  /** Transações do período anterior, para o comparativo. */
  previousTransacoes: Transaction[];
  /** Rótulo do período atual (ex: "Julho/26"). */
  periodLabel: string;
  /** Rótulo do período anterior, ou null quando não há comparação. */
  previousLabel: string | null;
  /**
   * Cartão de crédito no período (opcional):
   * - paid: faturas do período que JÁ venceram (já estão nas Saídas e no Saldo)
   * - pending: compras no cartão que ainda vão sair da conta (inclusive a
   *   fatura que vence mais adiante neste mês)
   * - nextDue: próximo vencimento ainda por vir ("YYYY-MM-DD"), se houver
   */
  cardSummary?: { paid: number; pending: number; nextDue: string | null };
}

const CHART_COLORS = [
  "#2563eb", "#0891b2", "#10b981", "#6366f1", "#f59e0b", "#ec4899",
  "#14b8a6", "#3b82f6", "#ef4444", "#84cc16", "#f97316", "#06b6d4",
];

const INCOME_COLOR = "var(--income)";
const EXPENSE_COLOR = "var(--expense)";

const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "10px",
  color: "var(--popover-foreground)",
  boxShadow: "var(--shadow-md)",
  fontSize: "12px",
};

/** Agrupa por dia, mantendo os registros mais recentes. */
function groupByDay(transacoes: Transaction[], type: "income" | "expense", maxDays = 10) {
  const grouped = transacoes
    .filter((t) => t.type === type)
    .reduce((acc, curr) => {
      const label = parseLocalDate(curr.date).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      });
      const found = acc.find((item) => item.name === label);
      if (found) found.total += Number(curr.amount);
      else acc.push({ name: label, total: Number(curr.amount) });
      return acc;
    }, [] as { name: string; total: number }[]);

  return grouped.slice(0, maxDays).reverse();
}

function groupByCategory(transacoes: Transaction[], type: "income" | "expense") {
  return transacoes
    .filter((t) => t.type === type)
    .reduce((acc, curr) => {
      const found = acc.find((item) => item.name === curr.category);
      if (found) found.value += Number(curr.amount);
      else acc.push({ name: curr.category, value: Number(curr.amount) });
      return acc;
    }, [] as { name: string; value: number }[])
    .sort((a, b) => b.value - a.value);
}

function Delta({
  current,
  previous,
  goodWhenUp,
  previousLabel,
}: {
  current: number;
  previous: number;
  goodWhenUp: boolean;
  previousLabel: string | null;
}) {
  const change = previousLabel === null ? null : percentChange(current, previous);

  if (change === null) {
    return <span className="text-xs text-muted-foreground">sem comparação anterior</span>;
  }

  const isUp = change >= 0;
  const isGood = isUp === goodWhenUp;

  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      <Badge variant={isGood ? "income" : "expense"} className="gap-0.5 font-semibold">
        {isUp ? "▲" : "▼"} {Math.abs(change).toFixed(1).replace(".", ",")}%
      </Badge>
      <span className="text-muted-foreground">vs {previousLabel}</span>
    </span>
  );
}

export function SummaryCards({
  transacoes,
  previousTransacoes,
  periodLabel,
  previousLabel,
  cardSummary,
}: SummaryCardsProps) {
  const [entradaOpen, setEntradaOpen] = useState(false);
  const [saidaOpen, setSaidaOpen] = useState(false);
  const [saldoOpen, setSaldoOpen] = useState(false);

  const incomeCount = useMemo(
    () => transacoes.filter((t) => t.type === "income").length,
    [transacoes]
  );
  const expenseCount = useMemo(
    () => transacoes.filter((t) => t.type === "expense").length,
    [transacoes]
  );

  const totalEntradas = sumIncome(transacoes);
  const totalSaidas = sumExpense(transacoes);
  const saldoAtual = sumBalance(transacoes);

  const prevEntradas = sumIncome(previousTransacoes);
  const prevSaidas = sumExpense(previousTransacoes);

  const taxaPoupanca = totalEntradas > 0 ? (saldoAtual / totalEntradas) * 100 : null;
  const totalVolume = totalEntradas + totalSaidas;
  const incomeShare = totalVolume > 0 ? (totalEntradas / totalVolume) * 100 : 50;

  const dadosPizzaEntrada = useMemo(() => groupByCategory(transacoes, "income"), [transacoes]);
  const dadosBarrasEntrada = useMemo(() => groupByDay(transacoes, "income"), [transacoes]);
  const dadosPizzaSaida = useMemo(() => groupByCategory(transacoes, "expense"), [transacoes]);
  const dadosBarrasSaida = useMemo(() => groupByDay(transacoes, "expense"), [transacoes]);

  const topEntrada = dadosPizzaEntrada[0] ?? null;
  const topSaida = dadosPizzaSaida[0] ?? null;

  const dadosComparativo = [
    { name: "Entradas", valor: totalEntradas, fill: INCOME_COLOR },
    { name: "Saídas", valor: totalSaidas, fill: EXPENSE_COLOR },
  ];

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* HERO CARD — SALDO DO PERÍODO */}
        <button
          type="button"
          onClick={() => setSaldoOpen(true)}
          className="group lg:col-span-5 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#132144] to-[#1d3a7a] p-5 md:p-6 text-left text-white shadow-md ring-1 ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-blue-400/15 blur-2xl"
          />

          <div className="relative flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-blue-200/80">
                <Wallet className="h-3.5 w-3.5" />
                Saldo · {periodLabel}
              </span>
              <div
                className={cn(
                  "mt-2 text-3xl sm:text-[34px] font-bold tracking-tight tabular-nums",
                  saldoAtual < 0 && "text-rose-300"
                )}
              >
                {formatCurrency(saldoAtual)}
              </div>
            </div>

            {taxaPoupanca !== null && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums backdrop-blur-sm",
                  taxaPoupanca >= 0
                    ? "bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/25"
                    : "bg-rose-400/15 text-rose-200 ring-1 ring-rose-400/25"
                )}
              >
                <Sparkles className="h-3 w-3" />
                {taxaPoupanca >= 0
                  ? `Guardou ${taxaPoupanca.toFixed(1).replace(".", ",")}%`
                  : `Déficit ${Math.abs(taxaPoupanca).toFixed(1).replace(".", ",")}%`}
              </span>
            )}
          </div>

          {cardSummary && (cardSummary.paid > 0 || cardSummary.pending > 0) && (
            <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100/80 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <CreditCardIcon className="h-3.5 w-3.5 text-blue-200/80" />
                Faturas pagas {formatCurrency(cardSummary.paid)}
              </span>
              {cardSummary.pending > 0 && (
                <span>
                  A pagar{" "}
                  <strong className="font-semibold text-amber-200">
                    {formatCurrency(cardSummary.pending)}
                  </strong>
                  {cardSummary.nextDue && (
                    <> (próx. {formatShortDate(cardSummary.nextDue)})</>
                  )}{" "}
                  · Livre{" "}
                  <strong
                    className={cn(
                      "font-semibold",
                      saldoAtual - cardSummary.pending < 0 ? "text-rose-300" : "text-white"
                    )}
                  >
                    {formatCurrency(saldoAtual - cardSummary.pending)}
                  </strong>
                </span>
              )}
            </div>
          )}

          {/* Barra visual Entradas vs Saídas */}
          <div className="relative mt-5 space-y-2">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${incomeShare}%` }}
              />
              <div
                className="h-full bg-rose-400 transition-all duration-500"
                style={{ width: `${100 - incomeShare}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-blue-100/75 tabular-nums">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Entradas {totalVolume > 0 ? `${Math.round(incomeShare)}%` : "0%"}
              </span>
              <span className="flex items-center gap-1 text-blue-200 group-hover:text-white transition-colors">
                Ver balanço
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </button>

        {/* CARDS LATERAIS — ENTRADAS E SAÍDAS */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <MetricCard
            label="Entradas"
            count={incomeCount}
            value={formatCurrency(totalEntradas)}
            valueClassName="text-income"
            icon={<ArrowUpCircle className="h-4.5 w-4.5 text-income" />}
            iconClassName="bg-income-muted ring-1 ring-income/15"
            highlight={
              topEntrada
                ? `Principal: ${topEntrada.name} (${formatCurrency(topEntrada.value)})`
                : "Sem entradas no período"
            }
            onClick={() => setEntradaOpen(true)}
            footer={
              <Delta
                current={totalEntradas}
                previous={prevEntradas}
                goodWhenUp
                previousLabel={previousLabel}
              />
            }
          />

          <MetricCard
            label="Saídas"
            count={expenseCount}
            value={formatCurrency(totalSaidas)}
            valueClassName="text-expense"
            icon={<ArrowDownCircle className="h-4.5 w-4.5 text-expense" />}
            iconClassName="bg-expense-muted ring-1 ring-expense/15"
            highlight={
              topSaida
                ? `Maior gasto: ${topSaida.name} (${formatCurrency(topSaida.value)})`
                : "Sem despesas no período"
            }
            onClick={() => setSaidaOpen(true)}
            footer={
              <Delta
                current={totalSaidas}
                previous={prevSaidas}
                goodWhenUp={false}
                previousLabel={previousLabel}
              />
            }
          />
        </div>
      </div>

      {/* MODAL — ENTRADAS */}
      <ReportDialog
        open={entradaOpen}
        onOpenChange={setEntradaOpen}
        title="Relatório de Entradas"
        titleClassName="text-income"
        icon={<ArrowUpCircle className="h-5 w-5" />}
        periodLabel={periodLabel}
        total={totalEntradas}
        totalClassName="border border-income/20 bg-income-muted/60 text-income"
        pieData={dadosPizzaEntrada}
        pieTitle="Entradas por Categoria"
        barData={dadosBarrasEntrada}
        barTitle="Entradas por Dia"
        barColor={INCOME_COLOR}
        emptyText="Sem entradas neste período."
      />

      {/* MODAL — SAÍDAS */}
      <ReportDialog
        open={saidaOpen}
        onOpenChange={setSaidaOpen}
        title="Relatório de Saídas"
        titleClassName="text-expense"
        icon={<ArrowDownCircle className="h-5 w-5" />}
        periodLabel={periodLabel}
        total={totalSaidas}
        totalClassName="border border-expense/20 bg-expense-muted/60 text-expense"
        pieData={dadosPizzaSaida}
        pieTitle="Para onde vai seu dinheiro?"
        barData={dadosBarrasSaida}
        barTitle="Gastos por Dia"
        barColor={EXPENSE_COLOR}
        emptyText="Sem despesas neste período."
      />

      {/* MODAL — SALDO */}
      <Dialog open={saldoOpen} onOpenChange={setSaldoOpen}>
        <DialogContent className="w-[95vw] max-w-[620px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              Balanço · {periodLabel}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div
              className={cn(
                "rounded-xl border p-6 text-center",
                saldoAtual >= 0
                  ? "border-income/25 bg-income-muted/60"
                  : "border-expense/25 bg-expense-muted/60"
              )}
            >
              <div className="mb-1.5 flex items-center justify-center gap-2">
                {saldoAtual >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-income" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-expense" />
                )}
                <span
                  className={cn(
                    "text-xs font-semibold uppercase tracking-wider",
                    saldoAtual >= 0 ? "text-income" : "text-expense"
                  )}
                >
                  {saldoAtual >= 0 ? "Saldo Positivo" : "Saldo Negativo"}
                </span>
              </div>
              <p
                className={cn(
                  "text-3xl font-bold tracking-tight tabular-nums sm:text-4xl",
                  saldoAtual >= 0 ? "text-income" : "text-expense"
                )}
              >
                {formatCurrency(saldoAtual)}
              </p>
              {taxaPoupanca !== null && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {saldoAtual >= 0
                    ? `Você guardou ${taxaPoupanca.toFixed(1).replace(".", ",")}% das suas entradas`
                    : `Seus gastos excedem as entradas em ${formatCurrency(Math.abs(saldoAtual))}`}
                </p>
              )}
            </div>

            {cardSummary && (cardSummary.paid > 0 || cardSummary.pending > 0) && (
              <div className="rounded-xl border border-border/70 bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground space-y-1.5">
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <CreditCardIcon className="h-3.5 w-3.5 text-primary" />
                  Como o cartão entra no saldo
                </p>
                <p>
                  Compras no crédito só saem do saldo no dia do vencimento da
                  fatura. As faturas que já venceram neste período somam{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatCurrency(cardSummary.paid)}
                  </strong>{" "}
                  (já incluídas nas saídas).
                </p>
                {cardSummary.pending > 0 && (
                  <p>
                    Outros{" "}
                    <strong className="text-foreground tabular-nums">
                      {formatCurrency(cardSummary.pending)}
                    </strong>{" "}
                    já foram gastos no cartão e ainda vão sair da conta
                    {cardSummary.nextDue
                      ? ` (próximo vencimento em ${formatShortDate(cardSummary.nextDue)})`
                      : ""}
                    . Descontando isso, sobram{" "}
                    <strong
                      className={cn(
                        "tabular-nums",
                        saldoAtual - cardSummary.pending < 0
                          ? "text-expense"
                          : "text-income"
                      )}
                    >
                      {formatCurrency(saldoAtual - cardSummary.pending)}
                    </strong>
                    .
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-income/20 bg-income-muted/40 p-4 text-center">
                <ArrowUpCircle className="mx-auto mb-1 h-4.5 w-4.5 text-income" />
                <p className="text-xs font-medium text-income">Entradas</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-income">
                  {formatCurrency(totalEntradas)}
                </p>
              </div>
              <div className="rounded-xl border border-expense/20 bg-expense-muted/40 p-4 text-center">
                <ArrowDownCircle className="mx-auto mb-1 h-4.5 w-4.5 text-expense" />
                <p className="text-xs font-medium text-expense">Saídas</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-expense">
                  {formatCurrency(totalSaidas)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-foreground">
                Comparativo Entradas vs Saídas
              </h3>
              {totalEntradas > 0 || totalSaidas > 0 ? (
                <div className="h-[160px] sm:h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dadosComparativo} layout="vertical">
                      <CartesianGrid
                        horizontal={false}
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                      />
                      <XAxis
                        type="number"
                        tickFormatter={(v) => `R$${v}`}
                        fontSize={11}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--muted-foreground)" }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        fontSize={12}
                        width={70}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--foreground)" }}
                      />
                      <Tooltip
                        formatter={(v) => formatCurrency(Number(v))}
                        contentStyle={CHART_TOOLTIP_STYLE}
                        cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                      />
                      <Bar dataKey="valor" radius={[0, 6, 6, 0]} barSize={28}>
                        {dadosComparativo.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyChart text="Sem transações neste período." />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// --- Subcomponentes ---------------------------------------------------------

function MetricCard({
  label,
  count,
  value,
  valueClassName,
  icon,
  iconClassName,
  highlight,
  footer,
  onClick,
}: {
  label: string;
  count: number;
  value: string;
  valueClassName?: string;
  icon: React.ReactNode;
  iconClassName: string;
  highlight: string;
  footer: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group surface-card cursor-pointer rounded-2xl p-5 flex flex-col justify-between text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">{label}</span>
            {count > 0 && (
              <Badge variant="muted" size="sm">
                {count}
              </Badge>
            )}
          </div>
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", iconClassName)}>
            {icon}
          </div>
        </div>

        <div className={cn("mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums", valueClassName)}>
          {value}
        </div>

        <div className="mt-2 flex min-h-5 items-center">{footer}</div>
      </div>

      <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{highlight}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
    </button>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-[120px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function ReportDialog({
  open,
  onOpenChange,
  title,
  titleClassName,
  icon,
  periodLabel,
  total,
  totalClassName,
  pieData,
  pieTitle,
  barData,
  barTitle,
  barColor,
  emptyText,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  titleClassName: string;
  icon: React.ReactNode;
  periodLabel: string;
  total: number;
  totalClassName: string;
  pieData: { name: string; value: number }[];
  pieTitle: string;
  barData: { name: string; total: number }[];
  barTitle: string;
  barColor: string;
  emptyText: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-[740px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className={cn("flex items-center gap-2", titleClassName)}>
            {icon}
            {title} · {periodLabel}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className={cn("rounded-xl p-4 text-center", totalClassName)}>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-85">
              Total ({periodLabel})
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
              {formatCurrency(total)}
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">{pieTitle}</h3>
            {pieData.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr] items-center">
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        outerRadius="85%"
                        innerRadius="54%"
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {pieData.map((_, i) => (
                          <Cell
                            key={i}
                            fill={CHART_COLORS[i % CHART_COLORS.length]}
                            stroke="var(--card)"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => formatCurrency(Number(v))}
                        contentStyle={CHART_TOOLTIP_STYLE}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <ul className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                  {pieData.map((item, i) => {
                    const pct = total > 0 ? (item.value / total) * 100 : 0;
                    return (
                      <li
                        key={item.name}
                        className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                            }}
                          />
                          <span className="truncate font-medium text-foreground">
                            {item.name}
                          </span>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <span className="font-semibold text-foreground">
                            {formatCurrency(item.value)}
                          </span>
                          <span className="ml-1.5 text-muted-foreground">
                            ({pct.toFixed(0)}%)
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <EmptyChart text={emptyText} />
            )}
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">{barTitle}</h3>
            {barData.length > 0 ? (
              <div className="h-[190px] sm:h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="name"
                      fontSize={11}
                      tickMargin={6}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      fontSize={11}
                      tickFormatter={(v) => `R$${v}`}
                      width={60}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    <Tooltip
                      formatter={(v) => formatCurrency(Number(v))}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    />
                    <Bar dataKey="total" fill={barColor} radius={[5, 5, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyChart text={emptyText} />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
