# Multi-lojas

Plataforma de vitrines digitais para lojistas de roupas, perfumaria e bijuteria. O lançamento começa gratuito para todas as lojas e clientes: sem planos, mensalidades, comissões, anúncios ou recursos bloqueados.

## Estado atual

- [x] Estrutura React + TypeScript + Vite
- [x] Página inicial pública em `/` com diretório de lojas ativas, busca sem acentos e acesso às vitrines
- [x] Vitrine pública dinâmica em `/loja/:slug`, com consulta de loja, configurações, produtos e fotos
- [x] Busca, categorias, favoritos locais, ordenação e sacola
- [x] Checkout como visitante com encaminhamento do pedido para WhatsApp
- [x] Registro de pedidos por função SQL segura, com validação e recálculo de preços no banco
- [x] Preferência de pagamento enviada ao vendedor (Pix, dinheiro, débito, crédito à vista, crédito em até 2 vezes ou combinar outra forma); sem processamento financeiro
- [x] Painel do lojista para produtos, personalização da vitrine e gestão de pedidos
- [x] Painel do revendedor para criar, listar, suspender e reativar lojas
- [x] Convite de novos lojistas por Supabase Edge Function
- [x] Patches SQL para segurança, armazenamento de fotos e histórico de pedidos
- [ ] Conectar o projeto a uma instância Supabase real e executar os scripts SQL
- [ ] Implantar e testar a Edge Function de convites no Supabase real
- [ ] Testar os fluxos completos com contas e lojas reais
- [ ] Publicação da aplicação

A página inicial já usa o diretório público de lojas ativas. A vitrine pública consulta dados do Supabase. Para que essas páginas exibam lojas e produtos reais, ainda é necessário configurar as credenciais do projeto Supabase e executar os scripts SQL.

## Requisitos

- Node.js 20 ou superior
- npm

## Executar localmente

```bash
npm install
cp .env.example .env.local
npm run dev
```

No Windows, copie manualmente `.env.example` para `.env.local` se o comando `cp` não estiver disponível.

Para validar a compilação:

```bash
npm run build
```

## Configuração do Supabase

1. Crie um projeto no Supabase.
2. No painel do projeto, abra as configurações de API e copie a URL do projeto e a chave pública (anon/publishable).
3. Preencha `.env.local` com os valores:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA
```

4. No SQL Editor do Supabase, execute nesta ordem:
   - `supabase/schema.sql`
   - `supabase/security_patch.sql`
   - `supabase/storage_patch.sql`
   - `supabase/orders_patch.sql`
5. Reinicie o servidor de desenvolvimento depois de alterar as variáveis de ambiente.

A aplicação no navegador utiliza somente a chave pública e depende das políticas RLS para proteger os dados. Nunca coloque a chave `service_role` em `.env.local`, no código do frontend ou em qualquer arquivo público do repositório.

## Convites de lojistas

A função `supabase/functions/convidar-lojista/index.ts` usa a API administrativa do Supabase e deve ser executada somente no ambiente seguro de Edge Functions.

1. Instale e autentique a CLI do Supabase.
2. Vincule o diretório ao projeto Supabase correto.
3. Configure os segredos da função no projeto, incluindo a chave `service_role`, `INVITE_REDIRECT_URL` (URL HTTPS da rota `/definir-senha`) e, se necessário, `APP_ORIGIN`.
4. Implante com `supabase functions deploy convidar-lojista`.
5. Em Authentication > URL Configuration, permita o endereço de retorno utilizado no convite.
6. Promova a conta proprietária para o papel `revendedor` no SQL Editor, usando o UUID correto da conta:

```sql
update public.perfis
set role = 'revendedor'
where id = 'UUID_DA_CONTA';
```

7. Acesse `/revendedor` para administrar as lojas e convidar lojistas.

A função valida a sessão e o papel de revendedor antes de convidar. O fluxo de convite ainda precisa ser testado em um projeto Supabase real. Contas de lojistas já existentes exigem vínculo assistido; o convite atual é destinado a novos usuários.

## Pedidos e pagamento

O checkout permite que o cliente informe ao vendedor como pretende pagar. Essa escolha é apenas uma informação anexada ao pedido e encaminhada pelo WhatsApp. O pagamento é combinado diretamente com o vendedor na entrega ou retirada.

A plataforma não recebe nem processa pagamentos, não gera QR Code Pix, não coleta dados de cartão e não confirma pagamentos automaticamente.

## Decisões do produto

- Acesso gratuito para lojistas e clientes no lançamento.
- Cada loja tem sua própria URL pública.
- Lojistas só podem administrar dados da própria loja.
- Clientes navegam e fazem pedidos sem criar conta.
- O painel de revendedor oferece administração e suporte às lojas.
- A arquitetura poderá receber monetização futuramente, mas nenhum plano ou cobrança fica ativo nesta versão.

## Próximas etapas

1. Conectar o Supabase real, executar os scripts e validar as políticas de acesso.
2. Testar cadastro, convite, definição de senha e permissões de lojista/revendedor.
3. Testar o ciclo completo de produtos, sacola, pedido, WhatsApp e atualização de status.
4. Preparar publicação e domínio da plataforma.

## Compilação contínua

O GitHub Actions executa instalação de dependências e compilação a cada atualização da branch `main`. Uma compilação aprovada não substitui testes funcionais nem confirma que o Supabase esteja conectado.

## Licença

A definir antes da distribuição pública.
