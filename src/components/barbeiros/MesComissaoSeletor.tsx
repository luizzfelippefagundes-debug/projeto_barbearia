'use client'

import { useRouter } from 'next/navigation'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMesesReferencia, formatMesReferencia, mesReferenciaDeData, getHojeISO } from '../../lib/dateUtils'

export function MesComissaoSeletor({
  mesReferencia,
  basePath,
}: {
  mesReferencia: string
  basePath: string
}) {
  const router = useRouter()
  const mesAtual = mesReferenciaDeData(getHojeISO())

  function irPara(mes: string) {
    router.push(`${basePath}?mes=${mes}`)
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => irPara(addMesesReferencia(mesReferencia, -1))}
        aria-label="Mês anterior"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary hover:border-accent hover:text-accent"
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>

      <div className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-accent bg-accent-muted px-3 py-1.5 text-accent sm:flex-none">
        <CalendarDays size={16} className="shrink-0" aria-hidden="true" />
        <span className="truncate font-heading text-sm font-bold capitalize">
          {formatMesReferencia(mesReferencia)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => irPara(addMesesReferencia(mesReferencia, 1))}
        disabled={mesReferencia >= mesAtual}
        aria-label="Próximo mês"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight size={16} aria-hidden="true" />
      </button>

      {mesReferencia !== mesAtual && (
        <button
          type="button"
          onClick={() => irPara(mesAtual)}
          className="shrink-0 rounded-full border border-transparent px-2 py-1.5 text-xs text-text-secondary hover:text-text-primary"
        >
          Mês atual
        </button>
      )}
    </div>
  )
}
