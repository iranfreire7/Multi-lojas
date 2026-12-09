import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Heart, Search, ShoppingBag, Plus, Minus, X, SlidersHorizontal, Sparkles } from 'lucide-react'
import { supabase } from './lib/supabase'

type Shop = { id:string; nome:string; slug:string; whatsapp:string|null; ativa:boolean }
type Settings = { titulo_hero:string; palavra_destaque:string; texto_apoio:string|null; categorias:string[]; paleta:string; cor_primaria:string|null }
type Product = { id:string; nome:string; categoria:string; descricao:string|null; preco:number; tamanhos:string[]; selo:string|null; ativo:boolean; produto_imagens?: { caminho_storage:string; ordem:number }[] }
type CartLine = { product:Product; qty:number; size:string }
const money=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const emojiFor=(category:string)=>category==='Roupas'?'👗':category==='Perfumaria'?'🧴':'💎'
const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()

export default function PublicStore(){
  const slug=decodeURIComponent(window.location.pathname.split('/').filter(Boolean)[1]||'')
  const [shop,setShop]=useState<Shop|null>(null)
  const [settings,setSettings]=useState<Settings|null>(null)
  const [products,setProducts]=useState<Product[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [category,setCategory]=useState('Tudo')
  const [search,setSearch]=useState('')
  const [sort,setSort]=useState('featured')
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [favorites,setFavorites]=useState<string[]>([])
  const [cart,setCart]=useState<CartLine[]>([])
  const [cartOpen,setCartOpen]=useState(false)
  const [sizes,setSizes]=useState<Record<string,string>>({})

  useEffect(()=>{
    let alive=true
    async function load(){
      setLoading(true);setError('')
      const {data:storeData,error:storeError}=await supabase.from('lojas').select('id,nome,slug,whatsapp,ativa').eq('slug',slug).eq('ativa',true).maybeSingle()
      if(!alive)return
      if(storeError||!storeData){setError('Esta loja não foi encontrada ou está temporariamente indisponível.');setLoading(false);return}
      const [configResult,productResult]=await Promise.all([
        supabase.from('configuracoes_loja').select('loja_id,paleta,cor_primaria,titulo_hero,palavra_destaque,texto_apoio,categorias').eq('loja_id',storeData.id).maybeSingle(),
        supabase.from('produtos').select('id,nome,categoria,descricao,preco,tamanhos,selo,ativo,produto_imagens(caminho_storage,ordem)').eq('loja_id',storeData.id).eq('ativo',true).order('ordem').order('created_at',{ascending:false})
      ])
      if(!alive)return
      if(productResult.error){setError('Não foi possível carregar os produtos desta loja.');setLoading(false);return}
      setShop(storeData as Shop)
      setSettings((configResult.data||null) as Settings|null)
      setProducts((productResult.data||[]) as Product[])
      try{
        const saved=localStorage.getItem('multi-lojas-cart-'+storeData.id)
        if(saved)setCart(JSON.parse(saved) as CartLine[])
        const savedFav=localStorage.getItem('multi-lojas-favs-'+storeData.id)
        if(savedFav)setFavorites(JSON.parse(savedFav) as string[])
      }catch{setCart([]);setFavorites([])}
      setLoading(false)
    }
    void load()
    return ()=>{alive=false}
  },[slug])

  useEffect(()=>{if(shop)localStorage.setItem('multi-lojas-cart-'+shop.id,JSON.stringify(cart))},[cart,shop])
  useEffect(()=>{if(shop)localStorage.setItem('multi-lojas-favs-'+shop.id,JSON.stringify(favorites))},[favorites,shop])

  const categories=['Tudo',...(settings?.categorias?.length?settings.categorias:['Roupas','Perfumaria','Bijouteria'])]
  const visible=useMemo(()=>{
    const list=products.filter(p=>(category==='Tudo'||p.categoria===category)&&(!favoritesOnly||favorites.includes(p.id))&&normalize(p.nome+' '+p.categoria).includes(normalize(search)))
    if(sort==='low')list.sort((a,b)=>Number(a.preco)-Number(b.preco))
    if(sort==='high')list.sort((a,b)=>Number(b.preco)-Number(a.preco))
    return list
  },[products,category,favoritesOnly,favorites,search,sort])
  const count=cart.reduce((s,i)=>s+i.qty,0)
  const total=cart.reduce((s,i)=>s+Number(i.product.preco)*i.qty,0)
  const primary=settings?.cor_primaria||'#d4af37'
  const title=settings?.titulo_hero||'Seu estilo, sua essência.'
  const highlight=settings?.palavra_destaque||'essência.'
  const titleParts=title.split(highlight)
  function add(product:Product){
    const size=sizes[product.id]||(product.tamanhos.includes('M')?'M':product.tamanhos[0]||'')
    setCart(current=>{const found=current.find(i=>i.product.id===product.id&&i.size===size);return found?current.map(i=>i===found?{...i,qty:i.qty+1}:i):[...current,{product,qty:1,size}]})
    setCartOpen(true)
  }
  function changeQty(id:string,size:string,delta:number){setCart(current=>current.map(i=>i.product.id===id&&i.size===size?{...i,qty:i.qty+delta}:i).filter(i=>i.qty>0))}
  async function checkout(){
    if(!shop?.whatsapp){window.alert('O WhatsApp desta loja ainda não foi configurado.');return}
    if(!cart.length){window.alert('Sua sacola está vazia.');return}
    const whatsappWindow=window.open('about:blank','_blank')
    // Atualiza os dados do carrinho imediatamente antes de registrar o pedido.
    const {data:latestProducts,error:priceError}=await supabase
      .from('produtos')
      .select('id,nome,preco,tamanhos,ativo')
      .eq('loja_id',shop.id)
      .in('id',cart.map(i=>i.product.id))
    if(priceError||!latestProducts){if(whatsappWindow)whatsappWindow.close();window.alert('Não foi possível atualizar os preços. Tente novamente.');return}
    const freshCart=cart.map(line=>{
      const latest=latestProducts.find(product=>product.id===line.product.id)
      return latest&&latest.ativo?{...line,product:{...line.product,nome:latest.nome,preco:Number(latest.preco),tamanhos:latest.tamanhos||[]}}:null
    })
    if(freshCart.some(line=>!line)){
      if(whatsappWindow)whatsappWindow.close()
      window.alert('Um produto do carrinho não está mais disponível. Atualize sua sacola antes de continuar.')
      return
    }
    const currentCart=freshCart as CartLine[]
    if(currentCart.some(line=>line.size&&!line.product.tamanhos.includes(line.size))){
      if(whatsappWindow)whatsappWindow.close()
      window.alert('Uma opção de tamanho foi alterada. Atualize o tamanho do produto antes de continuar.')
      return
    }
    setCart(currentCart)
    const currentTotal=currentCart.reduce((sum,line)=>sum+Number(line.product.preco)*line.qty,0)
    const {data:orderId,error:orderError}=await supabase.rpc('criar_pedido_publico',{
      p_slug:shop.slug,
      p_itens:currentCart.map(i=>({produto_id:i.product.id,quantidade:i.qty,tamanho:i.size||null})),
      p_observacoes:null
    })
    if(orderError||!orderId){if(whatsappWindow)whatsappWindow.close();window.alert('Não foi possível registrar seu pedido. '+(orderError?.message||'Tente novamente.'));return}
    const lines=currentCart.map(i=>'- '+i.qty+'x '+i.product.nome+(i.size?' (tam. '+i.size+')':'')+': '+money(Number(i.product.preco)*i.qty)).join('\\n')
    const message=encodeURIComponent('Olá, '+shop.nome+'! Meu pedido foi registrado.\\nProtocolo: '+String(orderId).slice(0,8).toUpperCase()+'\\n'+lines+'\\nTotal: '+money(currentTotal)+'\\nGostaria de combinar os detalhes do pedido e a forma de pagamento.')
    const whatsappUrl='https://wa.me/'+shop.whatsapp.replace(/\\D/g,'')+'?text='+message
    if(whatsappWindow)whatsappWindow.location.href=whatsappUrl
    else window.location.href=whatsappUrl
  }

  if(loading)return <div className="public-store-state">Carregando vitrine…</div>
  if(error||!shop)return <div className="public-store-state"><h1>Loja indisponível</h1><p>{error||'Não foi possível encontrar esta loja.'}</p><a href="/">Voltar</a></div>

  return <div className="app-shell" style={{'--gold':primary} as CSSProperties}>
    <div className="announcement"><Sparkles size={14}/> VITRINE OFICIAL · {shop.nome.toLocaleUpperCase('pt-BR')}</div>
    <header className="header"><a className="brand" href={'/loja/'+shop.slug}><span className="brand-mark">{shop.nome.slice(0,1).toUpperCase()}</span><span><strong>{shop.nome.toLocaleUpperCase('pt-BR')}</strong><small>VITRINE DIGITAL</small></span></a><nav className="nav">{categories.slice(1).map(c=><button key={c} onClick={()=>setCategory(c)}>{c}</button>)}</nav><div className="header-actions"><button className={favoritesOnly?'icon-btn active':'icon-btn'} aria-label="Mostrar favoritos" onClick={()=>setFavoritesOnly(v=>!v)}><Heart/></button><button className="cart-trigger" onClick={()=>setCartOpen(true)}><ShoppingBag size={18}/><span>Sacola</span><b>{count}</b></button></div></header>
    <main><section className="hero"><div className="hero-copy"><span className="eyebrow">BEM-VINDA À NOSSA LOJA</span><h1>{titleParts[0]}<em>{highlight}</em>{titleParts[1]||''}</h1><p>{settings?.texto_apoio||'Escolhas especiais feitas com carinho para você.'}</p><button className="primary-btn" onClick={()=>document.getElementById('catalogo')?.scrollIntoView({behavior:'smooth'})}>EXPLORAR PRODUTOS <span>↗</span></button></div><div className="hero-art"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-flower">✿</div><div className="hero-caption">FEITO COM CARINHO <span>✦</span></div></div></section>
    <section className="benefits"><div><span>✧</span><p><b>Produtos selecionados</b><small>Uma vitrine especial</small></p></div><div><span>♡</span><p><b>Atendimento próximo</b><small>Fale direto com a loja</small></p></div><div><span>◇</span><p><b>Compra simples</b><small>Pedido pelo WhatsApp</small></p></div></section>
    <section className="catalog" id="catalogo"><div className="section-heading"><div><span className="eyebrow">DESCUBRA SEUS FAVORITOS</span><h2>Nossos produtos</h2></div><span className="product-count">{visible.length} produtos</span></div><div className="toolbar"><div className="category-tabs">{categories.map(c=><button key={c} className={category===c?'selected':''} onClick={()=>{setCategory(c);setFavoritesOnly(false)}}>{c}</button>)}</div><div className="filters"><label className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar produto…"/></label><label className="sort-box"><SlidersHorizontal size={16}/><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Ordenar produtos"><option value="featured">Destaques</option><option value="low">Menor preço</option><option value="high">Maior preço</option></select></label></div></div>{favoritesOnly&&<p className="filter-note">Exibindo favoritos <button onClick={()=>setFavoritesOnly(false)}>Limpar filtro</button></p>}<div className="product-grid">{visible.map(p=><article className="product-card" key={p.id}><div className="product-art">{p.produto_imagens?.length ? <img className="product-photo" src={supabase.storage.from('produtos').getPublicUrl([...p.produto_imagens].sort((a,b)=>a.ordem-b.ordem)[0].caminho_storage).data.publicUrl} alt={p.nome} loading="lazy"/> : <span className="product-emoji">{emojiFor(p.categoria)}</span>}{p.selo&&<span className="product-badge">{p.selo}</span>}<button className={favorites.includes(p.id)?'favorite favorited':'favorite'} aria-label={'Favoritar '+p.nome} onClick={()=>setFavorites(v=>v.includes(p.id)?v.filter(id=>id!==p.id):[...v,p.id])}><Heart size={18} fill={favorites.includes(p.id)?'currentColor':'none'}/></button></div><div className="product-info"><span className="product-category">{p.categoria}</span><h3>{p.nome}</h3>{p.tamanhos.length>0&&<div className="sizes" aria-label="Escolha o tamanho">{p.tamanhos.map(s=><button key={s} className={(sizes[p.id]||(p.tamanhos.includes('M')?'M':p.tamanhos[0]))===s?'size-selected':''} onClick={()=>setSizes(v=>({...v,[p.id]:s}))}>{s}</button>)}</div>}<div className="product-bottom"><div><strong>{money(Number(p.preco))}</strong></div><button className="add-btn" aria-label={'Adicionar '+p.nome+' à sacola'} onClick={()=>add(p)}><Plus size={19}/></button></div></div></article>)}</div>{visible.length===0&&<div className="empty-state">Nenhum produto encontrado.</div>}</section></main>
    <footer className="footer"><div className="footer-brand">{shop.nome} <span>✦</span></div><p>Obrigada por visitar nossa loja. Feito com carinho para você.</p><small>Vitrine digital · Multi-lojas</small></footer>
    {cartOpen&&<div className="drawer-backdrop" onClick={()=>setCartOpen(false)}><aside className="cart-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">SUA SELEÇÃO</span><h2>Sacola ({count})</h2></div><button className="icon-btn" aria-label="Fechar sacola" onClick={()=>setCartOpen(false)}><X/></button></div>{cart.length===0?<div className="empty-state">Sua sacola está vazia.</div>:<><div className="cart-items">{cart.map(i=><div className="cart-item" key={i.product.id+i.size}><div className="cart-thumb">{i.product.produto_imagens?.[0]?.caminho_storage ? <img src={supabase.storage.from('produtos').getPublicUrl(i.product.produto_imagens[0].caminho_storage).data.publicUrl} alt=""/> : emojiFor(i.product.categoria)}</div><div className="cart-item-info"><b>{i.product.nome}</b><small>{i.size?'Tamanho '+i.size+' · ':''}{money(Number(i.product.preco))}</small><div className="quantity"><button aria-label="Diminuir quantidade" onClick={()=>changeQty(i.product.id,i.size,-1)}><Minus size={13}/></button><span>{i.qty}</span><button aria-label="Aumentar quantidade" onClick={()=>changeQty(i.product.id,i.size,1)}><Plus size={13}/></button></div></div><strong>{money(Number(i.product.preco)*i.qty)}</strong></div>)}</div><div className="cart-summary"><div><span>Total</span><b>{money(total)}</b></div><button className="primary-btn checkout-btn" onClick={checkout}>FINALIZAR PELO WHATSAPP ↗</button><button className="continue-btn" onClick={()=>setCartOpen(false)}>Continuar comprando</button></div></>}</aside></div>}
  </div>
}
