'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2, Minus, Plus, ShoppingBag } from 'lucide-react'
import type { Produto } from '../../types'
import { Button, Card, EmptyState } from '../../components/ui'
import { comprarProdutosComoCliente } from '../../actions/booking.actions'
import { formatBRL } from '../../lib/format'

export function LojaProdutosClient({ produtos }: { produtos: Produto[] }) {
  const [quantidades, setQuantidades] = useState<Record<string, number>>({})
  const [confirmado, setConfirmado] = useState<{ nome: string; qtd: number; subtotal: number }[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function alterar(produto: Produto, delta: number) {
    setQuantidades((prev) => {
      const atual = prev[produto.id] ?? 0
      const prox = Math.max(0, Math.min(produto.estoque, atual + delta))
      if (prox === 0) {
        const next = { ...prev }
        delete next[produto.id]
        return next
      }
      return { ...prev, [produto.id]: prox }
    })
  }

  const itensSelecionados = produtos
    .map((p) => ({ produto: p, qtd: quantidades[p.id] ?? 0 }))
    .filter((i) => i.qtd > 0)

  const totalItens = itensSelecionados.reduce((s, i) => s + i.qtd, 0)
  const valorTotal = itensSelecionados.reduce((s, i) => s + i.produto.precoVenda * i.qtd, 0)

  function handleConfirmar() {
    if (itensSelecionados.length === 0) return
    setErro(null)
    const resumo = itensSelecionados.map((i) => ({
      nome: i.produto.nome,
      qtd: i.qtd,
      subtotal: i.produto.precoVenda * i.qtd,
    }))
    startTransition(async () => {
      try {
        const res = await comprarProdutosComoCliente(
          itensSelecionados.map((i) => ({ produtoId: i.produto.id, quantidade: i.qtd })),
        )
        if (res.error) {
          setErro(res.error)
          return
        }
        setConfirmado(resumo)
        setQuantidades({})
      } catch {
        setErro('Não foi possível confirmar o pedido. Tente novamente.')
      }
    })
  }

  if (confirmado) {
    const totalConfirmado = confirmado.reduce((s, i) => s + i.subtotal, 0)
    return (
      <Card className="flex flex-col items-center gap-3 p-8 text-center">
        <CheckCircle2 size={40} className="text-status-green" aria-hidden="true" />
        <h2 className="text-lg text-text-primary">Pedido reservado!</h2>
        <p className="text-sm text-text-secondary">
          Seus produtos já estão separados. É só retirar e pagar na barbearia.
        </p>
        <div className="mt-2 w-full max-w-sm rounded-lg border border-border bg-surface-raised p-3 text-left text-sm">
          {confirmado.map((item) => (
            <div key={item.nome} className="flex items-center justify-between py-1">
              <span className="text-text-primary">
                <span className="mono-value text-brass">{item.qtd}×</span> {item.nome}
              </span>
              <span className="mono-value text-text-secondary">{formatBRL(item.subtotal)}</span>
            </div>
          ))}
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-medium">
            <span className="text-text-secondary">Total</span>
            <span className="mono-value text-brass">{formatBRL(totalConfirmado)}</span>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setConfirmado(null)}>
          Fazer outro pedido
        </Button>
      </Card>
    )
  }

  if (produtos.length === 0) {
    return (
      <EmptyState
        title="Nenhum produto disponível no momento"
        description="Em breve nossos produtos estarão disponíveis para reserva por aqui."
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">
        Reserve seus produtos pelo site e retire direto na barbearia (pagamento na retirada).
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {produtos.map((produto) => {
          const qtd = quantidades[produto.id] ?? 0
          return (
            <Card key={produto.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text-primary">{produto.nome}</p>
                <p className="text-xs text-text-secondary">
                  {produto.categoria} · {produto.estoque} em estoque
                </p>
                <p className="mono-value mt-1 text-sm text-brass">{formatBRL(produto.precoVenda)}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => alterar(produto, -1)}
                  disabled={qtd === 0}
                  aria-label={`Remover 1 ${produto.nome}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-text-primary hover:border-brass disabled:opacity-30"
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className="mono-value w-5 text-center text-sm text-text-primary">{qtd}</span>
                <button
                  type="button"
                  onClick={() => alterar(produto, 1)}
                  disabled={qtd >= produto.estoque}
                  aria-label={`Adicionar 1 ${produto.nome}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-text-primary hover:border-brass disabled:opacity-30"
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            </Card>
          )
        })}
      </div>

      {erro && <p className="text-xs text-status-red">{erro}</p>}

      {totalItens > 0 && (
        <Card className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 border-brass p-4 lg:bottom-4">
          <div>
            <p className="text-xs text-text-secondary">
              {totalItens} {totalItens === 1 ? 'item selecionado' : 'itens selecionados'}
            </p>
            <p className="mono-value text-lg font-medium text-brass">{formatBRL(valorTotal)}</p>
          </div>
          <Button onClick={handleConfirmar} disabled={pending}>
            <ShoppingBag size={16} aria-hidden="true" />
            {pending ? 'Reservando...' : 'Reservar para retirada'}
          </Button>
        </Card>
      )}
    </div>
  )
}
