import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import './admin.css'

export default function SetPassword(){
  const [password,setPassword]=useState('')
  const [confirm,setConfirm]=useState('')
  const [ready,setReady]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    if(!isSupabaseConfigured){setError('A plataforma ainda não está conectada ao Supabase.');setReady(true);return}
    supabase.auth.getSession().then(({data,error})=>{
      if(error||!data.session)setError('O convite não foi validado ou expirou. Solicite um novo convite ao administrador.')
      setReady(true)
    })
  },[])
  async function submit(event:FormEvent){
    event.preventDefault();setError('');setMessage('')
    if(password.length<8){setError('A senha precisa ter pelo menos 8 caracteres.');return}
    if(password!==confirm){setError('As senhas não conferem.');return}
    setSaving(true)
    const {error:updateError}=await supabase.auth.updateUser({password})
    if(updateError)setError(updateError.message)
    else {setMessage('Senha criada com sucesso. Você já pode acessar o painel da sua loja.');setPassword('');setConfirm('')}
    setSaving(false)
  }
  if(!ready)return <div className="admin-page"><div className="admin-loading">Validando convite…</div></div>
  return <div className="admin-page"><form className="admin-login" onSubmit={submit}><span className="admin-kicker">BEM-VINDA À MULTI-LOJAS</span><h1>Defina sua senha</h1><p>Crie uma senha para acessar o painel de administração da sua loja.</p>{error&&<p className="admin-error">{error}</p>}{message&&<p className="admin-success">{message}</p>}{!error.includes('convite')&&<><label>Nova senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required autoComplete="new-password"/></label><label>Confirme a senha<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={8} required autoComplete="new-password"/></label><button className="admin-primary" disabled={saving}>{saving?'Salvando…':'Salvar senha'}</button></>}<a href="/admin">Ir para o painel da loja</a></form></div>
}
