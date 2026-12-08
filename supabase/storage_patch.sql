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
