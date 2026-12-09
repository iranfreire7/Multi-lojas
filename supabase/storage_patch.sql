-- Armazenamento público das fotos dos produtos.
-- Execute no SQL Editor do Supabase depois de schema.sql e security_patch.sql.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fotos: leitura pública" on storage.objects;
create policy "fotos: leitura pública" on storage.objects
for select using (bucket_id = 'produtos');

drop policy if exists "fotos: equipe envia" on storage.objects;
create policy "fotos: equipe envia" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'produtos'
  and public.is_loja_member(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "fotos: equipe atualiza" on storage.objects;
create policy "fotos: equipe atualiza" on storage.objects
for update to authenticated
using (
  bucket_id = 'produtos'
  and public.is_loja_member(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'produtos'
  and public.is_loja_member(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "fotos: equipe exclui" on storage.objects;
create policy "fotos: equipe exclui" on storage.objects
for delete to authenticated
using (
  bucket_id = 'produtos'
  and public.is_loja_member(((storage.foldername(name))[1])::uuid)
);


-- Confere o caminho completo do arquivo e se o produto pertence à loja.
-- Formato obrigatório: <loja_uuid>/<produto_uuid>/<arquivo>.
create or replace function public.can_manage_product_image(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, storage
as $$
declare
  v_loja text;
  v_produto text;
begin
  if object_name is null
     or array_length(storage.foldername(object_name), 1) <> 2 then
    return false;
  end if;

  v_loja := split_part(object_name, '/', 1);
  v_produto := split_part(object_name, '/', 2);

  if v_loja !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     or v_produto !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    return false;
  end if;

  return exists (
    select 1
    from public.produtos p
    where p.id = v_produto::uuid
      and p.loja_id = v_loja::uuid
      and public.is_loja_member(p.loja_id)
  );
end;
$$;

revoke all on function public.can_manage_product_image(text) from public, anon;
grant execute on function public.can_manage_product_image(text) to authenticated;

-- Substitui as políticas baseadas apenas na pasta da loja.
drop policy if exists "fotos: equipe envia" on storage.objects;
create policy "fotos: equipe envia" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'produtos'
  and public.can_manage_product_image(name)
);

drop policy if exists "fotos: equipe atualiza" on storage.objects;
create policy "fotos: equipe atualiza" on storage.objects
for update to authenticated
using (
  bucket_id = 'produtos'
  and public.can_manage_product_image(name)
)
with check (
  bucket_id = 'produtos'
  and public.can_manage_product_image(name)
);

drop policy if exists "fotos: equipe exclui" on storage.objects;
create policy "fotos: equipe exclui" on storage.objects
for delete to authenticated
using (
  bucket_id = 'produtos'
  and public.can_manage_product_image(name)
);
