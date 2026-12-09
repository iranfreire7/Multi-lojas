-- Multi-lojas: schema inicial multi-tenant para Supabase/PostgreSQL
-- Execute no SQL Editor do Supabase. RLS é obrigatório.

create extension if not exists pgcrypto;

create type public.user_role as enum ('revendedor', 'lojista', 'cliente');
create type public.order_status as enum ('novo', 'enviado', 'cancelado');

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  role public.user_role not null default 'cliente',
  created_at timestamptz not null default now()
);

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  email_contato text,
  whatsapp text,
  ativa boolean not null default true,
  criada_por uuid references public.perfis(id),
  created_at timestamptz not null default now()
);

create table public.configuracoes_loja (
  loja_id uuid primary key references public.lojas(id) on delete cascade,
  paleta text not null default 'gold-dark',
  cor_primaria text,
  titulo_hero text not null default 'Seu estilo, sua essência.',
  palavra_destaque text not null default 'essência.',
  texto_apoio text,
  categorias text[] not null default array['Roupas','Perfumaria','Bijouteria'],
  updated_at timestamptz not null default now()
);

create table public.membros_loja (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  primary key (loja_id, usuario_id)
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  nome text not null,
  categoria text not null,
  descricao text,
  preco numeric(12,2) not null check (preco >= 0),
  tamanhos text[] not null default '{}',
  selo text,
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.produto_imagens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  caminho_storage text not null,
  ordem smallint not null default 0 check (ordem between 0 and 2)
);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete cascade,
  usuario_id uuid references public.perfis(id) on delete set null,
  nome text,
  email text,
  created_at timestamptz not null default now()
);

create table public.favoritos (
  loja_id uuid not null references public.lojas(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  primary key (cliente_id, produto_id)
);

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id) on delete restrict,
  cliente_id uuid references public.clientes(id) on delete set null,
  status public.order_status not null default 'novo',
  total numeric(12,2) not null check (total >= 0),
  observacoes text,
  created_at timestamptz not null default now()
);

create table public.itens_pedido (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  produto_id uuid references public.produtos(id) on delete set null,
  nome_produto text not null,
  tamanho text,
  quantidade integer not null check (quantidade > 0),
  preco_unitario numeric(12,2) not null check (preco_unitario >= 0)
);

create index produtos_loja_ativo_idx on public.produtos(loja_id, ativo, ordem);
create index pedidos_loja_data_idx on public.pedidos(loja_id, created_at desc);
create index clientes_loja_idx on public.clientes(loja_id);

create or replace function public.is_revendedor()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.perfis p where p.id = auth.uid() and p.role = 'revendedor') $$;

create or replace function public.is_loja_member(target_loja uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_revendedor() or exists (
  select 1 from public.membros_loja m where m.loja_id = target_loja and m.usuario_id = auth.uid()
) $$;

alter table public.perfis enable row level security;
alter table public.lojas enable row level security;
alter table public.configuracoes_loja enable row level security;
alter table public.membros_loja enable row level security;
alter table public.produtos enable row level security;
alter table public.produto_imagens enable row level security;
alter table public.clientes enable row level security;
alter table public.favoritos enable row level security;
alter table public.pedidos enable row level security;
alter table public.itens_pedido enable row level security;

create policy "perfil: ler o próprio" on public.perfis for select using (id = auth.uid() or public.is_revendedor());
create policy "perfil: atualizar o próprio" on public.perfis for update using (id = auth.uid()) with check (id = auth.uid());

create policy "lojas: leitura pública de lojas ativas" on public.lojas for select using (ativa or public.is_loja_member(id));

-- A vitrine pública não precisa ler e-mail de contato nem dados administrativos.
revoke select on table public.lojas from anon;
grant select (id, nome, slug, whatsapp, ativa) on table public.lojas to anon;
create policy "lojas: revendedor gerencia" on public.lojas for all using (public.is_revendedor()) with check (public.is_revendedor());

create policy "config: leitura pública" on public.configuracoes_loja for select using (exists(select 1 from public.lojas l where l.id = loja_id and l.ativa));
create policy "config: equipe gerencia" on public.configuracoes_loja for all using (public.is_loja_member(loja_id)) with check (public.is_loja_member(loja_id));

create policy "membros: leitura da equipe" on public.membros_loja for select using (public.is_loja_member(loja_id));
create policy "membros: revendedor gerencia" on public.membros_loja for all using (public.is_revendedor()) with check (public.is_revendedor());

create policy "produtos: leitura pública ativos" on public.produtos for select using (
  public.is_loja_member(loja_id)
  or (ativo and exists (select 1 from public.lojas l where l.id = loja_id and l.ativa))
);
create policy "produtos: equipe gerencia" on public.produtos for all using (public.is_loja_member(loja_id)) with check (public.is_loja_member(loja_id));

create policy "imagens: leitura pública" on public.produto_imagens for select using (
  exists (
    select 1 from public.lojas l
    join public.produtos p on p.id = produto_imagens.produto_id and p.loja_id = produto_imagens.loja_id
    where l.id = produto_imagens.loja_id and l.ativa and p.ativo
  )
  or public.is_loja_member(loja_id)
);
create policy "imagens: equipe gerencia" on public.produto_imagens for all using (public.is_loja_member(loja_id)) with check (public.is_loja_member(loja_id));

create policy "clientes: equipe lê clientes da loja" on public.clientes for select using (public.is_loja_member(loja_id) or usuario_id = auth.uid());
create policy "clientes: usuário cria próprio" on public.clientes for insert with check (usuario_id = auth.uid() or public.is_loja_member(loja_id));
create policy "clientes: equipe atualiza" on public.clientes for update using (public.is_loja_member(loja_id)) with check (public.is_loja_member(loja_id));

create policy "favoritos: dono ou equipe" on public.favoritos for all using (
  exists(select 1 from public.clientes c where c.id = cliente_id and (c.usuario_id = auth.uid() or public.is_loja_member(c.loja_id)))
) with check (
  exists(select 1 from public.clientes c where c.id = cliente_id and (c.usuario_id = auth.uid() or public.is_loja_member(c.loja_id)))
);

create policy "pedidos: equipe lê e atualiza" on public.pedidos for select using (public.is_loja_member(loja_id));
create policy "pedidos: equipe atualiza" on public.pedidos for update using (public.is_loja_member(loja_id)) with check (public.is_loja_member(loja_id));
create policy "pedidos: inserção controlada" on public.pedidos for insert with check (
  exists(select 1 from public.lojas l where l.id = loja_id and l.ativa)
);

create policy "itens: equipe lê" on public.itens_pedido for select using (
  exists(select 1 from public.pedidos p where p.id = pedido_id and public.is_loja_member(p.loja_id))
);
create policy "itens: criação de pedido" on public.itens_pedido for insert with check (
  exists(select 1 from public.pedidos p where p.id = pedido_id and p.status = 'novo')
);

-- ATENÇÃO: o fluxo de pedido público deve ser endurecido com RPC/Edge Function
-- antes de produção, validando preço no servidor, limites e associação loja/produto.
