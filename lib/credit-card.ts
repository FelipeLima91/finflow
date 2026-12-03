import { CreditCard, Profile, Transaction } from "@/types";
import { monthKey } from "@/lib/period";

/**
 * Regras de fatura de cartão de crédito.
 *
 * Uma compra no cartão tem DUAS datas:
 * - `date`: quando a compra foi feita (usada em relatórios de gasto, categorias e limites)
 * - `card_due_date`: vencimento da fatura em que ela cai (quando o dinheiro sai da conta)
 *
 * Convenção dos bancos brasileiros: a compra feita NO dia do fechamento (ou depois)
 * já vai para a fatura seguinte — por isso o "melhor dia de compra" é o dia do fechamento.
 */

const pad = (n: number) => String(n).padStart(2, "0");

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Normaliza (ano, mês 0-based possivelmente fora de 0..11) para um mês válido. */
function normalizeMonth(year: number, monthIndex: number): { year: number; monthIndex: number } {
  return {
    year: year + Math.floor(monthIndex / 12),
    monthIndex: ((monthIndex % 12) + 12) % 12,
  };
}

/** Data "YYYY-MM-DD" com o dia limitado ao fim do mês (dia 31 em fevereiro vira 28/29). */
function clampedDate(year: number, monthIndex: number, day: number): string {
  const n = normalizeMonth(year, monthIndex);
  const d = Math.min(day, lastDayOfMonth(n.year, n.monthIndex));
  return `${n.year}-${pad(n.monthIndex + 1)}-${pad(d)}`;
}

/** Quantos meses depois do fechamento a fatura vence (0 = mesmo mês, 1 = mês seguinte). */
function dueMonthOffset(card: Pick<CreditCard, "closing_day" | "due_day">): number {
  return card.due_day > card.closing_day ? 0 : 1;
}

/**
 * Vencimento ("YYYY-MM-DD") da fatura em que uma compra cai.
 *
 * @param purchaseDate data da compra ("YYYY-MM-DD" ou "YYYY-MM-DDTHH:mm:ss")
 * @param installmentIndex 0 para à vista / 1ª parcela; N para a parcela N+1 (N faturas depois)
 */
export function invoiceDueDate(
  purchaseDate: string,
  card: Pick<CreditCard, "closing_day" | "due_day">,
  installmentIndex = 0
): string {
  const [y, m, d] = purchaseDate.slice(0, 10).split("-").map(Number);
  const monthIndex = m - 1;

  const closingThisMonth = Math.min(card.closing_day, lastDayOfMonth(y, monthIndex));
  // Mês (0-based, relativo ao ano da compra) em que fecha a fatura da compra
  const closingMonth = d >= closingThisMonth ? monthIndex + 1 : monthIndex;

  return clampedDate(
    y,
    closingMonth + dueMonthOffset(card) + installmentIndex,
    card.due_day
  );
}

/** Data de fechamento ("YYYY-MM-DD") da fatura que vence em `dueDate`. */
export function invoiceClosingDate(
  dueDate: string,
  card: Pick<CreditCard, "closing_day" | "due_day">
): string {
  const [y, m] = dueDate.split("-").map(Number);
  return clampedDate(y, m - 1 - dueMonthOffset(card), card.closing_day);
}

/**
 * Data em que a transação afeta o saldo da conta:
 * - compra no cartão → vencimento da fatura
 * - qualquer outra → a própria data
 */
export function cashDate(t: Pick<Transaction, "date" | "card_due_date">): string {
  return t.card_due_date || t.date;
}

/** Mês ("YYYY-MM") em que a transação afeta o saldo da conta. */
export function cashMonthKey(t: Pick<Transaction, "date" | "card_due_date">): string {
  return monthKey(cashDate(t));
}

export const isCardTransaction = (t: Pick<Transaction, "card_due_date">) =>
  Boolean(t.card_due_date);

/**
 * Compra no cartão cuja fatura ainda não venceu: o dinheiro ainda não saiu da
 * conta. No dia do vencimento ela já conta como paga.
 */
export function isUnpaidCard(
  t: Pick<Transaction, "card_due_date">,
  today = todayKey()
): boolean {
  return Boolean(t.card_due_date) && (t.card_due_date as string) > today;
}

/**
 * Transações que JÁ afetaram o saldo no período ("all" ou "YYYY-MM").
 * Compras no cartão só entram a partir do dia do vencimento da fatura — não
 * no dia 1º do mês em que ela vence.
 */
export function filterByCashPeriod(
  transacoes: Transaction[],
  period: string,
  today = todayKey()
): Transaction[] {
  return transacoes.filter(
    (t) =>
      (period === "all" || cashMonthKey(t) === period) && !isUnpaidCard(t, today)
  );
}

