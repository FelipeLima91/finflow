import { supabase } from "@/lib/supabase";
import { isMissingColumnError } from "@/services/transactionService";

const MIGRATION_006_MSG =
  "Para salvar cores, rode a migration 006_cores.sql no Supabase.";
import { CategoryBudget, CreditCard, Profile, RecurringTemplate } from "@/types";

const LOCAL_BUDGETS_KEY = "finflow_budgets";
const LOCAL_RECURRING_KEY = "finflow_recurring";
export const LOCAL_CARDS_KEY = "finflow_credit_cards";

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (error.message?.includes("does not exist") ?? false) ||
    (error.message?.includes("Could not find the table") ?? false)
  );
}

function readLocal<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(items));
}

// --- ORÇAMENTOS POR CATEGORIA ------------------------------------------------

export async function getBudgets(isGuest: boolean): Promise<{
  items: CategoryBudget[];
  usingLocalFallback: boolean;
}> {
  if (isGuest) {
    return { items: readLocal<CategoryBudget>(LOCAL_BUDGETS_KEY), usingLocalFallback: false };
  }

  const { data, error } = await supabase
    .from("category_budgets")
    .select("id, category, monthly_limit")
    .order("category");

  if (isMissingTableError(error)) {
    return {
      items: readLocal<CategoryBudget>(LOCAL_BUDGETS_KEY),
      usingLocalFallback: true,
    };
  }

  if (error) {
    console.error("[finflow] Falha ao buscar orçamentos:", error.message, error);
    return { items: [], usingLocalFallback: false };
  }

  return { items: (data as CategoryBudget[]) || [], usingLocalFallback: false };
}

export async function upsertBudget(
  isGuest: boolean,
  category: string,
  monthlyLimit: number
): Promise<void> {
  if (isGuest) {
    const current = readLocal<CategoryBudget>(LOCAL_BUDGETS_KEY);
    const existing = current.find((b) => b.category === category);
    const updated = existing
      ? current.map((b) =>
          b.category === category ? { ...b, monthly_limit: monthlyLimit } : b
        )
      : [...current, { id: crypto.randomUUID(), category, monthly_limit: monthlyLimit }];
    writeLocal(LOCAL_BUDGETS_KEY, updated);
    return;
  }

  // Verifica se já existe orçamento para esta categoria na household
  const { data: existing, error: selectErr } = await supabase
    .from("category_budgets")
    .select("id")
    .eq("category", category)
    .maybeSingle();

  if (isMissingTableError(selectErr)) {
    await upsertBudget(true, category, monthlyLimit);
    return;
  }

  if (existing) {
    const { error } = await supabase
      .from("category_budgets")
      .update({ monthly_limit: monthlyLimit })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("category_budgets")
      .insert({ category, monthly_limit: monthlyLimit });
    if (error) throw new Error(error.message);
  }
}

export async function deleteBudget(isGuest: boolean, id: string): Promise<void> {
  if (isGuest) {
    const current = readLocal<CategoryBudget>(LOCAL_BUDGETS_KEY);
    writeLocal(
      LOCAL_BUDGETS_KEY,
      current.filter((b) => b.id !== id)
    );
    return;
  }

  const { error } = await supabase.from("category_budgets").delete().eq("id", id);
  if (isMissingTableError(error)) {
    await deleteBudget(true, id);
    return;
  }
  if (error) throw new Error(error.message);
}

// --- LANÇAMENTOS RECORRENTES / FIXOS -----------------------------------------

export async function getRecurringTemplates(isGuest: boolean): Promise<{
  items: RecurringTemplate[];
  usingLocalFallback: boolean;
}> {
  if (isGuest) {
    return {
      items: readLocal<RecurringTemplate>(LOCAL_RECURRING_KEY),
      usingLocalFallback: false,
    };
  }

  const { data, error } = await supabase
    .from("recurring_transactions")
    .select("id, description, amount, type, category, day_of_month, active")
    .order("day_of_month");

  if (isMissingTableError(error)) {
    return {
      items: readLocal<RecurringTemplate>(LOCAL_RECURRING_KEY),
      usingLocalFallback: true,
    };
  }

  if (error) {
    console.error("[finflow] Falha ao buscar recorrências:", error.message, error);
    return { items: [], usingLocalFallback: false };
  }

  return { items: (data as RecurringTemplate[]) || [], usingLocalFallback: false };
}

export async function createRecurringTemplate(
  isGuest: boolean,
  template: Omit<RecurringTemplate, "id" | "active">
): Promise<void> {
  if (isGuest) {
    const current = readLocal<RecurringTemplate>(LOCAL_RECURRING_KEY);
    writeLocal(LOCAL_RECURRING_KEY, [
      ...current,
      { ...template, id: crypto.randomUUID(), active: true },
    ]);
    return;
  }

  const { error } = await supabase
    .from("recurring_transactions")
    .insert({ ...template, active: true });

  if (isMissingTableError(error)) {
    await createRecurringTemplate(true, template);
    return;
  }
  if (error) throw new Error(error.message);
}

