import { TRANSACTION_CATEGORIES } from "@/lib/constants";

export type TransactionCategory = keyof typeof TRANSACTION_CATEGORIES;

/** Espelho de auth.users no schema public — permite exibir quem lançou. */
export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  /** Cor escolhida para o círculo com as iniciais (ver lib/colors.ts). */
  color?: string | null;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string; // Manter string por enquanto para compatibilidade com o banco, mas idealmente seria TransactionCategory
  date: string;
  /** Quem lançou. Preenchido pelo banco (default auth.uid()). Ausente no modo visitante. */
  user_id?: string | null;
  /** Perfil do autor, embutido no select. Ausente no modo visitante. */
  author?: Profile | null;
  /** Cartão de crédito usado na compra. Null = débito/Pix/dinheiro (sai da conta na hora). */
  card_id?: string | null;
  /**
   * Vencimento ("YYYY-MM-DD") da fatura em que a compra cai — é quando o valor
   * sai da conta. `date` continua sendo o dia da compra.
   */
  card_due_date?: string | null;
}

export interface CreditCard {
  id: string;
  name: string;
  /** Dia do mês em que a fatura fecha (compras a partir dele vão para a próxima). */
  closing_day: number;
  /** Dia do mês em que a fatura vence (quando o valor sai da conta). */
  due_day: number;
  /** Limite total do cartão (opcional). */
  credit_limit?: number | null;
  /** Dono do cartão (profiles.id). Compras nele contam como pagas por essa pessoa no acerto. */
  owner_id?: string | null;
  /** Cor da etiqueta do cartão (ver lib/colors.ts). */
  color?: string | null;
}

export interface CategoryBudget {
  id: string;
  category: string;
  monthly_limit: number;
}

export interface RecurringTemplate {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  day_of_month: number;
  active: boolean;
}
