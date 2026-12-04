import { Card, EmptyState, SectionHeading } from '../../../../components/ui'
import { MetricCardsRow } from '../../../../components/assinaturas/MetricCardsRow'
import { CobrancasEmAberto } from '../../../../components/assinaturas/CobrancasEmAberto'
import { RecorrenciaCartaoSection } from '../../../../components/assinaturas/RecorrenciaCartaoSection'
import { SubscriberList } from '../../../../components/assinaturas/SubscriberList'
import { PlanoFormModal } from '../../../../components/assinaturas/PlanoFormModal'
import { PlanoRowActions } from '../../../../components/assinaturas/PlanoRowActions'
import { PlanoResumoRow } from '../../../../components/servicos/PlanoResumoRow'
import { assertAdmin } from '../../../../lib/adminAuth'
import { avisosLigadosPara } from '../../../../lib/avisoCobranca'
import { getAssinaturas, getPlanosAssinatura } from '../../../../db/queries/assinaturas'
import { getClientesResumo } from '../../../../db/queries/clientes'
import { getServicos } from '../../../../db/queries/servicos'

export default async function AssinaturasPage() {
  const dono = await assertAdmin()
  const [assinaturas, planos, clientes, servicos] = await Promise.all([
    getAssinaturas(dono.barbeariaId),
    getPlanosAssinatura(dono.barbeariaId),
    getClientesResumo(dono.barbeariaId),
    getServicos(dono.barbeariaId),
  ])

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SectionHeading>Assinaturas</SectionHeading>
        <MetricCardsRow assinaturas={assinaturas} planos={planos} />
      </div>

      <div>
        <SectionHeading action={<PlanoFormModal servicos={servicos} />}>Planos</SectionHeading>
        {planos.length === 0 ? (
          <EmptyState title="Nenhum plano cadastrado" description="Crie o primeiro plano acima." />
        ) : (
          <Card>
            {planos.map((plano) => (
              <PlanoResumoRow
                key={plano.id}
                plano={plano}
                actions={<PlanoRowActions plano={plano} servicos={servicos} />}
              />
            ))}
          </Card>
        )}
      </div>

      <div>
        <SectionHeading>Clientes</SectionHeading>
        <CobrancasEmAberto
          assinaturas={assinaturas}
          clientes={clientes}
          planos={planos}
          avisosLigados={avisosLigadosPara(dono.barbeariaId)}
        />
        <div className="mt-3">
          <RecorrenciaCartaoSection clientes={clientes} />
        </div>
        {/* "Aguardando" = cadastro feito mas pagamento nunca confirmado —
         * misturado com assinantes de verdade só confundia quem tá vendo. */}
        <SubscriberList
          assinaturas={assinaturas.filter((a) => a.status !== 'aguardando')}
          clientes={clientes}
          planos={planos}
        />
      </div>
    </div>
  )
}
