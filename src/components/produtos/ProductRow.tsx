import type { Barbeiro, Produto } from '../../types'
import { formatBRL } from '../../lib/format'
import { LowStockBadge } from './LowStockBadge'
import { EditarProdutoButton } from './EditarProdutoButton'
import { RegistrarVendaButton } from './RegistrarVendaButton'

export function ProductRow({ produto, barbeiros }: { produto: Produto; barbeiros: Barbeiro[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <div className="min-w-[10rem]">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-text-primary">{produto.nome}</p>
          {!produto.geraComissao && (
            <span className="rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[11px] text-text-secondary">
              Sem comissão
            </span>
          )}
        </div>
        <p className="text-xs text-text-secondary">{produto.categoria}</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="text-right">
          <p className="mono-value text-sm text-text-primary">{formatBRL(produto.precoVenda)}</p>
        </div>
        <div className="text-right">
          <p className="mono-value text-sm text-text-primary">{produto.estoque} un.</p>
          <LowStockBadge estoque={produto.estoque} estoqueMinimo={produto.estoqueMinimo} />
        </div>
        <div className="flex items-center gap-2">
          <EditarProdutoButton produto={produto} />
          <RegistrarVendaButton produto={produto} barbeiros={barbeiros} />
        </div>
      </div>
    </div>
  )
}
