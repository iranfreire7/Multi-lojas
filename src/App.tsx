import { useMemo, useState } from 'react'
import Admin from './Admin'
import Reseller from './Reseller'
import PublicStore from './PublicStore'
import PublicDirectory from './PublicDirectory'
import SetPassword from './SetPassword'
import { Heart, Search, ShoppingBag, Menu, Plus, Minus, X, SlidersHorizontal, Sparkles } from 'lucide-react'

type Product = { id: number; name: string; category: string; price: number; sizes?: string[]; badge?: string; emoji: string }
const initialProducts: Product[] = [
  { id: 1, name: 'Vestido Aurora', category: 'Roupas', price: 149.9, sizes: ['P', 'M', 'G'], badge: 'Destaque', emoji: '👗' },
  { id: 2, name: 'Conjunto Elegance', category: 'Roupas', price: 189.9, sizes: ['M', 'G'], emoji: '✨' },
  { id: 3, name: 'Blusa Serena', category: 'Roupas', price: 89.9, sizes: ['P', 'M', 'G'], emoji: '👚' },
  { id: 4, name: 'Essência Bloom', category: 'Perfumaria', price: 119.9, badge: 'Novo', emoji: '🌸' },
  { id: 5, name: 'Perfume Dourado', category: 'Perfumaria', price: 159.9, emoji: '🧴' },
  { id: 6, name: 'Body Splash Fresh', category: 'Perfumaria', price: 69.9, emoji: '💐' },
  { id: 7, name: 'Brinco Pérola', category: 'Bijouteria', price: 39.9, emoji: '💎' },
  { id: 8, name: 'Colar Delicado', category: 'Bijouteria', price: 54.9, emoji: '📿' },
  { id: 9, name: 'Pulseira Luz', category: 'Bijouteria', price: 44.9, emoji: '✨' },
]
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function Storefront() {
  const [category, setCategory] = useState('Tudo')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('featured')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState<number[]>([])
  const [cart, setCart] = useState<{ product: Product; qty: number; size: string }[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({})
  const categories = ['Tudo', 'Roupas', 'Perfumaria', 'Bijouteria']

  const visible = useMemo(() => {
    const normalized = search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const result = initialProducts.filter(p => (category === 'Tudo' || p.category === category)
      && (!favoritesOnly || favorites.includes(p.id))
      && (p.name + ' ' + p.category).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(normalized))
    if (sort === 'low') result.sort((a, b) => a.price - b.price)
    if (sort === 'high') result.sort((a, b) => b.price - a.price)
    return result
  }, [category, search, sort, favoritesOnly, favorites])

  const count = cart.reduce((sum, item) => sum + item.qty, 0)
  const total = cart.reduce((sum, item) => sum + item.product.price * item.qty, 0)
  function add(product: Product) {
    const size = selectedSizes[product.id] || product.sizes?.[0] || ''
    setCart(current => {
      const found = current.find(item => item.product.id === product.id && item.size === size)
      return found ? current.map(item => item === found ? { ...item, qty: item.qty + 1 } : item) : [...current, { product, qty: 1, size }]
    })
    setCartOpen(true)
  }
  function changeQty(id: number, size: string, delta: number) {
    setCart(current => current.map(item => item.product.id === id && item.size === size ? { ...item, qty: item.qty + delta } : item).filter(item => item.qty > 0))
  }
  function checkout() {
    const lines = cart.map(item => `- ${item.qty}x ${item.product.name}${item.size ? ` (tam. ${item.size})` : ''}: ${money(item.product.price * item.qty)}`).join('\n')
    const message = encodeURIComponent(`Olá, Glamour Fácil! Quero fazer este pedido:\n${lines}\nTotal: ${money(total)}\nPagamento: combinar pelo WhatsApp`)
    window.open(`https://wa.me/?text=${message}`, '_blank', 'noopener,noreferrer')
  }

  return <div className="app-shell">
    <div className="announcement"><Sparkles size={14} /> SUA VITRINE, SEU ESTILO — novidades toda semana</div>
    <header className="header">
      <button className="icon-btn mobile-menu" aria-label="Abrir menu" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button>
      <a className="brand" href="#"><span className="brand-mark">G</span><span><strong>GLAMOUR FÁCIL</strong><small>MODA • PERFUMARIA • ACESSÓRIOS</small></span></a>
      <nav className={menuOpen ? 'nav nav-open' : 'nav'}>{categories.slice(1).map(item => <button key={item} onClick={() => { setCategory(item); setMenuOpen(false) }}>{item}</button>)}</nav>
      <div className="header-actions">
        <button className={favoritesOnly ? 'icon-btn active' : 'icon-btn'} aria-label="Mostrar favoritos" onClick={() => setFavoritesOnly(!favoritesOnly)}><Heart /></button>
        <button className="cart-trigger" onClick={() => setCartOpen(true)}><ShoppingBag size={18} /><span>Sacola</span><b>{count}</b></button>
      </div>
    </header>
    <main>
      <section className="hero">
        <div className="hero-copy"><span className="eyebrow">COLEÇÃO ESPECIAL</span><h1>Seu estilo,<br />sua <em>essência.</em></h1><p>Peças escolhidas com carinho para acompanhar você em todos os momentos.</p><button className="primary-btn" onClick={() => { setCategory('Tudo'); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }) }}>EXPLORAR COLEÇÃO <span>↗</span></button></div>
        <div className="hero-art"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-flower">✿</div><div className="hero-caption">BELEZA EM CADA DETALHE <span>✦</span></div></div>
      </section>
      <section className="benefits"><div><span>✧</span><p><b>Escolha especial</b><small>Produtos selecionados</small></p></div><div><span>♡</span><p><b>Atendimento próximo</b><small>Fale direto com a loja</small></p></div><div><span>◇</span><p><b>Compra simples</b><small>Pedido pelo WhatsApp</small></p></div></section>
      <section className="catalog" id="catalogo">
        <div className="section-heading"><div><span className="eyebrow">DESCUBRA SEUS FAVORITOS</span><h2>Nossa coleção</h2></div><span className="product-count">{visible.length} produtos</span></div>
        <div className="toolbar"><div className="category-tabs">{categories.map(item => <button key={item} className={category === item ? 'selected' : ''} onClick={() => { setCategory(item); setFavoritesOnly(false) }}>{item}</button>)}</div><div className="filters"><label className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar produto..." /></label><label className="sort-box"><SlidersHorizontal size={16} /><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Ordenar produtos"><option value="featured">Destaques</option><option value="low">Menor preço</option><option value="high">Maior preço</option></select></label></div></div>
        {favoritesOnly && <p className="filter-note">Exibindo seus favoritos <button onClick={() => setFavoritesOnly(false)}>Limpar filtro</button></p>}
        <div className="product-grid">{visible.map(product => <article className="product-card" key={product.id}><div className="product-art"><span className="product-emoji">{product.emoji}</span>{product.badge && <span className="product-badge">{product.badge}</span>}<button className={favorites.includes(product.id) ? 'favorite favorited' : 'favorite'} aria-label="Favoritar produto" onClick={() => setFavorites(current => current.includes(product.id) ? current.filter(id => id !== product.id) : [...current, product.id])}><Heart size={18} fill={favorites.includes(product.id) ? 'currentColor' : 'none'} /></button></div><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3>{product.sizes && <div className="sizes" aria-label="Escolha o tamanho">{product.sizes.map(size => <button key={size} className={(selectedSizes[product.id] || 'M') === size ? 'size-selected' : ''} onClick={() => setSelectedSizes(current => ({ ...current, [product.id]: size }))}>{size}</button>)}</div>}<div className="product-bottom"><div><strong>{money(product.price)}</strong><small>ou 2x de {money(product.price / 2)}</small></div><button className="add-btn" aria-label={`Adicionar ${product.name} à sacola`} onClick={() => add(product)}><Plus size={19} /></button></div></div></article>)}</div>
        {visible.length === 0 && <div className="empty-state">Nenhum produto encontrado. Tente outra busca.</div>}
      </section>
    </main>
    <footer className="footer"><div className="footer-brand">GLAMOUR FÁCIL <span>✦</span></div><p>Obrigada por visitar nossa loja. Feito com carinho para você.</p><small>© 2026 Glamour Fácil · Vitrine demonstrativa da plataforma Multi-lojas</small></footer>
    {cartOpen && <div className="drawer-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">SUA SELEÇÃO</span><h2>Sacola ({count})</h2></div><button className="icon-btn" aria-label="Fechar sacola" onClick={() => setCartOpen(false)}><X /></button></div>{cart.length === 0 ? <div className="empty-state">Sua sacola está vazia.</div> : <><div className="cart-items">{cart.map(item => <div className="cart-item" key={item.product.id + item.size}><div className="cart-thumb">{item.product.emoji}</div><div className="cart-item-info"><b>{item.product.name}</b><small>{item.size ? `Tamanho ${item.size} · ` : ''}{money(item.product.price)}</small><div className="quantity"><button aria-label="Diminuir quantidade" onClick={() => changeQty(item.product.id, item.size, -1)}><Minus size={13} /></button><span>{item.qty}</span><button aria-label="Aumentar quantidade" onClick={() => changeQty(item.product.id, item.size, 1)}><Plus size={13} /></button></div></div><strong>{money(item.product.price * item.qty)}</strong></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><b>{money(total)}</b></div><small>Frete e entrega combinados diretamente com a loja.</small><button className="primary-btn checkout-btn" onClick={checkout}>FINALIZAR PELO WHATSAPP ↗</button><button className="continue-btn" onClick={() => setCartOpen(false)}>Continuar comprando</button></div></>}</aside></div>}
  </div>
}

export default function App() {
  if (window.location.pathname.startsWith('/revendedor')) return <Reseller />
  if (window.location.pathname.startsWith('/loja/')) return <PublicStore />
  if (window.location.pathname.startsWith('/definir-senha')) return <SetPassword />
  return window.location.pathname.startsWith('/admin') ? <Admin /> : <PublicDirectory />
}
