-- Correção de permissões para edição dos dados básicos da loja.
-- Execute depois de schema.sql e dos demais patches existentes.

-- O lojista pode editar somente nome e WhatsApp.
-- A coluna ativa continua disponível ao revendedor para suspender/reativar lojas.
revoke update on table public.lojas from public, anon, authenticated;
grant update (nome, whatsapp, ativa) on table public.lojas to authenticated;

drop policy if exists "lojas: equipe atualiza dados básicos" on public.lojas;
create policy "lojas: equipe atualiza dados básicos"
on public.lojas for update to authenticated
using (public.is_loja_member(id))
with check (public.is_loja_member(id));

-- Mesmo com a permissão de coluna ativa necessária ao revendedor,
-- impede que um lojista altere o estado da própria loja.
create or replace function public.proteger_status_loja()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.ativa is distinct from old.ativa
     and not public.is_revendedor() then
    raise exception 'Somente o revendedor pode ativar ou suspender uma loja.';
  end if;
  return new;
end;
$$;

drop trigger if exists lojas_proteger_status_trigger on public.lojas;
create trigger lojas_proteger_status_trigger
before update on public.lojas
for each row execute function public.proteger_status_loja();
