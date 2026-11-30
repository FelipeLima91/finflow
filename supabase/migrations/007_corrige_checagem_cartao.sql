-- FinFlow — Correção de segurança nas checagens de cartão (revisão de segurança)
--
-- Rode no SQL Editor do Supabase se você JÁ rodou a 005. É idempotente.
-- (A 005 já foi atualizada com esta versão para instalações novas.)
--
-- Problema: os triggers de checagem rodam ANTES dos triggers que travam o
-- household_id (o Postgres dispara em ordem alfabética). Num UPDATE, a checagem
-- olhava o household_id enviado na requisição, não o salvo. Agora, em UPDATE,
-- ela usa old.household_id.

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
