'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2, Package, ShoppingBag, XCircle } from 'lucide-react'
import type { Barbeiro, Cliente, Produto, Venda } from '../../types'
import { Button, Card, EmptyState, SectionHeading } from '../../components/ui'
import { ProductRow } from './ProductRow'
import { NovoProdutoButton } from './NovoProdutoButton'
import { BestSellerRanking } from './BestSellerRanking'
import { cancelarPedidoProduto, marcarEntregaConcluida } from '../../actions/produtos.actions'
import { formatBRL } from '../../lib/format'
import { formatDateDisplay } from '../../lib/dateUtils'
import { cn } from '../../lib/cn'

type Aba = 'estoque' | 'entregas'

interface ProdutosAdminClientProps {
  produtos: Produto[]
  barbeiros: Barbeiro[]
  vendas: Venda[]
  clientes: Cliente[]
}

export function ProdutosAdminClient({ produtos, barbeiros, vendas, clientes }: ProdutosAdminClientProps) {
  const pendentes = vendas.filter((v) => v.statusEntrega === 'pendente')
  const [aba, setAba] = useState<Aba>(pendentes.length > 0 ? 'entregas' : 'estoque')
  const [erro, setErro] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const produtosPorId = new Map(produtos.map((p) => [p.id, p]))
  const clientesPorId = new Map(clientes.map((c) => [c.id, c]))
  const barbeirosPorId = new Map(barbeiros.map((b) => [b.id, b]))

  // Pedidos ordenados: pendentes primeiro, depois os mais recentes
  const pedidosOrdenados = [...vendas].sort((a, b) => {
    if (a.statusEntrega !== b.statusEntrega) return a.statusEntrega === 'pendente' ? -1 : 1
    return b.criadoEm.localeCompare(a.criadoEm)
  })

  function handleEntregar(vendaId: string) {
    setErro(null)
    setPendingId(vendaId)
    startTransition(async () => {
      try {
        const res = await marcarEntregaConcluida(vendaId)
        if (res.error) setErro(res.error)
      } catch {
        setErro('Não foi possível atualizar o pedido.')
      } finally {
        setPendingId(null)
      }
    })
  }

  function handleCancelar(vendaId: string) {
    setErro(null)
    setPendingId(vendaId)
    startTransition(async () => {
      try {
        const res = await cancelarPedidoProduto(vendaId)
        if (res.error) setErro(res.error)
      } catch {
        setErro('Não foi possível cancelar o pedido.')
      } finally {
        setPendingId(null)
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setAba('estoque')}
            className={cn(
              'flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              aba === 'estoque'
                ? 'bg-accent text-text-primary'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <Package size={15} aria-hidden="true" />
            Estoque
          </button>
          <button
            type="button"
            onClick={() => setAba('entregas')}
            className={cn(
              'flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              aba === 'entregas'
                ? 'bg-accent text-text-primary'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <ShoppingBag size={15} aria-hidden="true" />
            Pedidos / Entregas
            {pendentes.length > 0 && (
              <span className="rounded-full bg-status-amber px-2 py-0.5 text-xs font-semibold text-black">
                {pendentes.length}
              </span>
            )}
          </button>
        </div>

        {aba === 'estoque' && <NovoProdutoButton />}
      </div>

      {aba === 'estoque' ? (
        <div className="flex flex-col gap-8">
          <div>
            <SectionHeading>Estoque de produtos</SectionHeading>
            {produtos.length === 0 ? (
              <EmptyState
                title="Nenhum produto cadastrado"
                description="Cadastre o primeiro produto para começar a vender."
              />
            ) : (
              <Card>
                {produtos.map((produto) => (
                  <ProductRow key={produto.id} produto={produto} barbeiros={barbeiros} />
                ))}
              </Card>
            )}
          </div>
          <BestSellerRanking barbeiros={barbeiros} vendas={vendas} produtos={produtos} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <SectionHeading>Pedidos e entregas de produtos</SectionHeading>
          {erro && <p className="text-xs text-status-red">{erro}</p>}

          {pedidosOrdenados.length === 0 ? (
            <EmptyState
              title="Nenhuma compra registrada"
              description="Quando um cliente comprar ou reservar um produto pelo site, aparece aqui pra você entregar."
            />
          ) : (
            <Card>
              {pedidosOrdenados.map((venda) => {
                const produto = produtosPorId.get(venda.produtoId)
                const cliente = venda.clienteId ? clientesPorId.get(venda.clienteId) : undefined
                const barbeiro = venda.barbeiroId ? barbeirosPorId.get(venda.barbeiroId) : undefined
                const pendente = venda.statusEntrega === 'pendente'
                const ocupando = isPending && pendingId === venda.id

                return (
                  <div
                    key={venda.id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0"
                  >
                    <div className="min-w-[14rem] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-text-primary">
                          {cliente?.nome ?? 'Venda no balcão'}
                        </p>
                        {pendente ? (
                          <span className="rounded-full bg-status-amber/20 px-2 py-0.5 text-[11px] font-medium text-status-amber">
                            Aguardando retirada
                          </span>
                        ) : (
                          <span className="rounded-full bg-status-green-muted px-2 py-0.5 text-[11px] font-medium text-status-green">
                            Entregue
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-text-primary">
                        <span className="mono-value text-brass">{venda.quantidade}×</span>{' '}
                        {produto?.nome ?? 'Produto removido'}
                      </p>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {formatDateDisplay(venda.data)}
                        {cliente?.telefone ? ` · ${cliente.telefone}` : ''}
                        {barbeiro ? ` · Barbeiro: ${barbeiro.nome}` : ' · Venda direta da loja'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="mono-value text-sm font-medium text-text-primary">
                        {formatBRL(venda.valorTotal)}
                      </span>
                      {pendente && (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleEntregar(venda.id)}
                            disabled={ocupando}
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            {ocupando ? 'Salvando...' : 'Entregar'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCancelar(venda.id)}
                            disabled={ocupando}
                            aria-label="Cancelar pedido"
                          >
                            <XCircle size={14} aria-hidden="true" />
                            Cancelar
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
