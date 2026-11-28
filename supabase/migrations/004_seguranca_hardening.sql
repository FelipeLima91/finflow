-- FinFlow — Hardening de Segurança (constraints, imutabilidade e privilégios)
--
-- Rode no SQL Editor do Supabase. É IDEMPOTENTE e ADITIVO:
-- protege contra payloads inválidos via API REST e impede adulteração de autoria.

-- 1. Impede alterar user_id ou household_id em UPDATEs ------------------------
create or replace function public.lock_row_ownership()
returns trigger language plpgsql as $$
begin
  new.user_id := old.user_id;
  new.household_id := old.household_id;
  return new;
end;
$$;

drop trigger if exists trg_lock_transactions_ownership on public.transactions;
create trigger trg_lock_transactions_ownership
  before update on public.transactions
  for each row execute function public.lock_row_ownership();

drop trigger if exists trg_lock_recurring_ownership on public.recurring_transactions;
create trigger trg_lock_recurring_ownership
  before update on public.recurring_transactions
  for each row execute function public.lock_row_ownership();

-- 2. Constraints de integridade e tamanho máximo de texto --------------------
-- Valor sempre positivo em transactions (evita valores negativos ou zero via API)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_amount_positive'
  ) then
    alter table public.transactions
      add constraint transactions_amount_positive check (amount > 0);
  end if;
end $$;

-- Limite de tamanho para descrição e categoria (anti-payload abusivo)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_description_len'
  ) then
    alter table public.transactions
      add constraint transactions_description_len check (char_length(trim(description)) between 1 and 200);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'transactions_category_len'
  ) then
    alter table public.transactions
      add constraint transactions_category_len check (char_length(trim(category)) between 1 and 80);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_display_name_len'
  ) then
    alter table public.profiles
      add constraint profiles_display_name_len check (display_name is null or char_length(trim(display_name)) <= 80);
  end if;
end $$;

-- 3. Restringe execução de helper SECURITY DEFINER apenas para autenticados --
revoke all on function public.current_household_id() from public;
grant execute on function public.current_household_id() to authenticated;
