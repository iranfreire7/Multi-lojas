# Multi-lojas

Plataforma de vitrines digitais para lojistas de roupas, perfumaria e bijouteria. O projeto começa com acesso gratuito para todas as lojas; não há cobrança, comissão ou bloqueio de recursos pagos nesta primeira versão.

## Estado atual

- [x] Estrutura inicial React + TypeScript + Vite
- [x] Vitrine responsiva demonstrativa com categorias, busca sem acentos, favoritos, ordenação e sacola
- [x] Encaminhamento do pedido para WhatsApp (número da loja será configurável na integração)
- [x] Vitrine pública dinâmica por `/loja/:slug`, carregando loja, configurações e produtos do Supabase
- [ ] Persistência completa de pedidos e autenticação de clientes
- [x] Personalização da vitrine pelo painel do lojista: título, destaque, texto, categorias e cor principal
- [x] Painel do lojista e cadastro/edição/ocultação de produtos
- [x] Envio de até três fotos por produto e exibição na vitrine pública
- [x] Primeira versão do painel do revendedor (criar/listar/suspender/reativar lojas)
- [x] Convite seguro de novos lojistas por função Supabase Edge Function
- [ ] Vínculo assistido de contas de lojistas já existentes
- [ ] Pedidos persistidos, Pix e QR Code
- [ ] Testes automatizados e publicação

A rota `/loja/:slug` já consulta lojas ativas, configurações, produtos e fotos no Supabase. A página inicial `/` ainda mantém a vitrine demonstrativa. O checkout público encaminha o resumo pelo WhatsApp; pedidos ainda não são persistidos no banco.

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

Crie um projeto Supabase e configure as variáveis copiando `.env.example` para `.env.local`. O SQL inicial de tabelas e políticas está em `supabase/schema.sql`; execute também `supabase/security_patch.sql` e `supabase/storage_patch.sql` para habilitar fotos dos produtos. Nunca coloque a chave service_role no navegador; a aplicação cliente usa somente a chave anon/public com RLS habilitado.

## Convites de lojistas (Supabase)

A função `supabase/functions/convidar-lojista/index.ts` envia convites usando a API administrativa do Supabase. A chave `service_role` é usada somente no ambiente seguro da Edge Function e nunca deve ser adicionada a `.env.local` do frontend.

Para habilitar o convite:

1. Execute `supabase/schema.sql`, depois `supabase/security_patch.sql` e `supabase/storage_patch.sql` no SQL Editor do projeto Supabase.
2. O patch de armazenamento cria o bucket público `produtos` (máximo de 5 MB por arquivo) e restringe envio/alteração/exclusão à equipe da loja correspondente. As imagens públicas podem ser lidas pela vitrine.
3. Implante a função: `supabase functions deploy convidar-lojista`.
4. Configure o endereço de retorno do convite em `INVITE_REDIRECT_URL` (URL HTTPS da rota `/definir-senha` da aplicação). Opcionalmente, defina `APP_ORIGIN` com a origem HTTPS da aplicação para restringir CORS.
5. Confirme em Authentication > URL Configuration que o endereço de retorno está permitido.
6. Promova a conta proprietária para `revendedor` no SQL Editor, uma única vez, usando o UUID correto da conta: `update public.perfis set role = 'revendedor' where id = 'UUID_DA_CONTA';`.
7. No painel `/revendedor`, crie a loja e informe o e-mail do lojista no campo da própria loja. O e-mail precisa ainda não ter uma conta no projeto; o vínculo de contas existentes será tratado separadamente.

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