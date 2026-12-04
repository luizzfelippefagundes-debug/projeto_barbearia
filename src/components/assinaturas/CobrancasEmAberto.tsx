'use client'

import { useState, useTransition } from 'react'
import { AlertTriangle, Check } from 'lucide-react'
import type { Assinatura, Cliente, PlanoAssinatura } from '../../types'
import { Button, Card, ConfirmDialog } from '../../components/ui'
import { cancelarAssinatura, reenviarCobranca } from '../../actions/assinaturas.actions'
import { avisoRecente } from '../../lib/cobranca'

export function CobrancasEmAberto({
  assinaturas,
  clientes,
  planos,
  avisosLigados,
}: {
  assinaturas: Assinatura[]
  clientes: Cliente[]
  planos: PlanoAssinatura[]
  avisosLigados: boolean
}) {
  const [pending, startTransition] = useTransition()
  const [agora] = useState(() => new Date())
  const [erro, setErro] = useState<string | null>(null)
  const [paraCancelar, setParaCancelar] = useState<Assinatura | null>(null)

  const emAberto = assinaturas.filter((a) => a.status === 'atrasado' || (a.cartaoRecusado && a.status !== 'cancelado'))
  if (emAberto.length === 0) return null

  const nomeDe = (a: Assinatura) => clientes.find((c) => c.id === a.clienteId)?.nome

  function executar(acao: () => Promise<{ error?: string }>) {
    setErro(null)
    startTransition(async () => {
      const resultado = await acao()
      if (resultado.error) setErro(resultado.error)
    })
  }

  return (
    <Card className="border-status-red/30 bg-status-red-muted p-4">
      <div className="mb-3 flex items-center gap-2 text-status-red">
        <AlertTriangle size={18} aria-hidden="true" />
        <p className="font-heading text-sm font-bold">
          {emAberto.length} {emAberto.length === 1 ? 'cobrança em aberto' : 'cobranças em aberto'}
        </p>
      </div>

      {!avisosLigados && (
        <p className="mb-3 text-xs text-text-secondary">
          Envio de avisos pelo WhatsApp desligado até a reconexão do número.
        </p>
      )}

      <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {emAberto.map((assinatura) => (
          <div key={assinatura.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-text-primary">
              {nomeDe(assinatura)}
              <span className="text-xs text-text-secondary">
                {' · '}
                {planos.find((p) => p.id === assinatura.planoId)?.nome}
              </span>
            </span>
            <div className="flex items-center gap-2">
              {assinatura.ultimoReenvioEm && avisoRecente(new Date(assinatura.ultimoReenvioEm), agora) ? (
                <span className="flex items-center gap-1.5 text-xs text-status-green">
                  <Check size={14} aria-hidden="true" /> Na fila de envio
                </span>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pending || !avisosLigados}
                  onClick={() => executar(() => reenviarCobranca(assinatura.id))}
                >
                  Reenviar cobrança
                </Button>
              )}
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setParaCancelar(assinatura)}>
                Cancelar
              </Button>
            </div>
          </div>
        ))}
      </div>

      {erro && <p className="mt-2 text-xs text-status-red">{erro}</p>}

      <ConfirmDialog
        open={paraCancelar !== null}
        onClose={() => setParaCancelar(null)}
        onConfirm={() => {
          const id = paraCancelar?.id
          if (id) executar(() => cancelarAssinatura(id))
        }}
        title="Cancelar esta assinatura?"
        description={
          paraCancelar
            ? `Cancela o plano ${planos.find((p) => p.id === paraCancelar.planoId)?.nome} de ${nomeDe(paraCancelar)} no site e no Asaas, apagando as faturas em aberto.`
            : ''
        }
        confirmLabel="Sim, cancelar"
      />
    </Card>
  )
}
