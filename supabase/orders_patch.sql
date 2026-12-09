-- Pedidos públicos seguros e histórico de alterações.
-- Execute depois de schema.sql, security_patch.sql e storage_patch.sql.

alter type public.order_status add value if not exists 'confirmado';
alter type public.order_status add value if not exists 'preparando';
alter type public.order_status add value if not exists 'pronto';
alter type public.order_status add value if not exists 'entregue';

create table if not exists public.historico_pedidos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  status public.order_status not null,
  observacao text,
  alterado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists historico_pedidos_pedido_data_idx
  on public.historico_pedidos(pedido_id, created_at desc);

alter table public.historico_pedidos enable row level security;

drop policy if exists "pedidos: inserção controlada" on public.pedidos;
drop policy if exists "itens: criação de pedido" on public.itens_pedido;

create policy "historico: equipe lê" on public.historico_pedidos
for select using (
  exists (
    select 1 from public.pedidos p
    where p.id = pedido_id and public.is_loja_member(p.loja_id)
  )
);

create or replace function public.registrar_historico_pedido()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.historico_pedidos(pedido_id, status, observacao, alterado_por)
    values (new.id, new.status, 'Pedido recebido pela vitrine', auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.historico_pedidos(pedido_id, status, observacao, alterado_por)
    values (new.id, new.status, 'Status atualizado', auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists pedidos_historico_trigger on public.pedidos;
create trigger pedidos_historico_trigger
after insert or update of status on public.pedidos
for each row execute function public.registrar_historico_pedido();

drop function if exists public.criar_pedido_publico(text, jsonb, text, text);

create or replace function public.criar_pedido_publico(
  p_slug text,
  p_itens jsonb,
  p_observacoes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_loja public.lojas%rowtype;
  v_pedido_id uuid;
  v_item jsonb;
  v_produto public.produtos%rowtype;
  v_quantidade integer;
  v_tamanho text;
  v_total numeric(12,2) := 0;
  v_count integer := 0;
begin
  select * into v_loja from public.lojas
  where slug = lower(trim(p_slug)) and ativa = true;
  if not found then
    raise exception 'Loja indisponível.';
  end if;

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) < 1
     or jsonb_array_length(p_itens) > 50 then
    raise exception 'A sacola está vazia ou contém itens demais.';
  end if;

  -- Primeiro valida todos os itens e calcula o total usando preços do banco.
  for v_item in select value from jsonb_array_elements(p_itens)
  loop
    v_count := v_count + 1;
    if coalesce(v_item->>'produto_id','') = '' then
      raise exception 'Produto inválido na sacola.';
    end if;
    begin
      v_quantidade := (v_item->>'quantidade')::integer;
    exception when others then
      raise exception 'Quantidade inválida.';
    end;
    if v_quantidade < 1 or v_quantidade > 99 then
      raise exception 'Quantidade fora do limite permitido.';
    end if;

    select * into v_produto from public.produtos
    where id = (v_item->>'produto_id')::uuid
      and loja_id = v_loja.id and ativo = true
    for share;
    if not found then
      raise exception 'Um produto não está mais disponível.';
    end if;

    v_tamanho := nullif(trim(coalesce(v_item->>'tamanho','')), '');
    if cardinality(v_produto.tamanhos) > 0
       and (v_tamanho is null or not (v_tamanho = any(v_produto.tamanhos))) then
      raise exception 'Selecione um tamanho válido para %.', v_produto.nome;
    elsif cardinality(v_produto.tamanhos) = 0 and v_tamanho is not null then
      raise exception 'Este produto não possui opções de tamanho.';
    end if;
    v_total := v_total + (v_produto.preco * v_quantidade);
  end loop;

  insert into public.pedidos(loja_id, status, total, observacoes)
  values (v_loja.id, 'novo', v_total,
          left(nullif(trim(coalesce(p_observacoes,'')),''), 500))
  returning id into v_pedido_id;

  for v_item in select value from jsonb_array_elements(p_itens)
  loop
    v_quantidade := (v_item->>'quantidade')::integer;
    select * into v_produto from public.produtos
    where id = (v_item->>'produto_id')::uuid
      and loja_id = v_loja.id and ativo = true
    for share;
    v_tamanho := nullif(trim(coalesce(v_item->>'tamanho','')), '');
    insert into public.itens_pedido(pedido_id, produto_id, nome_produto, tamanho, quantidade, preco_unitario)
    values (v_pedido_id, v_produto.id, v_produto.nome, v_tamanho, v_quantidade, v_produto.preco);
  end loop;

  return v_pedido_id;
end;
$$;

revoke all on function public.criar_pedido_publico(text, jsonb, text) from public;
grant execute on function public.criar_pedido_publico(text, jsonb, text) to anon, authenticated;

-- A criação pública ocorre exclusivamente pela função acima, que recalcula os preços.
-- Bloqueia INSERT direto pela API REST (anon/authenticated); a função SECURITY DEFINER continua autorizada.
revoke insert on table public.pedidos from public, anon, authenticated;
revoke insert on table public.itens_pedido from public, anon, authenticated;


-- Remove campos legados de pagamento: a negociação acontece fora da plataforma.
alter table public.configuracoes_loja
  drop column if exists pix_chave,
  drop column if exists pix_recebedor,
  drop column if exists pix_cidade,
  drop column if exists link_pagamento_cartao,
  drop column if exists aceita_pix,
  drop column if exists aceita_debito,
  drop column if exists aceita_credito,
  drop column if exists aceita_credito_2x;

alter table public.pedidos drop column if exists metodo_pagamento;

-- A vitrine e o painel só precisam ler configurações visuais e de apresentação.
revoke select on table public.configuracoes_loja from anon, authenticated;
grant select (loja_id, paleta, cor_primaria, titulo_hero, palavra_destaque, texto_apoio, categorias)
  on table public.configuracoes_loja to anon, authenticated;


-- Não expõe produtos/fotos de lojas suspensas nem produtos ocultos.
drop policy if exists "produtos: leitura pública ativos" on public.produtos;
create policy "produtos: leitura pública ativos" on public.produtos for select using (
  public.is_loja_member(loja_id)
  or (ativo and exists (select 1 from public.lojas l where l.id = loja_id and l.ativa))
);

drop policy if exists "imagens: leitura pública" on public.produto_imagens;
create policy "imagens: leitura pública" on public.produto_imagens for select using (
  exists (
    select 1 from public.lojas l
    join public.produtos p on p.id = produto_imagens.produto_id and p.loja_id = produto_imagens.loja_id
    where l.id = produto_imagens.loja_id and l.ativa and p.ativo
  )
  or public.is_loja_member(loja_id)
);


-- Restringe as colunas expostas a visitantes sem sessão.
-- A equipe autenticada mantém as permissões já definidas para o painel.
revoke select on table public.lojas from anon;
grant select (id, nome, slug, whatsapp, ativa) on table public.lojas to anon;


-- Impede que um membro altere valores ou transfira um pedido entre lojas.
-- O painel pode atualizar somente o status; os dados originais do pedido
-- e os itens permanecem imutáveis após a criação.
create or replace function public.proteger_dados_pedido()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.loja_id is distinct from old.loja_id
     or new.cliente_id is distinct from old.cliente_id
     or new.total is distinct from old.total
     or new.observacoes is distinct from old.observacoes
     or new.created_at is distinct from old.created_at then
    raise exception 'Os dados originais do pedido não podem ser alterados.';
  end if;

  return new;
end;
$$;

drop trigger if exists pedidos_proteger_dados_trigger on public.pedidos;
create trigger pedidos_proteger_dados_trigger
before update on public.pedidos
for each row execute function public.proteger_dados_pedido();

-- Permissões mínimas para preservar o conteúdo dos pedidos.
-- A equipe autenticada pode atualizar apenas o status; os itens são imutáveis
-- pela API após serem gravados pela função segura de criação.
revoke update, delete on table public.pedidos from public, anon, authenticated;
grant update (status) on table public.pedidos to authenticated;
revoke update, delete on table public.itens_pedido from public, anon, authenticated;
