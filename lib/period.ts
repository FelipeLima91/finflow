import { CreditCard, Transaction } from "@/types";
import { parseLocalDate } from "@/lib/utils";

/** "all" para tudo, ou uma chave de mês no formato "YYYY-MM". */
export type Period = string;

export interface MonthOption {
  value: string;
  label: string;
}

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/** Chave "YYYY-MM" do mês atual no horário local. */
export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Chave "YYYY-MM" de uma data de transação. */
export function monthKey(date: string): string {
  const d = parseLocalDate(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
  const [year, month] = key.split("-");
  return `${MONTHS[Number(month) - 1]}/${year.slice(2)}`;
}

export function periodLabel(period: Period): string {
  return period === "all" ? "Tudo" : monthLabel(period);
}

/** Meses que possuem transação, dos mais recentes para os mais antigos. */
export function monthOptions(transacoes: Transaction[]): MonthOption[] {
  const keys = new Set(transacoes.map((t) => monthKey(t.date)));
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((value) => ({ value, label: monthLabel(value) }));
}

/**
 * Período padrão ao abrir o app:
 * 1) Mês atual, se tiver lançamentos nele
 * 2) Mês mais recente com lançamentos
 * 3) "all" quando não há lançamentos
 */
export function defaultPeriod(transacoes: Transaction[]): Period {
  const options = monthOptions(transacoes);
  if (options.length === 0) return "all";
  const curr = currentMonthKey();
  if (options.some((o) => o.value === curr)) return curr;
  return options[0].value;
}

export function filterByPeriod(transacoes: Transaction[], period: Period): Transaction[] {
  if (period === "all") return transacoes;
  return transacoes.filter((t) => monthKey(t.date) === period);
}

/** Mês anterior, usado no comparativo. Null quando não há base de comparação. */
export function previousPeriod(period: Period): string | null {
  if (period === "all") return null;
  const [year, month] = period.split("-").map(Number);
  // month é 1-based; new Date(y, month - 2) cai no mês anterior.
  const d = new Date(year, month - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Variação percentual. Null quando a base é zero (divisão impossível). */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Soma N meses a uma data local ("YYYY-MM-DDTHH:mm:ss" ou "YYYY-MM-DD"),
 * limitando ao último dia do mês destino (ex: 31/01 + 1 mês -> 28/02).
 */
export function addMonthsClamped(dateStr: string, monthsToAdd: number): string {
  const [datePart, timePart = "12:00:00"] = dateStr.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);

  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(
    clampedDay
  ).padStart(2, "0")}T${timePart}`;
}

/** Exporta transações para CSV compatível com Excel em PT-BR (BOM UTF-8 + `;`). */
export function exportTransactionsCsv(
  transacoes: Transaction[],
  label: string,
  cards: CreditCard[] = []
): void {
  const cardNames = new Map(cards.map((c) => [c.id, c.name]));
  const header = [
    "Data",
    "Descrição",
    "Categoria",
    "Tipo",
    "Valor",
    "Quem lançou",
    "Pagamento",
    "Vencimento da fatura",
  ];
  const escape = (v: string) => {
    // Neutraliza CSV Formula Injection (=CMD, +..., -..., @...) no Excel/Sheets
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const rows = transacoes.map((t) => {
    const date = parseLocalDate(t.date).toLocaleDateString("pt-BR");
    const typeLabel = t.type === "income" ? "Entrada" : "Saída";
    const amount = Number(t.amount).toFixed(2).replace(".", ",");
    const author =
      t.author?.display_name || t.author?.email?.split("@")[0] || "—";
    const payment = t.card_due_date
      ? `Cartão ${(t.card_id && cardNames.get(t.card_id)) || ""}`.trim()
      : "Conta";
    const dueDate = t.card_due_date
      ? parseLocalDate(t.card_due_date).toLocaleDateString("pt-BR")
      : "";
    return [date, t.description, t.category, typeLabel, amount, author, payment, dueDate]
      .map(escape)
      .join(";");
  });

  const csv = "\uFEFF" + [header.map(escape).join(";"), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.href = url;
  link.download = `finflow-${safeLabel}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Agregações de dinheiro -------------------------------------------------

export const sumIncome = (t: Transaction[]) =>
  t.filter((x) => x.type === "income").reduce((acc, x) => acc + Number(x.amount), 0);

export const sumExpense = (t: Transaction[]) =>
  t.filter((x) => x.type === "expense").reduce((acc, x) => acc + Number(x.amount), 0);

export const sumBalance = (t: Transaction[]) => sumIncome(t) - sumExpense(t);

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
