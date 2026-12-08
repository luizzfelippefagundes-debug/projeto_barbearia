import { SectionHeading, EmptyState } from '../../../../components/ui'
import { BarbeiroCard } from '../../../../components/barbeiros/BarbeiroCard'
import { NovoBarbeiroButton } from '../../../../components/barbeiros/NovoBarbeiroButton'
import { MesComissaoSeletor } from '../../../../components/barbeiros/MesComissaoSeletor'
import { assertAdmin } from '../../../../lib/adminAuth'
import { getBarbeiros } from '../../../../db/queries/barbeiros'
import { getAgendamentosDoMes } from '../../../../db/queries/agendamentos'
import { getServicosAtivos } from '../../../../db/queries/servicos'
import { getPayoutsDoMes } from '../../../../db/queries/payouts'
import { getVendas } from '../../../../db/queries/vendas'
import { getProdutosAtivos } from '../../../../db/queries/produtos'
import { getAssinaturas, getPlanosAssinatura } from '../../../../db/queries/assinaturas'
import { getClientesComHistorico } from '../../../../db/queries/clientes'
import {
  getComissaoTotalBarbeiro,
  getCortesNoMesPorBarbeiro,
  getVendasComissionaveisDoBarbeiroNoMes,
} from '../../../../lib/derive'
import { getHojeISO, mesReferenciaDeData } from '../../../../lib/dateUtils'

export default async function BarbeirosPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const dono = await assertAdmin()
  const { mes } = await searchParams
  const mesAtual = mesReferenciaDeData(getHojeISO())
  const mesReferencia = mes && /^\d{4}-\d{2}$/.test(mes) && mes <= mesAtual ? mes : mesAtual

  const [barbeiros, agendamentos, servicos, payouts, vendas, produtos, assinaturas, planos, clientes] = await Promise.all([
    getBarbeiros(dono.barbeariaId),
    getAgendamentosDoMes(mesReferencia, dono.barbeariaId),
    getServicosAtivos(dono.barbeariaId),
    getPayoutsDoMes(mesReferencia, dono.barbeariaId),
    getVendas(dono.barbeariaId),
    getProdutosAtivos(dono.barbeariaId),
    getAssinaturas(dono.barbeariaId),
    getPlanosAssinatura(dono.barbeariaId),
    getClientesComHistorico(dono.barbeariaId),
  ])

  return (
    <div>
      <SectionHeading action={<NovoBarbeiroButton />}>Barbeiros e comissão</SectionHeading>

      <div className="mb-4">
        <MesComissaoSeletor mesReferencia={mesReferencia} basePath="/admin/barbeiros" />
      </div>

      {barbeiros.length === 0 ? (
        <EmptyState
          title="Nenhum barbeiro cadastrado"
          description="Cadastre o primeiro barbeiro para começar a montar a agenda."
        />
      ) : (
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
        >
          {barbeiros.map((barbeiro) => {
            const cortes = getCortesNoMesPorBarbeiro(agendamentos, barbeiro.id, mesReferencia)
            const totalVendas = getVendasComissionaveisDoBarbeiroNoMes(vendas, produtos, barbeiro.id, mesReferencia)
            const valorAReceber = getComissaoTotalBarbeiro(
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
            return (
              <BarbeiroCard
                key={barbeiro.id}
                barbeiro={barbeiro}
                payout={payouts.find((p) => p.barbeiroId === barbeiro.id)}
                cortes={cortes}
                valorAReceber={valorAReceber}
                mesReferencia={mesReferencia}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
