# Multi-lojas

Plataforma de vitrines digitais para lojistas de roupas, perfumaria e bijouteria. O projeto começa com acesso gratuito para todas as lojas; não há cobrança, comissão ou bloqueio de recursos pagos nesta primeira versão.

## Estado atual

- [x] Estrutura inicial React + TypeScript + Vite
- [x] Página inicial pública com diretório de lojas ativas, busca sem acentos e acesso às vitrines
- [x] Vitrine responsiva demonstrativa com categorias, busca sem acentos, favoritos, ordenação e sacola
- [x] Encaminhamento do pedido para WhatsApp (número da loja será configurável na integração)
- [x] Vitrine pública dinâmica por `/loja/:slug`, carregando loja, configurações e produtos do Supabase
- [x] Registro de pedidos no checkout público por função SQL segura, com preços recalculados no banco
- [x] Painel do lojista para listar pedidos, consultar itens e histórico, e atualizar status
- [ ] Autenticação de clientes
- [x] Personalização da vitrine pelo painel do lojista: título, destaque, texto, categorias e cor principal
- [x] Painel do lojista e cadastro/edição/ocultação de produtos
- [x] Envio de até três fotos por produto e exibição na vitrine pública
- [x] Primeira versão do painel do revendedor (criar/listar/suspender/reativar lojas)
- [x] Convite seguro de novos lojistas por função Supabase Edge Function
- [ ] Vínculo assistido de contas de lojistas já existentes
- [x] Pedidos persistidos e histórico de status (requer executar `supabase/orders_patch.sql`)
- [x] Preferência de pagamento informada pelo cliente e enviada ao vendedor, sem processamento financeiro
- [ ] Integração financeira (não prevista para o lançamento)
- [ ] Testes automatizados e publicação

A página inicial `/` apresenta o diretório público de lojas ativas, com busca pelo nome e acesso direto a cada vitrine. A rota `/loja/:slug` já consulta lojas ativas, configurações, produtos e fotos no Supabase. A página inicial `/` ainda mantém a vitrine demonstrativa. O checkout público registra o pedido no banco por uma função SQL que valida a loja, os produtos, os tamanhos e recalcula os preços antes de abrir o WhatsApp. O cliente informa apenas a preferência de pagamento (Pix, dinheiro, débito, crédito à vista, crédito em até 2 vezes ou combinar outra forma). Essa informação é encaminhada ao vendedor; a plataforma não processa, cobra nem confirma pagamentos. O painel do lojista exibe os pedidos, a forma escolhida e o histórico de status.

## Requisitos

- Node.js 20 ou superior
- npm

## Executar localmente

```bash
npm install
npm run dev
```

Para validar a compilação:

```bash
npm run build
```

## Supabase

Crie um projeto Supabase e configure as variáveis copiando `.env.example` para `.env.local`. O SQL inicial de tabelas e políticas está em `supabase/schema.sql`; execute também `supabase/security_patch.sql`, `supabase/storage_patch.sql` e `supabase/orders_patch.sql` para habilitar fotos e pedidos. Nunca coloque a chave service_role no navegador; a aplicação cliente usa somente a chave anon/public com RLS habilitado.

## Convites de lojistas (Supabase)

A função `supabase/functions/convidar-lojista/index.ts` envia convites usando a API administrativa do Supabase. A chave `service_role` é usada somente no ambiente seguro da Edge Function e nunca deve ser adicionada a `.env.local` do frontend.

Para habilitar o convite:

1. Execute `supabase/schema.sql`, depois `supabase/security_patch.sql` e `supabase/storage_patch.sql` no SQL Editor do projeto Supabase.
2. Execute `supabase/orders_patch.sql` depois do schema e dos patches de segurança. Ele habilita a função segura de criação de pedidos e o histórico de status.
3. O patch de armazenamento cria o bucket público `produtos` (máximo de 5 MB por arquivo) e restringe envio/alteração/exclusão à equipe da loja correspondente. As imagens públicas podem ser lidas pela vitrine.
4. Implante a função: `supabase functions deploy convidar-lojista`.
5. Configure o endereço de retorno do convite em `INVITE_REDIRECT_URL` (URL HTTPS da rota `/definir-senha` da aplicação). Opcionalmente, defina `APP_ORIGIN` com a origem HTTPS da aplicação para restringir CORS.
6. Confirme em Authentication > URL Configuration que o endereço de retorno está permitido.
7. Promova a conta proprietária para `revendedor` no SQL Editor, uma única vez, usando o UUID correto da conta: `update public.perfis set role = 'revendedor' where id = 'UUID_DA_CONTA';`.
8. No painel `/revendedor`, crie a loja e informe o e-mail do lojista no campo da própria loja. O e-mail precisa ainda não ter uma conta no projeto; o vínculo de contas existentes será tratado separadamente.

A função valida a sessão e o papel `revendedor` antes de convidar, prepara o perfil `lojista` e vincula o usuário à loja. Nunca compartilhe nem publique a chave `service_role`.

## Decisões do produto

- Lançamento gratuito para lojistas e clientes.
- Cada loja terá sua própria URL pública.
- Lojistas só podem acessar dados da própria loja.
- Checkout pode ser feito como visitante.
- Dados de cartão nunca serão coletados ou armazenados pela plataforma.
- Pix estático será gerado localmente; a confirmação será manual nesta fase.

## Próximas etapas

1. Concluir schema Supabase, isolamento multi-tenant e autenticação.
2. Completar o painel do lojista: gestão de pedidos e prévia avançada da loja.
3. Construir painel do revendedor: criar, ativar, suspender e prestar suporte às lojas.
4. Implementar checkout completo, Pix/CRC16 e testes.
5. Configurar PWA, publicação e documentação de implantação.

## Licença

A definir antes da distribuição pública.