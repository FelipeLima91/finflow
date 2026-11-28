"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  BarChart3,
  PieChart as PieChartIcon,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { PeriodFilter } from "@/components/period-filter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import {
  extractInvestmentType,
  getCategoryIcon,
  isInvestmentCategory,
} from "@/lib/constants";
import { cn, parseLocalDate } from "@/lib/utils";
import {
  defaultPeriod,
  filterByPeriod,
  formatCurrency,
  monthKey,
  monthLabel,
  monthOptions,
  periodLabel,
  sumBalance,
  sumExpense,
  sumIncome,
  type Period,
} from "@/lib/period";
import {
  LocalTransactionService,
  SupabaseTransactionService,
} from "@/services/transactionService";
import { Transaction } from "@/types";

const CHART_COLORS = [
  "#2563eb",
  "#0891b2",
  "#10b981",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#14b8a6",
  "#3b82f6",
  "#ef4444",
  "#84cc16",
];

const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "10px",
  color: "var(--popover-foreground)",
  boxShadow: "var(--shadow-md)",
  fontSize: "12px",
};

export default function DashboardPage() {
  const router = useRouter();
  const [transacoes, setTransacoes] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [period, setPeriod] = useState<Period>("all");
  const [categoryTab, setCategoryTab] = useState<"expense" | "income">("expense");

  useEffect(() => {
    async function load() {
      const guestMode = localStorage.getItem("isGuest") === "true";
      if (guestMode) {
        setIsGuest(true);
        const data = await LocalTransactionService.getAll();
        const list = data || [];
        setTransacoes(list);
        setPeriod(defaultPeriod(list));
        setIsLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      const data = await SupabaseTransactionService.getAll();
      const list = data || [];
      setTransacoes(list);
      setPeriod(defaultPeriod(list));
      setIsLoading(false);
    }
    load();
  }, [router]);

  const handleGuestLogout = () => {
    localStorage.removeItem("isGuest");
    localStorage.removeItem("finflow_guest_transactions");
    localStorage.removeItem("finflow_guest_session_start");
    router.replace("/login");
  };

  const mesesDisponiveis = useMemo(() => monthOptions(transacoes), [transacoes]);
  const transacoesDoPeriodo = useMemo(
    () => filterByPeriod(transacoes, period),
    [transacoes, period]
  );

  const totalEntradas = useMemo(
    () => sumIncome(transacoesDoPeriodo),
    [transacoesDoPeriodo]
  );
  const totalSaidas = useMemo(
    () => sumExpense(transacoesDoPeriodo),
    [transacoesDoPeriodo]
  );
  const saldoAtual = useMemo(
    () => sumBalance(transacoesDoPeriodo),
    [transacoesDoPeriodo]
  );
  const taxaPoupanca =
    totalEntradas > 0 ? (saldoAtual / totalEntradas) * 100 : null;

  // Categorias (Saídas ou Entradas)
  const dadosCategorias = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transacoesDoPeriodo) {
      if (t.type !== categoryTab) continue;
      map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [transacoesDoPeriodo, categoryTab]);

  const totalCategoria = categoryTab === "expense" ? totalSaidas : totalEntradas;

  // Fluxo por dia (Entradas vs Saídas nos últimos dias com movimentação)
  const dadosDiarios = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; entradas: number; saidas: number }
    >();
    for (const t of transacoesDoPeriodo) {
      const d = parseLocalDate(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(d.getDate()).padStart(2, "0")}`;
      const name = d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      });
      const entry = map.get(key) ?? { key, name, entradas: 0, saidas: 0 };
      if (t.type === "income") entry.entradas += Number(t.amount);
      else entry.saidas += Number(t.amount);
      map.set(key, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-14);
  }, [transacoesDoPeriodo]);

  // Evolução mensal (últimos 6 meses)
  const dadosMensais = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; entradas: number; saidas: number }
    >();
    for (const t of transacoes) {
      const key = monthKey(t.date);
      const entry = map.get(key) ?? {
        key,
        name: monthLabel(key),
        entradas: 0,
        saidas: 0,
      };
      if (t.type === "income") entry.entradas += Number(t.amount);
      else entry.saidas += Number(t.amount);
      map.set(key, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6);
  }, [transacoes]);

  // Investimentos separados por tipo (CDB, Tesouro Direto, Ações, FII, etc.)
  const dadosInvestimentos = useMemo(() => {
    const map = new Map<
      string,
      { typeName: string; category: string; aportes: number; resgates: number }
    >();
    let totalAportes = 0;
    let totalResgates = 0;

    for (const t of transacoesDoPeriodo) {
      if (!isInvestmentCategory(t.category)) continue;
      const typeName = extractInvestmentType(t.category) || "Geral";
      const entry = map.get(typeName) ?? {
        typeName,
        category: t.category,
        aportes: 0,
        resgates: 0,
      };
      const val = Number(t.amount);
      if (t.type === "expense") {
        entry.aportes += val;
        totalAportes += val;
      } else {
        entry.resgates += val;
        totalResgates += val;
      }
      map.set(typeName, entry);
    }

    const items = Array.from(map.values()).sort(
      (a, b) => b.aportes + b.resgates - (a.aportes + a.resgates)
    );
    return { items, totalAportes, totalResgates };
  }, [transacoesDoPeriodo]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header isGuest={isGuest} onGuestLogout={handleGuestLogout} />
        <main className="flex-1 px-3 py-6 sm:px-4 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <Skeleton className="h-9 w-64" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <Skeleton className="h-[360px] rounded-xl" />
              <Skeleton className="h-[360px] rounded-xl" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header isGuest={isGuest} onGuestLogout={handleGuestLogout} />

      <main className="flex-1 px-3 py-6 sm:px-4 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Cabeçalho da página + filtro de período */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon-sm" asChild>
                <Link href="/" aria-label="Voltar para visão geral">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Relatórios & Gráficos
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Análise detalhada · {periodLabel(period)}
                </p>
              </div>
            </div>

            <PeriodFilter
              value={period}
              onChange={setPeriod}
              options={mesesDisponiveis}
            />
          </div>

          {/* Faixa rápida de KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <div className="surface-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Entradas</span>
                <ArrowUpCircle className="h-4 w-4 text-income" />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-bold tabular-nums text-income">
                {formatCurrency(totalEntradas)}
              </p>
            </div>

            <div className="surface-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Saídas</span>
                <ArrowDownCircle className="h-4 w-4 text-expense" />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-bold tabular-nums text-expense">
                {formatCurrency(totalSaidas)}
              </p>
            </div>

            <div className="surface-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Saldo</span>
                <Wallet className="h-4 w-4 text-primary" />
              </div>
              <p
                className={cn(
                  "mt-2 text-lg sm:text-xl font-bold tabular-nums",
                  saldoAtual >= 0 ? "text-foreground" : "text-expense"
                )}
              >
                {formatCurrency(saldoAtual)}
              </p>
            </div>

            <div className="surface-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Taxa de poupança</span>
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
              <p
                className={cn(
                  "mt-2 text-lg sm:text-xl font-bold tabular-nums",
                  taxaPoupanca === null
                    ? "text-muted-foreground"
                    : taxaPoupanca >= 0
                    ? "text-income"
                    : "text-expense"
                )}
              >
                {taxaPoupanca !== null
                  ? `${taxaPoupanca.toFixed(1).replace(".", ",")}%`
                  : "—"}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* GRÁFICO 1: DISTRIBUIÇÃO POR CATEGORIA */}
            <div className="surface-card p-5 md:p-6 flex flex-col">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Por categoria
                  </h2>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Tipo de categoria"
                  className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/60 p-0.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={categoryTab === "expense"}
                    onClick={() => setCategoryTab("expense")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                      categoryTab === "expense"
                        ? "bg-card text-expense shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Saídas
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={categoryTab === "income"}
                    onClick={() => setCategoryTab("income")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                      categoryTab === "income"
                        ? "bg-card text-income shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Entradas
                  </button>
                </div>
              </div>

              {dadosCategorias.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-4 items-center flex-1">
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dadosCategorias}
                          cx="50%"
                          cy="50%"
                          outerRadius="82%"
                          innerRadius="54%"
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {dadosCategorias.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={CHART_COLORS[index % CHART_COLORS.length]}
                              stroke="var(--card)"
                              strokeWidth={2}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatCurrency(Number(value))}
                          contentStyle={CHART_TOOLTIP_STYLE}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <ul className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {dadosCategorias.map((item, i) => {
                      const pct =
                        totalCategoria > 0
                          ? (item.value / totalCategoria) * 100
                          : 0;
                      return (
                        <li
                          key={item.name}
                          className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  CHART_COLORS[i % CHART_COLORS.length],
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
                <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                  Sem {categoryTab === "expense" ? "despesas" : "entradas"} neste período.
                </div>
              )}
            </div>

            {/* GRÁFICO 2: FLUXO DIÁRIO */}
            <div className="surface-card p-5 md:p-6 flex flex-col">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Fluxo por dia
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-income" />
                    Entradas
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-expense" />
                    Saídas
                  </span>
                </div>
              </div>

              {dadosDiarios.length > 0 ? (
                <div className="h-[240px] flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dadosDiarios}>
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="name"
                        fontSize={11}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--muted-foreground)" }}
                      />
                      <YAxis
                        fontSize={11}
                        tickFormatter={(value) => `R$${value}`}
                        width={56}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--muted-foreground)" }}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          formatCurrency(Number(value)),
                          name === "entradas" ? "Entradas" : "Saídas",
                        ]}
                        contentStyle={CHART_TOOLTIP_STYLE}
                        cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                      />
                      <Bar
                        dataKey="entradas"
                        fill="var(--income)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        dataKey="saidas"
                        fill="var(--expense)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                  Sem movimentações neste período.
                </div>
              )}
            </div>
          </div>

          {/* GRÁFICO 3: EVOLUÇÃO MENSAL (quando há mais de 1 mês) */}
          {dadosMensais.length > 1 && (
            <div className="surface-card p-5 md:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Evolução mensal
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  Últimos {dadosMensais.length} meses com registro
                </span>
              </div>

              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dadosMensais}>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="name"
                      fontSize={11}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      fontSize={11}
                      tickFormatter={(value) => `R$${value}`}
                      width={60}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatCurrency(Number(value)),
                        name === "entradas" ? "Entradas" : "Saídas",
                      ]}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    />
                    <Bar
                      dataKey="entradas"
                      fill="var(--income)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="saidas"
                      fill="var(--expense)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* INVESTIMENTOS POR TIPO */}
          {dadosInvestimentos.items.length > 0 && (
            <div className="surface-card rounded-2xl p-5 md:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Investimentos por tipo
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    Aportado:{" "}
                    <strong className="text-foreground">
                      {formatCurrency(dadosInvestimentos.totalAportes)}
                    </strong>
                  </span>
                  {dadosInvestimentos.totalResgates > 0 && (
                    <span className="text-muted-foreground">
                      Resgatado:{" "}
                      <strong className="text-income">
                        {formatCurrency(dadosInvestimentos.totalResgates)}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {dadosInvestimentos.items.map((item, idx) => {
                  const pct =
                    dadosInvestimentos.totalAportes > 0
                      ? (item.aportes / dadosInvestimentos.totalAportes) * 100
                      : 0;
                  return (
                    <div
                      key={item.typeName}
                      className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:h-3.5 [&_svg]:w-3.5">
                            {getCategoryIcon(item.category)}
                          </span>
                          {item.typeName}
                        </span>
                        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                      <p className="text-base font-bold tabular-nums text-foreground">
                        {formatCurrency(item.aportes)}
                      </p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(item.aportes > 0 ? 6 : 0, pct)}%`,
                            backgroundColor:
                              CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                      </div>
                      {item.resgates > 0 && (
                        <p className="text-[11px] font-medium text-income tabular-nums">
                          +{formatCurrency(item.resgates)} resgatado
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}