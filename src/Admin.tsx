import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LogOut, Pencil, Trash2, Eye, EyeOff, Store, Package, Settings, ExternalLink, ClipboardList } from 'lucide-react'
import Orders from './Orders'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import './admin.css'

type StoreInfo = { id: string; nome: string; slug: string; whatsapp: string | null }
type Product = { id: string; loja_id: string; nome: string; categoria: string; descricao: string | null; preco: number; tamanhos: string[]; selo: string | null; ativo: boolean; ordem: number; produto_imagens?: { caminho_storage: string; ordem: number }[] }
type Draft = { nome: string; categoria: string; descricao: string; preco: string; tamanhos: string; selo: string; ativo: boolean }
const emptyDraft: Draft = { nome: '', categoria: 'Roupas', descricao: '', preco: '', tamanhos: '', selo: '', ativo: true }
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const draftPrice = (value: string) => { const parsed = Number(value.replace(',', '.')); return Number.isFinite(parsed) && value.trim() !== '' && parsed >= 0 ? currency(parsed) : 'Defina o preço' }

export default function Admin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [store, setStore] = useState<StoreInfo | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editing, setEditing] = useState<string | null>(null)
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [previewImages, setPreviewImages] = useState<string[]>([])
  const [existingImages, setExistingImages] = useState<{ caminho_storage: string; url: string; ordem: number }[]>([])
  const [tab, setTab] = useState<'products' | 'settings' | 'orders'>('products')
  const [storeName, setStoreName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [heroTitle, setHeroTitle] = useState('Seu estilo, sua essência.')
  const [heroHighlight, setHeroHighlight] = useState('essência.')
  const [heroText, setHeroText] = useState('Escolhas especiais feitas com carinho para você.')
  const [categories, setCategories] = useState('Roupas, Perfumaria, Bijouteria')
  const [primaryColor, setPrimaryColor] = useState('#d4af37')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const urls = imageFiles.map(file => URL.createObjectURL(file))
    setPreviewImages(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [imageFiles])

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) void loadAccount(data.session.user.id, data.session.user.email || '')
      else setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) void loadAccount(session.user.id, session.user.email || '')
      else { setStore(null); setProducts([]); setUserEmail(''); setLoading(false) }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function loadAccount(userId: string, currentEmail: string) {
    setLoading(true); setError(''); setUserEmail(currentEmail)
    const { data: profile, error: profileError } = await supabase.from('perfis').select('role').eq('id', userId).maybeSingle()
    if (profileError || !profile) {
      setStore(null); setProducts([])
      setError(profileError?.message || 'Não foi possível validar as permissões desta conta.')
      setLoading(false); return
    }
    const targetStore = new URLSearchParams(window.location.search).get('loja')
    if (profile.role === 'revendedor' && targetStore) {
      const { data: selected, error: selectedError } = await supabase.from('lojas').select('id,nome,slug,whatsapp').eq('id', targetStore).maybeSingle()
      if (selectedError || !selected) setError(selectedError?.message || 'Loja não encontrada.')
      else { setStore(selected as StoreInfo); setStoreName(selected.nome); setWhatsapp(selected.whatsapp || ''); await Promise.all([loadProducts(selected.id), loadStoreSettings(selected.id)]) }
      setLoading(false); return
    }
    if (profile.role !== 'lojista') {
      setStore(null); setProducts([])
      setError(profile.role === 'revendedor'
        ? 'Sua conta é de revendedor. Acesse o painel em /revendedor para administrar as lojas.'
        : 'Esta conta não tem permissão para administrar uma loja.')
      setLoading(false); return
    }
    const { data: memberships, error: memberError } = await supabase
      .from('membros_loja').select('loja_id, lojas(id,nome,slug,whatsapp)').eq('usuario_id', userId)
    if (memberError) { setError(memberError.message); setLoading(false); return }
    const linked = (memberships || []).map((row: any) => row.lojas).filter(Boolean) as StoreInfo[]
    if (!linked.length) {
      setError(profile?.role === 'revendedor'
        ? 'Sua conta é de revendedor. Acesse o painel em /revendedor para administrar as lojas.'
        : 'Sua conta ainda não está vinculada a uma loja. Peça ao administrador para enviar o convite.')
      setStore(null); setLoading(false); return
    }
    const current = linked[0]
    setStore(current); setStoreName(current.nome); setWhatsapp(current.whatsapp || '')
    await Promise.all([loadProducts(current.id), loadStoreSettings(current.id)])
    setLoading(false)
  }
  async function loadStoreSettings(storeId: string) {
    const { data, error: settingsError } = await supabase.from('configuracoes_loja').select('loja_id,paleta,cor_primaria,titulo_hero,palavra_destaque,texto_apoio,categorias').eq('loja_id', storeId).maybeSingle()
    if (settingsError) { setError(settingsError.message); return }
    if (!data) return
    setHeroTitle(data.titulo_hero || 'Seu estilo, sua essência.')
    setHeroHighlight(data.palavra_destaque || 'essência.')
    setHeroText(data.texto_apoio || 'Escolhas especiais feitas com carinho para você.')
    setCategories((data.categorias || ['Roupas','Perfumaria','Bijouteria']).join(', '))
    setPrimaryColor(data.cor_primaria || '#d4af37')
  }

  async function loadProducts(storeId: string) {
    const { data, error: queryError } = await supabase.from('produtos').select('*, produto_imagens(caminho_storage,ordem)').eq('loja_id', storeId).order('ordem').order('created_at', { ascending: false })
    if (queryError) setError(queryError.message)
    else setProducts((data || []) as Product[])
  }

  async function signIn(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage(''); setSaving(true)
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) setError(authError.message)
    setSaving(false)
  }

  async function signOut() { await supabase.auth.signOut(); setStore(null); setProducts([]) }

  function startEdit(product: Product) {
    setEditing(product.id)
    setDraft({ nome: product.nome, categoria: product.categoria, descricao: product.descricao || '', preco: String(product.preco), tamanhos: product.tamanhos.join(', '), selo: product.selo || '', ativo: product.ativo })
    setImageFiles([])
    setExistingImages((product.produto_imagens || []).slice().sort((a, b) => a.ordem - b.ordem).map(image => ({ ...image, url: supabase.storage.from('produtos').getPublicUrl(image.caminho_storage).data.publicUrl })))
    setTab('products')
    document.getElementById('product-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault()
    if (!store) return
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp']
    const invalidImage = imageFiles.find(file => !allowedImageTypes.includes(file.type) || file.size > 5 * 1024 * 1024)
    if (invalidImage) {
      setError(!allowedImageTypes.includes(invalidImage.type)
        ? 'Formato não permitido. Use imagens JPG, PNG ou WebP.'
        : 'Cada imagem deve ter no máximo 5 MB.')
      return
    }
    if (existingImages.length + imageFiles.length > 3) {
      setError('Cada produto pode ter no máximo três fotos.')
      return
    }
    const price = Number(draft.preco.replace(',', '.'))
    if (!draft.nome.trim() || !Number.isFinite(price) || price < 0) { setError('Informe o nome do produto e um preço válido.'); return }
    const payload = { loja_id: store.id, nome: draft.nome.trim(), categoria: draft.categoria, descricao: draft.descricao.trim() || null, preco: price, tamanhos: draft.tamanhos.split(',').map(v => v.trim()).filter(Boolean), selo: draft.selo.trim() || null, ativo: draft.ativo }
    setSaving(true); setError(''); setMessage('')
    const result = editing
      ? await supabase.from('produtos').update(payload).eq('id', editing).eq('loja_id', store.id)
      : await supabase.from('produtos').insert({ ...payload, ordem: products.length }).select('id').single()
    if (result.error) setError(result.error.message)
    else {
      let imageFailure = ''
      const productId = editing || result.data?.id
      if (productId && imageFiles.length) {
        const selected = imageFiles.slice(0, 3)
        const uploaded: { loja_id: string; produto_id: string; caminho_storage: string; ordem: number }[] = []
        for (let index = 0; index < selected.length; index++) {
          const file = selected[index]
          const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
          const path = `${store.id}/${productId}/${crypto.randomUUID()}.${extension}`
          const { error: uploadError } = await supabase.storage.from('produtos').upload(path, file, { upsert: false, contentType: file.type })
          if (uploadError) {
            let cleanupWarning = ''
            if (uploaded.length) {
              const { error: cleanupError } = await supabase.storage.from('produtos').remove(uploaded.map(image => image.caminho_storage))
              if (cleanupError) cleanupWarning = ` Não foi possível limpar todos os arquivos temporários: ${cleanupError.message}`
            }
            imageFailure = `Produto salvo, mas uma imagem não foi enviada: ${uploadError.message}.${cleanupWarning}`
            setError(imageFailure)
            break
          }
          uploaded.push({ loja_id: store.id, produto_id: productId, caminho_storage: path, ordem: (editing ? existingImages.length : 0) + index })
        }
        if (uploaded.length) {
          const { error: imageError } = await supabase.from('produto_imagens').insert(uploaded)
          if (imageError) {
            await supabase.storage.from('produtos').remove(uploaded.map(image => image.caminho_storage))
            imageFailure = `Produto salvo, mas não foi possível registrar as imagens: ${imageError.message}. Os arquivos enviados foram limpos do armazenamento.`
            setError(imageFailure)
          }
        }
      }
      if (!imageFailure) {
        setMessage(editing ? 'Produto atualizado.' : 'Produto cadastrado.')
        setDraft(emptyDraft); setEditing(null); setImageFiles([]); setExistingImages([])
      } else if (productId) {
        // Mantém os dados e as fotos selecionadas para permitir nova tentativa sem duplicar o produto.
        setEditing(productId)
      }
      await loadProducts(store.id)
    }
    setSaving(false)
  }

  async function setCoverImage(index: number) {
    if (!editing || !store || index < 0 || index >= existingImages.length) return
    const reordered = [...existingImages]
    const [chosen] = reordered.splice(index, 1)
    reordered.unshift(chosen)
    setSaving(true); setError(''); setMessage('')
    for (let position = 0; position < reordered.length; position++) {
      const { error: orderError } = await supabase.from('produto_imagens').update({ ordem: position }).eq('produto_id', editing).eq('caminho_storage', reordered[position].caminho_storage)
      if (orderError) { setError('Não foi possível alterar a foto principal: ' + orderError.message); setSaving(false); return }
    }
    setExistingImages(reordered.map((image, ordem) => ({ ...image, ordem })))
    setMessage('Foto principal atualizada na vitrine.')
    await loadProducts(store.id)
    setSaving(false)
  }

  async function removeExistingImage(image: { caminho_storage: string; url: string; ordem: number }) {
    if (!store || !editing || !window.confirm('Excluir esta foto do produto? Esta ação não pode ser desfeita.')) return
    setSaving(true); setError(''); setMessage('')
    const { error: rowError } = await supabase.from('produto_imagens').delete()
      .eq('loja_id', store.id).eq('produto_id', editing).eq('caminho_storage', image.caminho_storage)
    if (rowError) { setError('Não foi possível remover a foto: ' + rowError.message); setSaving(false); return }

    const remaining = existingImages.filter(item => item.caminho_storage !== image.caminho_storage)
    let storageWarning = ''
    const { error: storageError } = await supabase.storage.from('produtos').remove([image.caminho_storage])
    if (storageError) storageWarning = ' A referência foi removida, mas o arquivo pode continuar no armazenamento: ' + storageError.message

    for (let position = 0; position < remaining.length; position++) {
      const { error: orderError } = await supabase.from('produto_imagens').update({ ordem: position })
        .eq('loja_id', store.id).eq('produto_id', editing).eq('caminho_storage', remaining[position].caminho_storage)
      if (orderError) {
        setError('A foto foi removida, mas não foi possível reorganizar as restantes: ' + orderError.message + storageWarning)
        setSaving(false)
        await loadProducts(store.id)
        return
      }
    }
    setExistingImages(remaining.map((item, ordem) => ({ ...item, ordem })))
    setMessage('Foto removida. A próxima imagem disponível passa a ser a capa.' + storageWarning)
    await loadProducts(store.id)
    setSaving(false)
  }

  async function toggleProduct(product: Product) {
    if (!store) return
    const { error: updateError } = await supabase.from('produtos').update({ ativo: !product.ativo }).eq('id', product.id).eq('loja_id', store.id)
    if (updateError) setError(updateError.message); else await loadProducts(store.id)
  }

  async function deleteProduct(product: Product) {
    if (!store || !window.confirm(`Excluir “${product.nome}”? Esta ação não pode ser desfeita.`)) return
    setSaving(true); setError(''); setMessage('')
    const { data: images, error: imagesError } = await supabase.from('produto_imagens')
      .select('caminho_storage').eq('loja_id', store.id).eq('produto_id', product.id)
    if (imagesError) { setError('Não foi possível verificar as fotos do produto: ' + imagesError.message); setSaving(false); return }
    const { error: deleteError } = await supabase.from('produtos').delete()
      .eq('id', product.id).eq('loja_id', store.id)
    if (deleteError) {
      setError(deleteError.message)
    } else {
      let warning = ''
      const paths = (images || []).map(image => image.caminho_storage)
      if (paths.length) {
        const { error: storageError } = await supabase.storage.from('produtos').remove(paths)
        if (storageError) warning = ' As referências foram removidas, mas algumas fotos podem continuar no armazenamento: ' + storageError.message
      }
      setMessage('Produto excluído.' + warning)
      await loadProducts(store.id)
    }
    setSaving(false)
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault()
    if (!store) return
    setSaving(true); setError(''); setMessage('')
    const cleanCategories = [...new Set(categories.split(',').map(value => value.trim()).filter(Boolean))]
    if (!cleanCategories.length) { setError('Informe pelo menos uma categoria.'); setSaving(false); return }
    if (!/^#[0-9a-fA-F]{6}$/.test(primaryColor)) { setError('Escolha uma cor válida.'); setSaving(false); return }
    const { error: updateError } = await supabase.from('lojas').update({ nome: storeName.trim(), whatsapp: whatsapp.replace(/\D/g, '') }).eq('id', store.id)
    if (updateError) setError(updateError.message)
    else {
      const { error: configError } = await supabase.from('configuracoes_loja').upsert({ loja_id: store.id, titulo_hero: heroTitle.trim(), palavra_destaque: heroHighlight.trim(), texto_apoio: heroText.trim() || null, categorias: cleanCategories, cor_primaria: primaryColor }, { onConflict: 'loja_id' })
      if (configError) setError(`Dados básicos salvos, mas a personalização não foi salva: ${configError.message}`)
      else { setStore({ ...store, nome: storeName.trim(), whatsapp: whatsapp.replace(/\D/g, '') }); setCategories(cleanCategories.join(', ')); setMessage('Dados e aparência da vitrine atualizados.') }
    }
    setSaving(false)
  }

  const allPreviewImages = [...existingImages.map(image => image.url), ...previewImages]

  if (!isSupabaseConfigured) return <div className="admin-page"><div className="admin-login"><span className="admin-kicker">MULTI-LOJAS</span><h1>Conecte sua loja</h1><p>O painel já está preparado, mas falta configurar as credenciais do Supabase.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_ANON_KEY</code><p className="admin-help">Copie .env.example para .env.local, preencha os dados do seu projeto Supabase e reinicie a aplicação.</p><a href="/">Voltar para a vitrine</a></div></div>
  if (loading) return <div className="admin-page"><div className="admin-loading">Carregando painel da loja…</div></div>

  if (!store) return <div className="admin-page"><form className="admin-login" onSubmit={signIn}><span className="admin-kicker">ÁREA DO LOJISTA</span><h1>Bem-vinda à sua loja.</h1><p>Entre com seu e-mail e senha para administrar seus produtos.</p><label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label><label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></label>{error && <p className="admin-error">{error}</p>}<button className="admin-primary" disabled={saving}>{saving ? 'Entrando…' : 'Entrar no painel'}</button><a href="/">Voltar para a vitrine</a></form></div>

  return <div className="admin-page"><header className="admin-top"><a className="admin-logo" href="/"><span>G</span><b>MULTI-LOJAS</b></a><div><span>{userEmail}</span><button onClick={signOut}><LogOut size={16}/> Sair</button></div></header><main className="admin-main"><div className="admin-welcome"><div><span className="admin-kicker">PAINEL DA LOJA</span><h1>{store.nome}</h1><p>Gerencie sua vitrine, produtos e informações de contato.</p></div><a className="admin-store-link" href={`/loja/${store.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Ver vitrine</a></div><nav className="admin-tabs"><button className={tab === 'products' ? 'current' : ''} onClick={() => setTab('products')}><Package size={16}/> Produtos</button><button className={tab === 'orders' ? 'current' : ''} onClick={() => setTab('orders')}><ClipboardList size={16}/> Pedidos</button><button className={tab === 'settings' ? 'current' : ''} onClick={() => setTab('settings')}><Settings size={16}/> Dados da loja</button></nav>{message && <p className="admin-success">{message}</p>}{error && <p className="admin-error">{error}</p>}
  {tab === 'orders' ? <Orders storeId={store.id}/> : tab === 'products' ? <section className="admin-content"><div className="admin-section-title"><div><h2>Seus produtos</h2><p>{products.length} cadastrados · alterações ficam salvas na sua loja</p></div></div><form id="product-form" className="product-editor" onSubmit={saveProduct}><h3>{editing ? 'Editar produto' : 'Adicionar produto'}</h3><div className="admin-form-grid"><label>Nome do produto<input value={draft.nome} onChange={e => setDraft({ ...draft, nome: e.target.value })} required placeholder="Ex.: Vestido Aurora" /></label><label>Categoria<select value={draft.categoria} onChange={e => setDraft({ ...draft, categoria: e.target.value })}><option>Roupas</option><option>Perfumaria</option><option>Bijouteria</option></select></label><label>Preço (R$)<input inputMode="decimal" value={draft.preco} onChange={e => setDraft({ ...draft, preco: e.target.value })} required placeholder="99,90" /></label><label>Tamanhos<input value={draft.tamanhos} onChange={e => setDraft({ ...draft, tamanhos: e.target.value })} placeholder="P, M, G (vazio = sem tamanho)" /></label><label>Selo opcional<input value={draft.selo} onChange={e => setDraft({ ...draft, selo: e.target.value })} placeholder="Novo, Destaque..." /></label><label>Descrição<input value={draft.descricao} onChange={e => setDraft({ ...draft, descricao: e.target.value })} placeholder="Detalhes do produto" /></label><label className="admin-image-field">Fotos do produto (até 3)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setImageFiles(Array.from(e.target.files || []).slice(0, Math.max(0, 3 - existingImages.length)))} disabled={existingImages.length >= 3} /><small>{imageFiles.length ? `${imageFiles.length} foto(s) selecionada(s)` : 'Selecione até três imagens. As novas fotos serão adicionadas ao salvar.'}</small></label></div><div className="admin-product-preview"><span className="admin-kicker">PRÉVIA NA VITRINE</span><div className="admin-preview-card"><div className="admin-preview-photo">{allPreviewImages[0] ? <img src={allPreviewImages[0]} alt="Prévia da foto do produto"/> : <span>{draft.categoria === "Roupas" ? "👗" : draft.categoria === "Perfumaria" ? "🧴" : "💎"}</span>}{draft.selo.trim() && <em>{draft.selo.trim()}</em>}</div><div className="admin-preview-info"><small>{draft.categoria || "Categoria"}</small><strong>{draft.nome.trim() || "Nome do produto"}</strong>{draft.tamanhos.trim() && <span className="admin-preview-sizes">{draft.tamanhos.split(",").map(v=>v.trim()).filter(Boolean).join(" · ")}</span>}<b>{draftPrice(draft.preco)}</b><p>{draft.descricao.trim() || "A descrição do produto aparecerá aqui."}</p></div></div>{existingImages.length > 0 && <div className="admin-existing-photos"><small>FOTOS CADASTRADAS · selecione uma para usar como capa</small><div>{existingImages.map((image, index) => <div className="admin-photo-item" key={image.caminho_storage}><button type="button" className={index === 0 ? 'is-cover' : ''} onClick={() => void setCoverImage(index)} disabled={saving} aria-label={index === 0 ? 'Foto principal atual' : 'Definir esta foto como principal'}><img src={image.url} alt={`Foto cadastrada ${index + 1}`}/><span>{index === 0 ? 'Capa atual' : 'Usar como capa'}</span></button><button type="button" className="admin-photo-delete" onClick={() => void removeExistingImage(image)} disabled={saving}>Excluir foto</button></div>)}</div></div>}{previewImages.length > 0 && <small>{previewImages.length} nova(s) foto(s) selecionada(s) · serão adicionadas ao salvar</small>}</div><label className="admin-check"><input type="checkbox" checked={draft.ativo} onChange={e => setDraft({ ...draft, ativo: e.target.checked })}/> Produto visível na vitrine</label><div className="admin-form-actions"><button className="admin-primary" disabled={saving}>{saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar produto'}</button>{editing && <button type="button" className="admin-secondary" onClick={() => { setEditing(null); setDraft(emptyDraft); setImageFiles([]); setExistingImages([]) }}>Cancelar edição</button>}</div></form><div className="admin-product-list">{products.map(product => <article className="admin-product" key={product.id}><div className="admin-product-icon">{product.produto_imagens?.[0]?.caminho_storage ? <img src={supabase.storage.from('produtos').getPublicUrl(product.produto_imagens[0].caminho_storage).data.publicUrl} alt=""/> : product.categoria === 'Roupas' ? '👗' : product.categoria === 'Perfumaria' ? '🧴' : '💎'}</div><div className="admin-product-text"><b>{product.nome}</b><span>{product.categoria} · {currency(Number(product.preco))}{product.tamanhos.length ? ` · ${product.tamanhos.join(', ')}` : ''}</span></div><span className={product.ativo ? 'admin-status on' : 'admin-status'}>{product.ativo ? 'Ativo' : 'Oculto'}</span><button title="Editar" aria-label={`Editar ${product.nome}`} onClick={() => startEdit(product)}><Pencil size={16}/></button><button title={product.ativo ? 'Ocultar' : 'Ativar'} aria-label={product.ativo ? 'Ocultar produto' : 'Ativar produto'} onClick={() => void toggleProduct(product)}>{product.ativo ? <EyeOff size={16}/> : <Eye size={16}/>}</button><button title="Excluir" aria-label={`Excluir ${product.nome}`} onClick={() => void deleteProduct(product)}><Trash2 size={16}/></button></article>)}{products.length === 0 && <p className="admin-empty">Você ainda não cadastrou produtos. Use o formulário acima para começar.</p>}</div></section> : <section className="admin-content"><form className="product-editor" onSubmit={saveSettings}><h2><Store size={19}/> Informações da loja</h2><p>Esses dados serão usados na identificação e no contato com seus clientes.</p><div className="admin-form-grid"><label>Nome da loja<input value={storeName} onChange={e => setStoreName(e.target.value)} required /></label><label>WhatsApp com DDI e DDD<input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="5511999999999" /></label></div><h3 className="admin-settings-heading">Aparência da vitrine</h3><div className="admin-form-grid"><label>Título principal<input value={heroTitle} onChange={e => setHeroTitle(e.target.value)} maxLength={90} placeholder="Seu estilo, sua essência." /></label><label>Palavra em destaque<input value={heroHighlight} onChange={e => setHeroHighlight(e.target.value)} maxLength={40} placeholder="essência." /></label><label className="admin-wide-field">Texto de apresentação<input value={heroText} onChange={e => setHeroText(e.target.value)} maxLength={180} placeholder="Apresente sua loja aos clientes" /></label><label className="admin-wide-field">Categorias (separe por vírgulas)<input value={categories} onChange={e => setCategories(e.target.value)} placeholder="Roupas, Perfumaria, Bijouteria" /><small>Use os mesmos nomes das categorias dos seus produtos.</small></label><label className="admin-color-field">Cor principal da vitrine<input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} /><small>Aplicada aos destaques e botões.</small></label></div><div className="admin-form-actions"><button className="admin-primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar personalização'}</button></div></form><div className="admin-info-card"><b>Endereço público</b><p>/loja/{store.slug}</p><small>As alterações ficam visíveis na vitrine pública após salvar.</small><a className="admin-action-link" href={`/loja/${store.slug}`} target="_blank" rel="noreferrer">Abrir vitrine para conferir <ExternalLink size={14}/></a></div></section>}</main></div>
}
