import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LogOut, Plus, Store, ExternalLink, Pause, Play, ShieldCheck } from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import './admin.css'

type Shop = { id: string; nome: string; slug: string; email_contato: string | null; ativa: boolean; created_at: string }
const slugify = (value: string) => value.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export default function Reseller() {
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [userEmail,setUserEmail]=useState('')
  const [shops,setShops]=useState<Shop[]>([])
  const [name,setName]=useState('')
  const [slug,setSlug]=useState('')
  const [contact,setContact]=useState('')
  const [inviteEmails,setInviteEmails]=useState<Record<string,string>>({})
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    if(!isSupabaseConfigured){setLoading(false);return}
    supabase.auth.getSession().then(({data})=>{if(data.session?.user) void load(data.session.user.email||''); else setLoading(false)})
    const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(session?.user) void load(session.user.email||'')
      else {setShops([]);setUserEmail('');setLoading(false)}
    })
    return ()=>listener.subscription.unsubscribe()
  },[])
  async function load(currentEmail:string){
    setLoading(true);setError('');setUserEmail(currentEmail)
    const {data:{user:currentUser}}=await supabase.auth.getUser()
    const {data:profile,error:profileError}=await supabase.from('perfis').select('role').eq('id',currentUser?.id||'').maybeSingle()
    if(profileError || profile?.role!=='revendedor'){
      setShops([]);setUserEmail('');setError(profileError?.message||'Esta conta não tem permissão de revendedor.')
      setLoading(false);return
    }
    const {data,error:queryError}=await supabase.from('lojas').select('id,nome,slug,email_contato,ativa,created_at').order('created_at',{ascending:false})
    if(queryError)setError(queryError.message);else setShops((data||[]) as Shop[])
    setLoading(false)
  }
  async function signIn(event:FormEvent){event.preventDefault();setSaving(true);setError('');const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message);setSaving(false)}
  async function createShop(event:FormEvent){
    event.preventDefault();const finalSlug=slugify(slug||name)
    if(!name.trim()||!finalSlug){setError('Informe um nome válido para a loja.');return}
    setSaving(true);setError('');setMessage('')
    const {data:shop,error:insertError}=await supabase.from('lojas').insert({nome:name.trim(),slug:finalSlug,email_contato:contact.trim()||null,criada_por:(await supabase.auth.getUser()).data.user?.id}).select('id,nome,slug,email_contato,ativa,created_at').single()
    if(insertError){setError(insertError.message);setSaving(false);return}
    const {error:configError}=await supabase.from('configuracoes_loja').insert({loja_id:shop.id})
    if(configError){setError('Loja criada, mas não foi possível criar suas configurações: '+configError.message)}
    else {setShops(current=>[shop as Shop,...current]);setName('');setSlug('');setContact('');setMessage('Loja criada. O cadastro do lojista será vinculado após a criação da conta dele.')}
    setSaving(false)
  }
  async function invite(shop:Shop){
    const inviteEmail=(inviteEmails[shop.id]||'').trim().toLowerCase()
    if(!inviteEmail){setError('Informe o e-mail do lojista para enviar o convite.');return}
    setSaving(true);setError('');setMessage('')
    const {data,error}=await supabase.functions.invoke('convidar-lojista',{body:{email:inviteEmail,loja_id:shop.id}})
    if(error)setError(error.message)
    else if(data?.error)setError(data.error)
    else {setMessage(data?.message||'Convite enviado.');setInviteEmails(current=>({...current,[shop.id]:''}))}
    setSaving(false)
  }
  async function toggle(shop:Shop){
    setError('');setMessage('')
    const {error}=await supabase.from('lojas').update({ativa:!shop.ativa}).eq('id',shop.id)
    if(error)setError(error.message);else {setShops(current=>current.map(item=>item.id===shop.id?{...item,ativa:!shop.ativa}:item));setMessage(shop.ativa?'Loja suspensa.':'Loja reativada.')}
  }
  async function signOut(){await supabase.auth.signOut();setShops([])}
  if(!isSupabaseConfigured)return <div className="admin-page"><div className="admin-login"><span className="admin-kicker">MULTI-LOJAS</span><h1>Conecte o Supabase</h1><p>Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para acessar o painel.</p></div></div>
  if(loading)return <div className="admin-page"><div className="admin-loading">Carregando painel do revendedor…</div></div>
  if(!userEmail)return <div className="admin-page"><form className="admin-login" onSubmit={signIn}><span className="admin-kicker">ADMINISTRAÇÃO DA PLATAFORMA</span><h1>Painel do revendedor</h1><p>Entre com a conta autorizada de revendedor.</p><label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><label>Senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>{error&&<p className="admin-error">{error}</p>}<button className="admin-primary" disabled={saving}>{saving?'Entrando…':'Entrar'}</button><a href="/">Voltar à vitrine</a></form></div>
  return <div className="admin-page"><header className="admin-top"><a className="admin-logo" href="/"><span>G</span><b>MULTI-LOJAS</b></a><div><span>{userEmail}</span><button onClick={()=>void signOut()}><LogOut size={16}/> Sair</button></div></header><main className="admin-main"><div className="admin-welcome"><div><span className="admin-kicker">CONTROLE DA PLATAFORMA</span><h1>Painel do revendedor</h1><p>Gerencie as lojas cadastradas. A plataforma permanece gratuita nesta versão.</p></div><span className="admin-store-link"><ShieldCheck size={16}/> Acesso administrativo</span></div>{message&&<p className="admin-success">{message}</p>}{error&&<p className="admin-error">{error}</p>}<section className="admin-content"><form className="product-editor" onSubmit={createShop}><h2><Plus size={19}/> Criar nova loja</h2><div className="admin-form-grid"><label>Nome da loja<input value={name} onChange={e=>{setName(e.target.value);if(!slug)setSlug(slugify(e.target.value))}} required placeholder="Ex.: Glamour Fácil"/></label><label>Endereço (slug)<input value={slug} onChange={e=>setSlug(slugify(e.target.value))} placeholder="glamour-facil"/></label><label>E-mail de contato do lojista<input type="email" value={contact} onChange={e=>setContact(e.target.value)} placeholder="lojista@email.com"/></label></div><p className="admin-help">O endereço público será /loja/{slug||'nome-da-loja'}. O vínculo do usuário lojista é uma etapa separada de segurança.</p><div className="admin-form-actions"><button className="admin-primary" disabled={saving}>{saving?'Criando…':'Criar loja'}</button></div></form><div className="admin-section-title"><div><h2>Lojas cadastradas</h2><p>{shops.length} lojas no sistema</p></div></div><div className="admin-product-list">{shops.map(shop=><article className="admin-product" key={shop.id}><div className="admin-product-icon"><Store size={20}/></div><div className="admin-product-text"><b>{shop.nome}</b><span>/loja/{shop.slug}{shop.email_contato?' · '+shop.email_contato:''}</span></div><span className={shop.ativa?'admin-status on':'admin-status'}>{shop.ativa?'Ativa':'Suspensa'}</span><div className="admin-invite-inline"><input aria-label={'E-mail do lojista para '+shop.nome} type="email" placeholder="E-mail do lojista" value={inviteEmails[shop.id]||''} onChange={e=>setInviteEmails(current=>({...current,[shop.id]:e.target.value}))}/><button disabled={saving||!shop.ativa} onClick={()=>void invite(shop)}>Convidar</button></div><a className="admin-action-link" href={'/admin?loja='+shop.id} title="Abrir gestão da loja"><ExternalLink size={16}/> Gerenciar</a><button title={shop.ativa?'Suspender loja':'Reativar loja'} aria-label={shop.ativa?'Suspender loja':'Reativar loja'} onClick={()=>void toggle(shop)}>{shop.ativa?<Pause size={16}/>:<Play size={16}/>}</button></article>)}{shops.length===0&&<p className="admin-empty">Nenhuma loja cadastrada ainda.</p>}</div></section></main></div>
}
