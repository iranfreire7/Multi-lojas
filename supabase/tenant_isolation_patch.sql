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

-- Reduz a exposição dos dados da loja: visitantes e usuários autenticados
-- recebem somente as colunas necessárias à vitrine e aos painéis.
revoke select on table public.lojas from public, anon, authenticated;
revoke select (email_contato, criada_por) on table public.lojas from anon, authenticated;
grant select (id, nome, slug, whatsapp, ativa) on table public.lojas to anon;
grant select (id, nome, slug, whatsapp, ativa, created_at) on table public.lojas to authenticated;

-- Somente o revendedor pode criar lojas. A API não precisa permitir
-- inserir e-mail de contato nem escolher outros campos administrativos.
revoke insert, delete on table public.lojas from public, anon, authenticated;
grant insert (nome, slug, criada_por) on table public.lojas to authenticated;

-- Configurações: visitantes leem apenas os campos visuais; a equipe
-- grava somente os campos usados pelo editor da vitrine.
revoke insert, update, delete on table public.configuracoes_loja from public, anon, authenticated;
grant insert (loja_id, paleta, cor_primaria, titulo_hero, palavra_destaque, texto_apoio, categorias)
  on public.configuracoes_loja to authenticated;
grant update (paleta, cor_primaria, titulo_hero, palavra_destaque, texto_apoio, categorias)
  on public.configuracoes_loja to authenticated;

-- Clientes e favoritos ainda não fazem parte dos fluxos ativos da aplicação.
-- Bloqueia acesso direto pela API até que exista um fluxo próprio validado,
-- evitando associação de cliente/favorito a registros de outra loja.
revoke all on table public.clientes from public, anon, authenticated;
revoke all on table public.favoritos from public, anon, authenticated;
