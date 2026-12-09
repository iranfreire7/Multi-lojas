import { useEffect, useMemo, useState } from 'react'
import { Search, Store, ArrowUpRight, Sparkles } from 'lucide-react'
import { supabase } from './lib/supabase'

type StoreItem = { id: string; nome: string; slug: string }

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')

export default function PublicDirectory() {
  const [stores, setStores] = useState<StoreItem[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadStores() {
      setLoading(true)
      setError('')
      const { data, error: queryError } = await supabase
        .from('lojas')
        .select('id,nome,slug')
        .eq('ativa', true)
        .order('nome', { ascending: true })

      if (!active) return
      if (queryError) {
        setError('Não foi possível carregar as lojas agora. Tente novamente em instantes.')
      } else {
        setStores((data || []) as StoreItem[])
      }
      setLoading(false)
    }
    void loadStores()
    return () => { active = false }
  }, [])

  const visibleStores = useMemo(() => {
    const term = normalize(search.trim())
    return stores.filter(store => normalize(store.nome).includes(term))
  }, [stores, search])

  return (
    <div className="directory-page">
      <div className="announcement"><Sparkles size={14} /> UM LUGAR, VÁRIAS LOJAS · DESCUBRA NOVAS VITRINES</div>
      <header className="directory-header">
        <a className="brand" href="/" aria-label="Multi-lojas, página inicial">
          <span className="brand-mark">M</span>
          <span><strong>MULTI-LOJAS</strong><small>SUA VITRINE, SEU JEITO</small></span>
        </a>
        <span className="directory-header-note">Explore lojas independentes</span>
      </header>

      <main>
        <section className="directory-hero">
          <div className="directory-hero-copy">
            <span className="eyebrow">DESCUBRA. ESCOLHA. COMPRE.</span>
            <h1>Boas escolhas<br />começam <em>aqui.</em></h1>
            <p>Encontre lojas, explore produtos e faça seu pedido diretamente com quem vende.</p>
            <a className="primary-btn directory-cta" href="#lojas">EXPLORAR LOJAS <span>↗</span></a>
          </div>
          <div className="directory-hero-art" aria-hidden="true">
            <div className="directory-orbit directory-orbit-one" />
            <div className="directory-orbit directory-orbit-two" />
            <div className="directory-store-symbol"><Store size={88} strokeWidth={1} /></div>
            <span>VITRINES QUE CONECTAM ✦</span>
          </div>
        </section>

        <section className="directory-benefits">
          <div><span>✧</span><p><b>Várias lojas</b><small>Descubra diferentes vitrines</small></p></div>
          <div><span>♡</span><p><b>Contato direto</b><small>Negocie com o vendedor</small></p></div>
          <div><span>◇</span><p><b>Compra simples</b><small>Pedido direto com a loja</small></p></div>
        </section>

        <section className="directory-catalog" id="lojas">
          <div className="section-heading">
            <div><span className="eyebrow">ESCOLHA SUA PRÓXIMA VITRINE</span><h2>Lojas disponíveis</h2></div>
            <span className="product-count">{loading ? 'Carregando…' : `${visibleStores.length} lojas`}</span>
          </div>
          <label className="directory-search">
            <Search size={18} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar loja pelo nome…" aria-label="Buscar loja pelo nome" />
          </label>

          {loading && <div className="directory-state">Carregando lojas disponíveis…</div>}
          {!loading && error && <div className="directory-state directory-error">{error}</div>}
          {!loading && !error && visibleStores.length === 0 && (
            <div className="directory-state">
              {stores.length === 0 ? 'Ainda não há lojas publicadas. Volte em breve!' : 'Nenhuma loja encontrada com esse nome.'}
            </div>
          )}
          {!loading && !error && visibleStores.length > 0 && (
            <div className="directory-grid">
              {visibleStores.map((store, index) => (
                <a className="directory-store-card" href={`/loja/${encodeURIComponent(store.slug)}`} key={store.id}>
                  <div className="directory-store-art"><span>{store.nome.trim().charAt(0).toLocaleUpperCase('pt-BR') || 'L'}</span><small>VITRINE {String(index + 1).padStart(2, '0')}</small></div>
                  <div className="directory-store-info"><div><span className="eyebrow">LOJA INDEPENDENTE</span><h3>{store.nome}</h3><p>Explore produtos e conheça esta vitrine.</p></div><span className="directory-open" aria-label={`Abrir loja ${store.nome}`}><ArrowUpRight size={19} /></span></div>
                </a>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="footer"><div className="footer-brand">MULTI-LOJAS <span>✦</span></div><p>Vitrines digitais para aproximar lojas e clientes.</p><small>© 2026 Multi-lojas · Plataforma gratuita nesta primeira versão</small></footer>
    </div>
  )
}
