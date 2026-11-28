import { supabase } from "@/lib/supabase";
import { CategoryBudget, RecurringTemplate } from "@/types";

const LOCAL_BUDGETS_KEY = "finflow_budgets";
const LOCAL_RECURRING_KEY = "finflow_recurring";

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
