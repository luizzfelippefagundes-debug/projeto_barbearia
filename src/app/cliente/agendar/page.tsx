import { BookingFlowClient } from '../../../components/booking/BookingFlowClient'
import { ClienteDatePicker } from '../../../components/booking/ClienteDatePicker'
import { CadastrarWhatsappCard } from '../../../components/perfil/CadastrarWhatsappCard'
import { AvisoReajusteBanner } from '../../../components/ui/AvisoReajusteBanner'
import { requireClienteAtual } from '../../../lib/clienteAuth'
import { getBarbeiros } from '../../../db/queries/barbeiros'
import { getServicosAtivos } from '../../../db/queries/servicos'
import { getProdutosAtivos } from '../../../db/queries/produtos'
import { getGradeAgendaDoDia } from '../../../db/queries/agendamentos'
import { escolherAssinaturaPrincipal, getAssinaturas, getPlanosAssinatura } from '../../../db/queries/assinaturas'
import { addDays, getHojeISO, TIME_SLOTS } from '../../../lib/dateUtils'

/** Cliente só pode agendar hoje + os próximos 6 dias (7 dias no total). */
const JANELA_DIAS_AGENDAMENTO = 6

export default async function AgendarPage({
  searchParams,
}: {
  searchParams: Promise<{ data?: string }>
}) {
  const cliente = await requireClienteAtual()

  if (!cliente.telefone) {
    return (
      <div className="lg:mx-auto lg:max-w-3xl">
        <CadastrarWhatsappCard titulo="Antes de agendar, cadastre seu WhatsApp" />
      </div>
    )
  }

  const hojeISO = getHojeISO()
  const maxData = addDays(hojeISO, JANELA_DIAS_AGENDAMENTO)

  const { data } = await searchParams
  const dataSolicitada = data || hojeISO
  const dataISO = dataSolicitada < hojeISO || dataSolicitada > maxData ? hojeISO : dataSolicitada

  const [barbeiros, servicos, produtos, assinaturas, planos] = await Promise.all([
    getBarbeiros(cliente.barbeariaId),
    getServicosAtivos(cliente.barbeariaId),
    getProdutosAtivos(cliente.barbeariaId),
    getAssinaturas(cliente.barbeariaId),
    getPlanosAssinatura(cliente.barbeariaId),
  ])

  const produtosDisponiveis = produtos.filter((p) => p.estoque > 0 && p.precoVenda > 0)

  const barbeirosAtivos = barbeiros.filter((b) => b.ativo)
  const grade = await getGradeAgendaDoDia(dataISO, barbeirosAtivos.map((b) => b.id), TIME_SLOTS, cliente.barbeariaId)

  const assinatura = escolherAssinaturaPrincipal(assinaturas.filter((a) => a.clienteId === cliente.id))
  const plano = assinatura ? planos.find((p) => p.id === assinatura.planoId) : undefined

  return (
    <div className="lg:mx-auto lg:max-w-3xl">
      <AvisoReajusteBanner />
      <ClienteDatePicker dataISO={dataISO} maxData={maxData} />
      <BookingFlowClient
        servicos={servicos}
        barbeiros={barbeirosAtivos}
        grade={grade}
        dataISO={dataISO}
        cliente={cliente}
        assinatura={assinatura}
        plano={plano}
        produtosDisponiveis={produtosDisponiveis}
      />
    </div>
  )
}
