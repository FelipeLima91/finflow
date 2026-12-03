import { supabase } from "@/lib/supabase";
import { Transaction } from "@/types";

export interface TransactionService {
  getAll: () => Promise<Transaction[]>;
  create: (data: Omit<Transaction, "id">) => Promise<void>;
  createMany: (data: Omit<Transaction, "id">[]) => Promise<void>;
  update: (id: string, data: Partial<Transaction>) => Promise<void>;
  delete: (id: string) => Promise<void>;
}

const LOCAL_STORAGE_KEY = "finflow_guest_transactions";

/** Coluna inexistente (migration ainda não rodada). */
export function isMissingColumnError(
  error: { code?: string; message?: string } | null,
  column: string
): boolean {
  if (!error) return false;
  const mentions = error.message?.includes(column) ?? false;
  return (error.code === "42703" || error.code === "PGRST204" || mentions) && mentions;
}

/** Erro do PostgREST quando o banco ainda não tem as colunas de cartão. */
function cardMigrationMessage(message: string): string {
  return /card_id|card_due_date/.test(message)
    ? "O banco ainda não tem suporte a cartões. Rode a migration 005_cartoes_credito.sql no Supabase."
    : message;
}
const GUEST_SESSION_KEY = "finflow_guest_session_start";

export const LocalTransactionService: TransactionService = {
  getAll: async () => {
    // Simula delay de rede
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Verifica expiração (24h)
    const sessionStart = localStorage.getItem(GUEST_SESSION_KEY);
    if (sessionStart) {
      const diff = Date.now() - Number(sessionStart);
      if (diff > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
        localStorage.removeItem(GUEST_SESSION_KEY);
        return [];
      }
    } else {
      localStorage.setItem(GUEST_SESSION_KEY, Date.now().toString());
    }

    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!data) return [];
    try {
      const parsed = JSON.parse(data);
      const list: Transaction[] = Array.isArray(parsed) ? parsed : [];
      return list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    } catch {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      return [];
    }
  },

  create: async (transaction) => {
    await LocalTransactionService.createMany([transaction]);
  },

  createMany: async (transactions) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const current = await LocalTransactionService.getAll();
    const created = transactions.map((t) => ({
      ...t,
      id: crypto.randomUUID(),
    }));
    const merged = [...created, ...current].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
  },

  update: async (id, transaction) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const current = await LocalTransactionService.getAll();
    const updated = current.map((t) => (t.id === id ? { ...t, ...transaction } : t));
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  },

  delete: async (id) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const current = await LocalTransactionService.getAll();
    const filtered = current.filter((t) => t.id !== id);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
  },
};

export const SupabaseTransactionService: TransactionService = {
  getAll: async () => {
    // Embute o perfil do autor via a FK transactions_author_fkey (user_id -> profiles.id).
    // A RLS já limita o resultado às transações da household do usuário logado.
    const query = (authorCols: string) =>
      supabase
        .from("transactions")
        .select(`*, author:profiles!transactions_author_fkey(${authorCols})`)
        .order("date", { ascending: false });

    let { data, error } = await query("id, email, display_name, color");
    // Sem a migration 006 (cores) a coluna profiles.color não existe: busca sem ela.
    if (isMissingColumnError(error, "color")) {
      ({ data, error } = await query("id, email, display_name"));
    }

    // Não engolir o erro: sem isso uma falha de RLS/schema vira "lista vazia"
    // silenciosa e fica impossível diagnosticar. Aqui só registramos (sem lançar)
    // para a tela não travar no skeleton — quem chama não trata exceção.
    if (error) {
      console.error("[finflow] Falha ao buscar transações:", error.message, error);
    }

    return (data as unknown as Transaction[]) || [];
  },

  create: async (transaction) => {
    await SupabaseTransactionService.createMany([transaction]);
  },

  createMany: async (transactions) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    // household_id vem do DEFAULT current_household_id() no banco.
    const rows = transactions.map((t) => ({
      ...t,
      user_id: user.id,
    }));

    const { error } = await supabase.from("transactions").insert(rows);

    if (error) {
      console.error("[finflow] Falha ao criar transação:", error.message, error);
      throw new Error(cardMigrationMessage(error.message));
    }
  },

  update: async (id, transaction) => {
    // `author` é um objeto embutido no select, não uma coluna real — enviá-lo
    // no update faria o Postgres recusar. Mantemos também o user_id original
    // (a autoria não muda só porque outra pessoa editou).
    const fields = { ...transaction };
    delete fields.author;
    delete fields.user_id;

    const { error } = await supabase.from("transactions").update(fields).eq("id", id);
    if (error) {
      console.error("[finflow] Falha ao atualizar transação:", error.message, error);
      throw new Error(cardMigrationMessage(error.message));
    }
  },

  delete: async (id) => {
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) {
      console.error("[finflow] Falha ao excluir transação:", error.message, error);
      throw new Error(error.message);
    }
  },
};
