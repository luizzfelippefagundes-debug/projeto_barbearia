import { desc, eq } from 'drizzle-orm'
import { getDb } from '../index'
import { vendas } from '../schema'
import { nullToUndefined } from '../../lib/db-map'
import type { Venda } from '../../types'

function toAppVenda(row: typeof vendas.$inferSelect): Venda {
  return {
    id: row.id,
    produtoId: row.produtoId,
    barbeiroId: nullToUndefined(row.barbeiroId),
    clienteId: nullToUndefined(row.clienteId),
    quantidade: row.quantidade,
    data: row.data,
    valorTotal: row.valorTotal,
    statusEntrega: row.statusEntrega,
    criadoEm: row.criadoEm.toISOString(),
  }
}

export async function getVendas(barbeariaId: string): Promise<Venda[]> {
  const rows = await getDb()
    .select()
    .from(vendas)
    .where(eq(vendas.barbeariaId, barbeariaId))
    .orderBy(desc(vendas.criadoEm))
  return rows.map(toAppVenda)
}
