-- FinFlow — Cores escolhidas pelo usuário (círculo da pessoa e cartão)
--
-- Rode no SQL Editor do Supabase. É IDEMPOTENTE e ADITIVO.
-- Sem esta migration o app continua funcionando, só sem as cores escolhidas.

do $$
begin
  -- Cor do círculo com as iniciais da pessoa
  alter table public.profiles add column if not exists color text;
  if not exists (select 1 from pg_constraint where conname = 'profiles_color_check') then
    alter table public.profiles add constraint profiles_color_check
      check (color is null or color in ('blue','green','red','amber','purple','pink','teal','orange','slate'));
  end if;

  -- Cor da etiqueta do cartão de crédito
  alter table public.credit_cards add column if not exists color text;
  if not exists (select 1 from pg_constraint where conname = 'credit_cards_color_check') then
    alter table public.credit_cards add constraint credit_cards_color_check
      check (color is null or color in ('blue','green','red','amber','purple','pink','teal','orange','slate'));
  end if;
end $$;
