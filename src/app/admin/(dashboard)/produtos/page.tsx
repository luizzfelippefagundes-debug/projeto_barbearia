import { ProdutosAdminClient } from '../../../../components/produtos/ProdutosAdminClient'
import { assertAdmin } from '../../../../lib/adminAuth'
import { getProdutosAtivos } from '../../../../db/queries/produtos'
import { getBarbeiros } from '../../../../db/queries/barbeiros'
import { getVendas } from '../../../../db/queries/vendas'
import { getClientesResumo } from '../../../../db/queries/clientes'

export default async function ProdutosPage() {
  const dono = await assertAdmin()
  const [produtos, barbeiros, vendas, clientes] = await Promise.all([
    getProdutosAtivos(dono.barbeariaId),
    getBarbeiros(dono.barbeariaId),
    getVendas(dono.barbeariaId),
    getClientesResumo(dono.barbeariaId),
  ])

  return <ProdutosAdminClient produtos={produtos} barbeiros={barbeiros} vendas={vendas} clientes={clientes} />
}