/**
 * Compras no cartão do período que ainda vão sair da conta.
 * - Mês atual/futuro: feitas até o fim do mês e com fatura vencendo depois de hoje
 *   (inclui a fatura que vence ainda neste mês, ex.: dia 10).
 * - Mês passado: feitas no mês mas pagas em faturas de meses seguintes.
 * - "all": tudo cuja fatura ainda não venceu.
 */
export function pendingCardPurchases(
  transacoes: Transaction[],
  period: string,
  today = todayKey()
): Transaction[] {
  const cutoff =
    period === "all"
      ? today
      : [endOfMonthKey(period), today].sort()[0]; // o que vier primeiro
  return transacoes.filter(
    (t) =>
      t.type === "expense" &&
      Boolean(t.card_due_date) &&
      (period === "all" ||
        // comprada até o fim do mês e com fatura vencendo neste mês ou depois
        (monthKey(t.date) <= period && cashMonthKey(t) >= period)) &&
      (t.card_due_date as string) > cutoff
  );
}

/** "YYYY-MM-DD" de hoje no horário local. */
export function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "10/12" a partir de "2026-12-10". */
export function formatShortDate(dateKey: string): string {
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
}

/** Último dia ("YYYY-MM-DD") de um mês "YYYY-MM". */
export function endOfMonthKey(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return clampedDate(y, m - 1, 31);
}

/**
 * Quanto do limite está ocupado: compras do cartão cuja fatura ainda não venceu
 * (inclui parcelas futuras — o banco também segura o limite delas).
 */
export function cardOutstanding(
  transacoes: Transaction[],
  cardId: string,
  today = todayKey()
): number {
  return transacoes
    .filter(
      (t) =>
        t.type === "expense" &&
        t.card_id === cardId &&
        Boolean(t.card_due_date) &&
        (t.card_due_date as string) >= today
    )
    .reduce((acc, t) => acc + Number(t.amount), 0);
}

// --- Quem pagou ---------------------------------------------------------------

export interface Payer {
  key: string;
  author: Profile | null;
}

/** Nome curto para exibir (display_name ou parte do email). */
export function personName(p?: Profile | null): string {
  return p?.display_name?.trim() || p?.email?.split("@")[0] || "Sem nome";
}

/**
 * Monta a regra "quem pagou": compra em cartão com dono conta para o dono do
 * cartão; o resto conta para quem lançou.
 */
export function makePayerResolver(
  cards: CreditCard[],
  members: Profile[]
): (t: Transaction) => Payer {
  const ownerByCard = new Map(
    cards.filter((c) => c.owner_id).map((c) => [c.id, c.owner_id as string])
  );
  const memberById = new Map(members.map((m) => [m.id, m]));

  return (t) => {
    const ownerId = t.card_id ? ownerByCard.get(t.card_id) : undefined;
    if (ownerId) {
      return {
        key: ownerId,
        author:
          memberById.get(ownerId) ??
          (t.author?.id === ownerId ? t.author : null) ?? {
            id: ownerId,
            email: null,
            display_name: null,
          },
      };
    }
    return { key: t.author?.id ?? t.user_id ?? "desconhecido", author: t.author ?? null };
  };
}

// --- Faturas ----------------------------------------------------------------

export type InvoiceStatus = "paga" | "fechada" | "aberta" | "futura";

export interface Invoice {
  cardId: string;
  dueDate: string;
  closingDate: string;
  total: number;
  items: Transaction[];
  status: InvoiceStatus;
}

/**
 * Agrupa as compras de um cartão por fatura (vencimento), em ordem cronológica.
 *
 * Status (o app não registra o pagamento, então usa as datas):
 * - paga: o vencimento já passou
 * - fechada: já fechou e ainda vai vencer (valor não muda mais)
 * - aberta: é a fatura que está recebendo as compras de hoje
 * - futura: só parcelas de meses seguintes
 */
export function invoicesForCard(
  transacoes: Transaction[],
  card: CreditCard,
  today = todayKey()
): Invoice[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of transacoes) {
    if (t.card_id !== card.id || !t.card_due_date || t.type !== "expense") continue;
    const list = groups.get(t.card_due_date) ?? [];
    list.push(t);
    groups.set(t.card_due_date, list);
  }

  const openDue = invoiceDueDate(today, card);

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dueDate, items]) => {
      const closingDate = invoiceClosingDate(dueDate, card);
      let status: InvoiceStatus;
      if (dueDate < today) status = "paga";
      else if (dueDate === openDue) status = "aberta";
      else if (dueDate < openDue) status = "fechada";
      else status = "futura";

      return {
        cardId: card.id,
        dueDate,
        closingDate,
        status,
        items: [...items].sort((a, b) => b.date.localeCompare(a.date)),
        total: items.reduce((acc, t) => acc + Number(t.amount), 0),
      };
    });
}
