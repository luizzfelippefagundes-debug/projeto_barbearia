import type { Agendamento, Assinatura, Barbeiro, Cliente, PlanoAssinatura, Produto, Servico, Venda } from '../../types'
import { Card } from '../../components/ui'
import {
  getAssinantesEmDia,
  getComissaoTotalBarbeiro,
  getFrequenciaRetornoDias,
  getMRR,
  getTicketMedio,
  getVendasComissionaveisDoBarbeiroNoMes,
} from '../../lib/derive'
import { formatBRL } from '../../lib/format'

interface FinanceiroKpiRowProps {
  agendamentos: Agendamento[]
  servicos: Servico[]
  vendas: Venda[]
  produtos: Produto[]
  barbeiros: Barbeiro[]
  assinaturas: Assinatura[]
  planos: PlanoAssinatura[]
  clientes: Cliente[]
  mesReferencia: string
}

export function FinanceiroKpiRow({
  agendamentos,
  servicos,
  vendas,
  produtos,
  barbeiros,
  assinaturas,
  planos,
  clientes,
  mesReferencia,
}: FinanceiroKpiRowProps) {
  const mrr = getMRR(assinaturas, planos)
  const assinantesEmDia = getAssinantesEmDia(assinaturas)

  // Dono não conta como custo de comissão — o que ele corta é receita da
  // própria barbearia, não um repasse pra terceiro.
  const totalComissoes = barbeiros
    .filter((b) => b.papel !== 'dono')
    .reduce((total, barbeiro) => {
      const totalVendas = getVendasComissionaveisDoBarbeiroNoMes(vendas, produtos, barbeiro.id, mesReferencia)
      return (
        total +
        getComissaoTotalBarbeiro(
          agendamentos,
          servicos,
          clientes,
          planos,
          assinaturas,
          barbeiros,
          barbeiro.id,
          mesReferencia,
          totalVendas,
        )
      )
    }, 0)

  const margemLiquidaPorAssinante = assinantesEmDia > 0 ? (mrr - totalComissoes) / assinantesEmDia : 0
  const ticketMedio = getTicketMedio(agendamentos, servicos, mesReferencia)

  const frequencias = clientes
    .map((c) => getFrequenciaRetornoDias(c))
    .filter((v): v is number => v !== null)
  const frequenciaMedia =
    frequencias.length > 0
      ? Math.round(frequencias.reduce((a, b) => a + b, 0) / frequencias.length)
      : null

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="p-4">
        <p className="text-xs text-text-secondary">Margem líquida por assinante</p>
        <p className="mono-value mt-1 text-2xl text-text-primary">{formatBRL(margemLiquidaPorAssinante)}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-text-secondary">Ticket médio</p>
        <p className="mono-value mt-1 text-2xl text-text-primary">{formatBRL(ticketMedio)}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-text-secondary">Frequência de retorno</p>
        <p className="mono-value mt-1 text-2xl text-text-primary">
          {frequenciaMedia !== null ? `${frequenciaMedia} dias` : '—'}
        </p>
      </Card>
    </div>
  )
}