export async function deleteRecurringTemplate(
  isGuest: boolean,
  id: string
): Promise<void> {
  if (isGuest) {
    const current = readLocal<RecurringTemplate>(LOCAL_RECURRING_KEY);
    writeLocal(
      LOCAL_RECURRING_KEY,
      current.filter((r) => r.id !== id)
    );
    return;
  }

  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("id", id);

  if (isMissingTableError(error)) {
    await deleteRecurringTemplate(true, id);
    return;
  }
  if (error) throw new Error(error.message);
}

// --- CARTÕES DE CRÉDITO ------------------------------------------------------

export async function getCreditCards(isGuest: boolean): Promise<{
  items: CreditCard[];
  usingLocalFallback: boolean;
}> {
  if (isGuest) {
    return { items: readLocal<CreditCard>(LOCAL_CARDS_KEY), usingLocalFallback: false };
  }

  const cardsQuery = (cols: string) =>
    supabase.from("credit_cards").select(cols).order("name");
  let { data, error } = await cardsQuery(
    "id, name, closing_day, due_day, credit_limit, owner_id, color"
  );
  if (isMissingColumnError(error, "color")) {
    ({ data, error } = await cardsQuery(
      "id, name, closing_day, due_day, credit_limit, owner_id"
    ));
  }

  if (isMissingTableError(error)) {
    return { items: readLocal<CreditCard>(LOCAL_CARDS_KEY), usingLocalFallback: true };
  }

  if (error) {
    console.error("[finflow] Falha ao buscar cartões:", error.message, error);
    return { items: [], usingLocalFallback: false };
  }

  return { items: (data as unknown as CreditCard[]) || [], usingLocalFallback: false };
}

/**
 * Grava o cartão; se o banco ainda não tem a coluna `color` (migration 006),
 * tenta de novo sem ela quando nenhuma cor foi escolhida, ou explica o que falta.
 */
async function writeCard(
  write: (payload: Omit<CreditCard, "id">) => PromiseLike<{ error: { code?: string; message: string } | null }>,
  card: Omit<CreditCard, "id">
): Promise<{ code?: string; message: string } | null> {
  const { error } = await write(card);
  if (!isMissingColumnError(error, "color")) return error;
  if (card.color) return { message: MIGRATION_006_MSG };
  const rest = { ...card };
  delete rest.color;
  return (await write(rest)).error;
}

export async function createCreditCard(
  isGuest: boolean,
  card: Omit<CreditCard, "id">
): Promise<void> {
  if (isGuest) {
    const current = readLocal<CreditCard>(LOCAL_CARDS_KEY);
    writeLocal(LOCAL_CARDS_KEY, [...current, { ...card, id: crypto.randomUUID() }]);
    return;
  }

  const error = await writeCard((c) => supabase.from("credit_cards").insert(c), card);
  if (isMissingTableError(error)) {
    // Sem a migration 005 o cartão até seria salvo localmente, mas a compra
    // não conseguiria gravar card_id/card_due_date no banco. Melhor avisar.
    throw new Error(
      "Rode a migration 005_cartoes_credito.sql no Supabase para usar cartões."
    );
  }
  if (error) throw new Error(error.message);
}

export async function updateCreditCard(
  isGuest: boolean,
  id: string,
  card: Omit<CreditCard, "id">
): Promise<void> {
  if (isGuest) {
    const current = readLocal<CreditCard>(LOCAL_CARDS_KEY);
    writeLocal(
      LOCAL_CARDS_KEY,
      current.map((c) => (c.id === id ? { ...c, ...card } : c))
    );
    return;
  }

  const error = await writeCard(
    (c) => supabase.from("credit_cards").update(c).eq("id", id),
    card
  );
  if (error) throw new Error(error.message);
}

export async function deleteCreditCard(isGuest: boolean, id: string): Promise<void> {
  if (isGuest) {
    const current = readLocal<CreditCard>(LOCAL_CARDS_KEY);
    writeLocal(
      LOCAL_CARDS_KEY,
      current.filter((c) => c.id !== id)
    );
    return;
  }

  const { error } = await supabase.from("credit_cards").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// --- MEMBROS DA CONTA CONJUNTA -----------------------------------------------

/** Pessoas da household (a RLS de profiles já limita aos membros). Vazio no modo visitante. */
export async function getHouseholdMembers(isGuest: boolean): Promise<Profile[]> {
  if (isGuest) return [];
  const profilesQuery = (cols: string) =>
    supabase.from("profiles").select(cols).order("display_name");
  let { data, error } = await profilesQuery("id, email, display_name, color");
  if (isMissingColumnError(error, "color")) {
    ({ data, error } = await profilesQuery("id, email, display_name"));
  }
  if (error) {
    console.error("[finflow] Falha ao buscar membros:", error.message, error);
    return [];
  }
  return (data as unknown as Profile[]) || [];
}
