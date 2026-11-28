-- FinFlow — Orçamentos por categoria, Lançamentos recorrentes e Realtime
--
-- Rode no SQL Editor do Supabase. É IDEMPOTENTE e ADITIVO:
-- pode rodar mais de uma vez e não apaga nenhum dado existente.

-- 1. ORÇAMENTOS POR CATEGORIA ------------------------------------------------
create table if not exists public.category_budgets (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null default public.current_household_id() references public.households (id) on delete cascade,
  category      text not null,
  monthly_limit numeric(12,2) not null check (monthly_limit > 0),
  created_at    timestamptz not null default now(),
  unique (household_id, category)
);

alter table public.category_budgets enable row level security;

drop policy if exists "budgets_household_select" on public.category_budgets;
create policy "budgets_household_select" on public.category_budgets for select
  using (household_id = public.current_household_id());

drop policy if exists "budgets_household_insert" on public.category_budgets;
create policy "budgets_household_insert" on public.category_budgets for insert
  with check (household_id = public.current_household_id());

drop policy if exists "budgets_household_update" on public.category_budgets;
create policy "budgets_household_update" on public.category_budgets for update
  using (household_id = public.current_household_id())
  with check (household_id = public.current_household_id());

drop policy if exists "budgets_household_delete" on public.category_budgets;
create policy "budgets_household_delete" on public.category_budgets for delete
  using (household_id = public.current_household_id());

-- 2. LANÇAMENTOS RECORRENTES / FIXOS -----------------------------------------
create table if not exists public.recurring_transactions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id() references public.households (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description  text not null,
  amount       numeric(12,2) not null check (amount > 0),
  type         text not null check (type in ('income', 'expense')),
  category     text not null,
  day_of_month int not null default 5 check (day_of_month between 1 and 31),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

alter table public.recurring_transactions enable row level security;

drop policy if exists "recurring_household_select" on public.recurring_transactions;
create policy "recurring_household_select" on public.recurring_transactions for select
  using (household_id = public.current_household_id());

drop policy if exists "recurring_household_insert" on public.recurring_transactions;
create policy "recurring_household_insert" on public.recurring_transactions for insert
  with check (household_id = public.current_household_id() and user_id = auth.uid());

drop policy if exists "recurring_household_update" on public.recurring_transactions;
create policy "recurring_household_update" on public.recurring_transactions for update
  using (household_id = public.current_household_id())
  with check (household_id = public.current_household_id());

drop policy if exists "recurring_household_delete" on public.recurring_transactions;
create policy "recurring_household_delete" on public.recurring_transactions for delete
  using (household_id = public.current_household_id());

-- 3. REALTIME PARA TRANSAÇÕES ------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception
  when duplicate_object then null;
  when others then null;
end $$;
