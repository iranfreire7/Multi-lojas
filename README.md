# Multi-lojas

Plataforma de vitrines digitais para lojistas de roupas, perfumaria e bijouteria. O projeto começa com acesso gratuito para todas as lojas; não há cobrança, comissão ou bloqueio de recursos pagos nesta primeira versão.

## Estado atual

- [x] Estrutura inicial React + TypeScript + Vite
- [x] Vitrine responsiva demonstrativa com categorias, busca sem acentos, favoritos, ordenação e sacola
- [x] Encaminhamento do pedido para WhatsApp (número da loja será configurável na integração)
- [ ] Persistência real e autenticação com Supabase
- [ ] Painel do lojista e cadastro de produtos
- [ ] Painel do revendedor
- [ ] Pedidos persistidos, Pix e QR Code
- [ ] Testes automatizados e publicação

A vitrine atual usa produtos demonstrativos em memória. Ainda não é uma aplicação de produção e não deve receber dados reais de clientes.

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

Crie um projeto Supabase e configure as variáveis copiando `.env.example` para `.env.local`. O SQL inicial de tabelas e políticas ficará em `supabase/schema.sql`. Nunca coloque a chave service_role no navegador; a aplicação cliente usa somente a chave anon/public com RLS habilitado.

## Decisões do produto

- Lançamento gratuito para lojistas e clientes.
- Cada loja terá sua própria URL pública.
- Lojistas só podem acessar dados da própria loja.
- Checkout pode ser feito como visitante.
- Dados de cartão nunca serão coletados ou armazenados pela plataforma.
- Pix estático será gerado localmente; a confirmação será manual nesta fase.

## Próximas etapas

1. Concluir schema Supabase, isolamento multi-tenant e autenticação.
2. Construir painel do lojista: configurações, produtos, pedidos e prévia da loja.
3. Construir painel do revendedor: criar, ativar, suspender e prestar suporte às lojas.
4. Implementar checkout completo, Pix/CRC16 e testes.
5. Configurar PWA, publicação e documentação de implantação.

## Licença

A definir antes da distribuição pública.