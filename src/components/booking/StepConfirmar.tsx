'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2, Minus, Plus, ShoppingBag } from 'lucide-react'
import type { Assinatura, Barbeiro, Cliente, PlanoAssinatura, Produto, Servico } from '../../types'
import { Button, Card } from '../../components/ui'
import { agendarComoCliente } from '../../actions/booking.actions'
import { formatBRL } from '../../lib/format'
import { getPrecoServicoParaCliente, getUsosServicoNoMes } from '../../lib/derive'
import { formatDateDisplay, getHojeISO, mesReferenciaDeData } from '../../lib/dateUtils'
import { SubscriptionSavingsBlock } from './SubscriptionSavingsBlock'

interface StepConfirmarProps {
  servicoIds: string[]
  barbeiro: Barbeiro | undefined
  hora: string
  dataISO: string
  cliente: Cliente
  assinatura?: Assinatura
  plano?: PlanoAssinatura
  servicos: Servico[]
  produtosDisponiveis?: Produto[]
}

export function StepConfirmar({
  servicoIds,
  barbeiro,
  hora,
  dataISO,
  cliente,
  assinatura,
  plano,
  servicos,
  produtosDisponiveis = [],
}: StepConfirmarProps) {
  const [confirmado, setConfirmado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [quantidadesProdutos, setQuantidadesProdutos] = useState<Record<string, number>>({})
  const [mostrarProdutos, setMostrarProdutos] = useState(false)

  const servicosEscolhidos = servicoIds
    .map((id) => servicos.find((s) => s.id === id))
    .filter((s): s is Servico => Boolean(s))
  const nomesServicos = servicosEscolhidos.map((s) => s.nome).join(' + ')

  const produtosSelecionados = produtosDisponiveis
    .map((p) => ({ produto: p, qtd: quantidadesProdutos[p.id] ?? 0 }))
    .filter((i) => i.qtd > 0)
  const valorProdutos = produtosSelecionados.reduce((sum, i) => sum + i.produto.precoVenda * i.qtd, 0)

  function alterarProduto(produto: Produto, delta: number) {
    setQuantidadesProdutos((prev) => {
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

  function handleConfirmar() {
    if (!barbeiro || servicoIds.length === 0) return
    setErro(null)
    const extras = produtosSelecionados.map((i) => ({ produtoId: i.produto.id, quantidade: i.qtd }))
    startTransition(async () => {
      try {
        const resultado = await agendarComoCliente(
          hora,
          barbeiro.id,
          servicoIds,
          dataISO,
          extras.length > 0 ? extras : undefined,
        )
        if (resultado.error) {
          setErro(resultado.error)
          return
        }
        setConfirmado(true)
      } catch {
        setErro('Não foi possível agendar. Tente outro horário.')
      }
    })
  }

  const hojeISO = getHojeISO()
  const dataLabel = dataISO === hojeISO ? 'Hoje' : formatDateDisplay(dataISO)

  if (confirmado) {
    return (
      <Card className="flex flex-col items-center gap-3 p-8 text-center">
        <CheckCircle2 size={40} className="text-status-green" aria-hidden="true" />
        <h2 className="text-lg text-text-primary">Agendamento confirmado</h2>
        <p className="text-sm text-text-secondary">
          {nomesServicos} com {barbeiro?.nome} — {dataLabel}, {hora}.
        </p>
        {produtosSelecionados.length > 0 && (
          <p className="text-xs text-brass">
            Produtos reservados para retirada:{' '}
            {produtosSelecionados.map((i) => `${i.qtd}× ${i.produto.nome}`).join(', ')}
          </p>
        )}
      </Card>
    )
  }

  const assinanteAtivo = assinatura?.status === 'em_dia'
  const mesReferencia = mesReferenciaDeData(dataISO)

  let valorServicos = 0
  let todosInclusos = servicosEscolhidos.length > 0

  for (const servico of servicosEscolhidos) {
    const inclusao = plano?.servicosInclusos.find((i) => i.servicoId === servico.id)
    const usos = inclusao ? getUsosServicoNoMes(cliente, servico.id, mesReferencia) : 0
    const { valor, incluido } = getPrecoServicoParaCliente(servico, assinanteAtivo, inclusao, usos)
    valorServicos += valor
    if (!incluido) todosInclusos = false
  }

  const valorTotalFinal = valorServicos + valorProdutos

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg text-text-primary">Confirmar agendamento</h2>
      <Card className="flex flex-col gap-2 p-4">
        <Linha label="Serviço" valor={nomesServicos} />
        <Linha label="Barbeiro" valor={barbeiro?.nome ?? ''} />
        <Linha label="Horário" valor={`${dataLabel}, ${hora}`} />
        {produtosSelecionados.length > 0 && (
          <Linha
            label="Produtos"
            valor={produtosSelecionados.map((i) => `${i.qtd}× ${i.produto.nome}`).join(', ')}
          />
        )}
        <div className="divider-thin" />
        <Linha
          label="Valor"
          valor={
            todosInclusos && valorProdutos === 0
              ? 'Incluso no plano'
              : todosInclusos && valorProdutos > 0
                ? `Plano + ${formatBRL(valorProdutos)}`
                : formatBRL(valorTotalFinal)
          }
          destaque
        />
      </Card>

      {produtosDisponiveis.length > 0 && (
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setMostrarProdutos((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
              <ShoppingBag size={16} className="text-brass" aria-hidden="true" />
              Quer aproveitar e reservar algum produto?
            </span>
            <span className="text-xs text-accent">
              {mostrarProdutos ? 'Ocultar' : produtosSelecionados.length > 0 ? `${produtosSelecionados.length} selecionado(s)` : 'Ver produtos'}
            </span>
          </button>

          {mostrarProdutos && (
            <div className="mt-3 flex flex-col divide-y divide-border border-t border-border pt-2">
              {produtosDisponiveis.map((produto) => {
                const qtd = quantidadesProdutos[produto.id] ?? 0
                return (
                  <div key={produto.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm text-text-primary">{produto.nome}</p>
                      <p className="mono-value text-xs text-brass">{formatBRL(produto.precoVenda)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => alterarProduto(produto, -1)}
                        disabled={qtd === 0}
                        aria-label={`Remover 1 ${produto.nome}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-border text-text-primary hover:border-brass disabled:opacity-30"
                      >
                        <Minus size={12} aria-hidden="true" />
                      </button>
                      <span className="mono-value w-4 text-center text-xs text-text-primary">{qtd}</span>
                      <button
                        type="button"
                        onClick={() => alterarProduto(produto, 1)}
                        disabled={qtd >= produto.estoque}
                        aria-label={`Adicionar 1 ${produto.nome}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-border text-text-primary hover:border-brass disabled:opacity-30"
                      >
                        <Plus size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      <SubscriptionSavingsBlock cliente={cliente} assinatura={assinatura} plano={plano} servicos={servicos} />

      {erro && <p className="text-xs text-status-red">{erro}</p>}

      <Button onClick={handleConfirmar} disabled={pending}>
        {pending ? 'Confirmando...' : 'Confirmar agendamento'}
      </Button>
    </div>
  )
}

function Linha({ label, valor, destaque }: { label: string; valor: string; destaque?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="shrink-0 text-sm text-text-secondary">{label}</span>
      <span className={destaque ? 'mono-value text-right text-brass' : 'text-right text-sm text-text-primary'}>
        {valor}
      </span>
    </div>
  )
}
