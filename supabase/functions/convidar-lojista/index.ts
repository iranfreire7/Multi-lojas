import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  if (req.method !== 'POST') return respond({ error: 'Método não permitido.' }, 405)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return respond({ error: 'Função sem configuração completa no servidor.' }, 500)

  const authorization = req.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return respond({ error: 'Sessão não informada.' }, 401)

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user) return respond({ error: 'Sessão inválida ou expirada.' }, 401)

  const { data: profile, error: profileError } = await userClient
    .from('perfis').select('role').eq('id', user.id).maybeSingle()
  if (profileError || profile?.role !== 'revendedor') return respond({ error: 'Apenas o revendedor pode convidar lojistas.' }, 403)

  let payload: unknown
  try { payload = await req.json() } catch { return respond({ error: 'Dados inválidos.' }, 400) }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return respond({ error: 'Informe os dados do convite.' }, 400)
  }

  const body = payload as { email?: unknown; loja_id?: unknown }
  const email = String(body.email ?? '').trim().toLowerCase()
  const lojaId = String(body.loja_id ?? '')
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !uuidPattern.test(lojaId)) {
    return respond({ error: 'Informe um e-mail válido e uma loja válida.' }, 400)
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: store, error: storeError } = await admin.from('lojas')
    .select('id,nome,ativa').eq('id', lojaId).maybeSingle()
  if (storeError || !store) return respond({ error: 'Loja não encontrada.' }, 404)
  if (!store.ativa) return respond({ error: 'Não é possível convidar um lojista para uma loja suspensa. Reative a loja primeiro.' }, 409)

  // Percorre todas as páginas: listUsers retorna no máximo a página solicitada.
  let existing: { id: string; email?: string } | undefined
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) return respond({ error: 'Não foi possível verificar a conta do e-mail informado.' }, 500)
    existing = data.users.find((item) => item.email?.toLowerCase() === email)
    if (existing || data.users.length < 1000) break
  }

  if (existing) {
    const { data: member, error: memberLookupError } = await admin.from('membros_loja')
      .select('usuario_id').eq('loja_id', lojaId).eq('usuario_id', existing.id).maybeSingle()
    if (memberLookupError) return respond({ error: 'Não foi possível verificar o vínculo deste usuário.' }, 500)
    if (member) return respond({ error: 'Este usuário já está vinculado a esta loja.' }, 409)
    return respond({ error: 'Este e-mail já possui uma conta. O vínculo de contas existentes será feito em uma etapa separada; use um e-mail ainda não cadastrado.' }, 409)
  }

  const redirectTo = Deno.env.get('INVITE_REDIRECT_URL')
  const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    ...(redirectTo ? { redirectTo } : {}),
    data: { nome: '', loja_nome: store.nome },
  })
  if (inviteError || !invitation.user) return respond({ error: inviteError?.message ?? 'Não foi possível enviar o convite.' }, 400)

  const userId = invitation.user.id
  const rollbackInvitedUser = async () => {
    const { error } = await admin.auth.admin.deleteUser(userId)
    return !error
  }

  const { error: roleError } = await admin.from('perfis')
    .upsert({ id: userId, nome: '', role: 'lojista' }, { onConflict: 'id' })
  if (roleError) {
    const rolledBack = await rollbackInvitedUser()
    return respond({
      error: rolledBack
        ? 'Não foi possível preparar o perfil. O convite foi cancelado; tente novamente.'
        : 'Falha ao preparar o perfil e ao cancelar o convite. Contate o suporte para concluir a limpeza.',
    }, 500)
  }

  const { error: memberError } = await admin.from('membros_loja').insert({ loja_id: lojaId, usuario_id: userId })
  if (memberError) {
    const rolledBack = await rollbackInvitedUser()
    return respond({
      error: rolledBack
        ? 'Não foi possível vincular a loja. O convite foi cancelado; tente novamente.'
        : 'Falha ao vincular a loja e ao cancelar o convite. Contate o suporte para concluir a limpeza.',
    }, 500)
  }

  return respond({ ok: true, message: `Convite enviado para ${email} para administrar ${store.nome}.` })
})
