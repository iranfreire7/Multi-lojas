import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'
import { supabase } from './lib/supabase'

type Status = 'novo' | 'confirmado' | 'preparando' | 'pronto' | 'pago' | 'enviado' | 'entregue' | 'cancelado'
type Order = {
  id: string
  status: Status
  metodo_pagamento: string
  total: number
  observacoes: string | null
  created_at: string
  itens_pedido: { id: string; nome_produto: string; tamanho: string | null; quantidade: number; preco_unitario: number }[]
  historico_pedidos: { id: string; status: Status; observacao: string | null; created_at: string }[]
}
const statuses: { value: Status; label: string }[] = [
  { value: 'novo', label: 'Novo' },
  { value: 'confirmado', label: 'Confirmado' },
  { value: 'preparando', label: 'Em preparação' },
  { value: 'pronto', label: 'Pronto para retirada' },
  { value: 'pago', label: 'Pago' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'entregue', label: 'Entregue' },
  { value: 'cancelado', label: 'Cancelado' },
]
const money = (value: number) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export default function Orders({ storeId }: { storeId: string }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase
      .from('pedidos')
      .select('id,status,metodo_pagamento,total,observacoes,created_at,itens_pedido(id,nome_produto,tamanho,quantidade,preco_unitario),historico_pedidos(id,status,observacao,created_at)')
      .eq('loja_id', storeId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (queryError) setError(queryError.message)
    else setOrders((data || []) as Order[])
    setLoading(false)
  }, [storeId])

  useEffect(() => { void load() }, [load])

  async function changeStatus(order: Order, status: Status) {
    if (status === order.status) return
    setSaving(order.id)
    setError('')
    setMessage('')
    const { error: updateError } = await supabase.from('pedidos').update({ status }).eq('id', order.id).eq('loja_id', storeId)
    if (updateError) setError(updateError.message)
    else { setMessage('Status do pedido atualizado.'); await load() }
    setSaving(null)
  }

  return <section className="admin-content">
    <div className="admin-section-title admin-orders-heading">
      <div><h2><ClipboardList size={21}/> Pedidos recebidos</h2><p>Últimos 100 pedidos desta loja, com histórico de status.</p></div>
      <button className="admin-secondary admin-refresh" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> Atualizar</button>
    </div>
    {message && <p className="admin-success">{message}</p>}
    {error && <p className="admin-error">{error}</p>}
    {loading ? <div className="admin-info-card">Carregando pedidos…</div> : orders.length === 0 ? <div className="admin-info-card admin-orders-empty">Ainda não há pedidos registrados para esta loja.</div> :
      <div className="admin-orders-list">{orders.map(order => {
        const isOpen = expanded === order.id
        return <article className="admin-order-card" key={order.id}>
          <div className="admin-order-top">
            <div><span className="admin-kicker">PEDIDO · {order.id.slice(0, 8).toUpperCase()}</span><b>{money(Number(order.total))}</b><small>{date(order.created_at)} · {order.itens_pedido?.reduce((sum, item) => sum + item.quantidade, 0) || 0} item(ns)</small></div>
            <div className="admin-order-controls">
              <select aria-label="Status do pedido" value={order.status} disabled={saving === order.id} onChange={event => void changeStatus(order, event.target.value as Status)}>
                {statuses.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
              <button className="admin-order-expand" onClick={() => setExpanded(isOpen ? null : order.id)} aria-label={isOpen ? 'Recolher detalhes' : 'Ver detalhes'}>{isOpen ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}</button>
            </div>
          </div>
          {isOpen && <div className="admin-order-details">
            <div><b>Forma de pagamento</b><span>{({ combinar: 'Combinar com a loja', pix: 'Pix', dinheiro: 'Dinheiro', cartao_debito: 'Cartão de débito', cartao_credito: 'Cartão de crédito à vista', cartao_credito_2x: 'Cartão de crédito em até 2 vezes', outro: 'Outra forma — combinar com vendedor', debito: 'Débito', credito: 'Crédito à vista', credito_2x: 'Crédito em 2x' } as Record<string, string>)[order.metodo_pagamento] || order.metodo_pagamento}</span></div>
            {order.observacoes && <div><b>Observações</b><span>{order.observacoes}</span></div>}
            <b>Itens do pedido</b>
            {(order.itens_pedido || []).map(item => <div className="admin-order-item" key={item.id}><span>{item.quantidade}× {item.nome_produto}{item.tamanho ? ' · '+item.tamanho : ''}</span><b>{money(Number(item.preco_unitario) * item.quantidade)}</b></div>)}
            <b>Histórico</b>
            <ol className="admin-order-history">{(order.historico_pedidos || []).slice().sort((a,b) => a.created_at.localeCompare(b.created_at)).map(entry => <li key={entry.id}><span>{statuses.find(s => s.value === entry.status)?.label || entry.status}</span><small>{date(entry.created_at)}{entry.observacao ? ' · '+entry.observacao : ''}</small></li>)}</ol>
          </div>}
        </article>
      })}</div>}
  </section>
}
