-- Complemento de segurança para o schema.sql
-- Execute depois de supabase/schema.sql no SQL Editor do Supabase.

-- Cria automaticamente um perfil básico para cada novo cadastro Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis (id, nome, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    'cliente'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Impede qualquer usuário de alterar a própria função.
-- Promoções e vínculos administrativos devem ocorrer somente por operação confiável
-- no servidor ou diretamente pelo administrador no banco.
create or replace function public.prevent_self_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.id then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.perfis;
create trigger protect_profile_role
before update on public.perfis
for each row execute procedure public.prevent_self_role_escalation();

-- COMO VINCULAR UM LOJISTA A UMA LOJA:
-- 1. Crie o usuário em Authentication > Users.
-- 2. Descubra o UUID do usuário e o UUID da loja.
-- 3. Execute, substituindo os dois UUIDs:
-- update public.perfis set role = 'lojista' where id = 'UUID_DO_USUARIO';
-- insert into public.membros_loja (loja_id, usuario_id)
-- values ('UUID_DA_LOJA', 'UUID_DO_USUARIO')
-- on conflict do nothing;

-- Para promover o proprietário da plataforma a revendedor:
-- update public.perfis set role = 'revendedor' where id = 'UUID_DO_PROPRIETARIO';
