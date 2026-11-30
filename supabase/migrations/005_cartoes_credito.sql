-- FinFlow — Cartões de crédito e faturas
--
-- Rode no SQL Editor do Supabase. É IDEMPOTENTE e ADITIVO:
-- pode rodar mais de uma vez e não apaga nenhum dado existente.
--
-- Ideia: uma compra no cartão guarda DUAS datas.
--   transactions.date          -> dia da compra (relatórios, categorias, limites)
--   transactions.card_due_date -> vencimento da fatura (quando sai da conta / saldo)
-- O app calcula card_due_date a partir do fechamento/vencimento do cartão.

-- 1. CARTÕES -----------------------------------------------------------------
create table if not exists public.credit_cards (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id() references public.households (id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 40),
  closing_day  int  not null check (closing_day between 1 and 31),
  due_day      int  not null check (due_day between 1 and 31),
  created_at   timestamptz not null default now()
);

alter table public.credit_cards enable row level security;

drop policy if exists "cards_household_select" on public.credit_cards;
create policy "cards_household_select" on public.credit_cards for select
  using (household_id = public.current_household_id());

drop policy if exists "cards_household_insert" on public.credit_cards;
create policy "cards_household_insert" on public.credit_cards for insert
  with check (household_id = public.current_household_id());

drop policy if exists "cards_household_update" on public.credit_cards;
create policy "cards_household_update" on public.credit_cards for update
  using (household_id = public.current_household_id())
  with check (household_id = public.current_household_id());

drop policy if exists "cards_household_delete" on public.credit_cards;
create policy "cards_household_delete" on public.credit_cards for delete
  using (household_id = public.current_household_id());

-- Limite do cartão (opcional). Em coluna separada para quem já rodou esta
-- migration antes do limite existir: rodar de novo só adiciona a coluna.
alter table public.credit_cards
  add column if not exists credit_limit numeric(12,2) check (credit_limit is null or credit_limit > 0);

-- Dono do cartão (Felipe, Patricia...). No "Por pessoa", a compra no cartão
-- conta como gasto do dono, não de quem lançou.
alter table public.credit_cards
  add column if not exists owner_id uuid references public.profiles (id) on delete set null;

-- O dono precisa ser membro da mesma household do cartão
-- Em UPDATE usa o household_id SALVO (old): este trigger roda antes do
-- trg_lock_card_household (ordem alfabética), então new.household_id ainda
-- seria o valor enviado na requisição.
create or replace function public.check_card_owner_household()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  hh uuid := case when tg_op = 'UPDATE' then old.household_id else new.household_id end;
begin
  if new.owner_id is not null and not exists (
    select 1 from public.household_members m
    where m.user_id = new.owner_id and m.household_id = hh
  ) then
    raise exception 'O dono do cartão precisa ser membro desta conta';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_check_card_owner on public.credit_cards;
create trigger trg_check_card_owner
  before insert or update of owner_id on public.credit_cards
  for each row execute function public.check_card_owner_household();

-- Impede mover o cartão para outra household via update
create or replace function public.lock_card_household()
returns trigger language plpgsql as $$
begin
  new.household_id := old.household_id;
  return new;
end;
$$;

drop trigger if exists trg_lock_card_household on public.credit_cards;
create trigger trg_lock_card_household
  before update on public.credit_cards
  for each row execute function public.lock_card_household();

-- 2. COLUNAS NA TRANSAÇÃO ----------------------------------------------------
-- on delete set null: remover um cartão NÃO apaga as compras; elas mantêm o
-- card_due_date e continuam saindo do saldo na data certa.
alter table public.transactions
  add column if not exists card_id uuid references public.credit_cards (id) on delete set null;

alter table public.transactions
  add column if not exists card_due_date date;

create index if not exists transactions_card_due_idx
  on public.transactions (card_id, card_due_date);

-- O cartão precisa ser da MESMA household da transação (evita apontar para
-- o cartão de outra conta via API).
-- Em UPDATE usa o household_id SALVO (old): este trigger roda antes do
-- trg_lock_transactions_ownership (ordem alfabética).
create or replace function public.check_transaction_card_household()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  hh uuid := case when tg_op = 'UPDATE' then old.household_id else new.household_id end;
begin
  if new.card_id is not null and not exists (
    select 1 from public.credit_cards c
    where c.id = new.card_id and c.household_id = hh
  ) then
    raise exception 'Cartão inválido para esta conta';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_check_transaction_card on public.transactions;
create trigger trg_check_transaction_card
  before insert or update of card_id on public.transactions
  for each row execute function public.check_transaction_card_household();

-- 3. REALTIME ----------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.credit_cards;
exception
  when duplicate_object then null;
  when others then null;
end $$;
