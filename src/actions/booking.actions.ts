'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, gte, sql } from 'drizzle-orm'
import { getDb } from '../db'
import { agendamentos, assinaturas, haircutRecords, produtos, vendas } from '../db/schema'
import { getClienteAtualOuFalhar } from '../lib/clienteAuth'
import { cancelarAssinaturaComAsaas } from '../lib/asaasCancelamento'
import { criarAgendamentoComServicos } from '../lib/agendaBooking'
import { registrarAvisoCancelamento } from '../lib/avisoBarbeiro'
import { addDays, getHojeISO, getHoraAtualBrasil } from '../lib/dateUtils'

/** Todas as ações desse arquivo devolvem `{ error }` em vez de lançar
 * exceção — em produção, o Next.js esconde a mensagem de erros lançados
 * numa Server Action (vira "Minified React error #441"), então a única
 * forma confiável do cliente ver a mensagem certa é como dado de
 * retorno normal. */
type Resultado = { error?: string }

/** Cliente só pode agendar hoje + os próximos 6 dias — mesma janela
 * aplicada na tela de agendar (validado aqui de novo porque essa action
 * pode ser chamada direto, sem passar pela tela). */
const JANELA_DIAS_AGENDAMENTO = 6

export interface ItemProdutoPedido {
  produtoId: string
  quantidade: number
}

async function registrarPedidoProdutos(params: {
  barbeariaId: string
  clienteId: string
  barbeiroId?: string
  itens: ItemProdutoPedido[]
}): Promise<{ error?: string }> {
  const validos = params.itens.filter((i) => i.quantidade > 0)
  if (validos.length === 0) return { error: 'Escolha pelo menos um produto.' }

  const db = getDb()
  const hojeISO = getHojeISO()

  for (const item of validos) {
    const qtd = Math.round(item.quantidade)
    const [produto] = await db
      .select()
      .from(produtos)
      .where(
        and(
          eq(produtos.id, item.produtoId),
          eq(produtos.barbeariaId, params.barbeariaId),
          eq(produtos.ativo, true),
        ),
      )
      .limit(1)

    if (!produto) return { error: 'Um dos produtos escolhidos não está mais disponível.' }
    if (produto.precoVenda <= 0) return { error: `"${produto.nome}" ainda não está disponível para venda.` }
    if (produto.estoque < qtd) return { error: `Estoque insuficiente para "${produto.nome}".` }

    const atualizado = await db
      .update(produtos)
      .set({ estoque: sql`${produtos.estoque} - ${qtd}` })
      .where(and(eq(produtos.id, produto.id), gte(produtos.estoque, qtd)))
      .returning({ id: produtos.id })

    if (atualizado.length === 0) {
      return { error: `Estoque insuficiente para "${produto.nome}".` }
    }

    await db.insert(vendas).values({
      barbeariaId: params.barbeariaId,
      produtoId: produto.id,
      barbeiroId: params.barbeiroId ?? null,
      clienteId: params.clienteId,
      quantidade: qtd,
      data: hojeISO,
      valorTotal: produto.precoVenda * qtd,
      statusEntrega: 'pendente',
    })
  }

  return {}
}

export async function comprarProdutosComoCliente(
  itens: ItemProdutoPedido[],
  barbeiroId?: string,
): Promise<Resultado> {
  const cliente = await getClienteAtualOuFalhar()

  const res = await registrarPedidoProdutos({
    barbeariaId: cliente.barbeariaId,
    clienteId: cliente.id,
    barbeiroId,
    itens,
  })
  if (res.error) return res

  revalidatePath('/cliente/produtos')
  revalidatePath('/cliente/agendar')
  revalidatePath('/admin/produtos')
  revalidatePath('/admin/financeiro')
  revalidatePath('/admin/barbeiros')
  revalidatePath('/barbeiro/comissao')
  return {}
}

export async function agendarComoCliente(
  hora: string,
  barbeiroId: string,
  servicoIds: string[],
  data: string,
  produtosExtras?: ItemProdutoPedido[],
): Promise<Resultado> {
  const cliente = await getClienteAtualOuFalhar()

  const hojeISO = getHojeISO()
  const maxData = addDays(hojeISO, JANELA_DIAS_AGENDAMENTO)
  if (data < hojeISO || data > maxData) {
    return { error: 'Só dá pra agendar de hoje até 7 dias à frente.' }
  }
  if (data === hojeISO && hora <= getHoraAtualBrasil()) {
    return { error: 'Esse horário já passou — escolha outro.' }
  }

  try {
    await criarAgendamentoComServicos({
      data,
      hora,
      barbeiroId,
      clienteId: cliente.id,
      servicoIds,
      barbeariaId: cliente.barbeariaId,
    })
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Não foi possível agendar.' }
  }

  if (produtosExtras && produtosExtras.some((i) => i.quantidade > 0)) {
    const resProdutos = await registrarPedidoProdutos({
      barbeariaId: cliente.barbeariaId,
      clienteId: cliente.id,
      barbeiroId,
      itens: produtosExtras,
    })
    if (resProdutos.error) {
      revalidatePath('/cliente/agendar')
      revalidatePath('/cliente/perfil')
      revalidatePath('/admin/agenda')
      revalidatePath('/barbeiro/agenda')
      return { error: `Agendamento confirmado, mas houve um problema nos produtos: ${resProdutos.error}` }
    }
    revalidatePath('/cliente/produtos')
    revalidatePath('/admin/produtos')
    revalidatePath('/admin/financeiro')
    revalidatePath('/admin/barbeiros')
    revalidatePath('/barbeiro/comissao')
  }

  revalidatePath('/cliente/agendar')
  revalidatePath('/cliente/perfil')
  revalidatePath('/admin/agenda')
  revalidatePath('/barbeiro/agenda')
  return {}
}

/** Cliente cancela o próprio agendamento pelo site — mesmo efeito de
 * cancelar pelo bot do WhatsApp: apaga a linha (e continuações, em
 * cascata) e libera o horário pra qualquer um marcar. */
export async function cancelarMeuAgendamento(agendamentoId: string): Promise<Resultado> {
  const cliente = await getClienteAtualOuFalhar()

  const existente = await getDb().select().from(agendamentos).where(eq(agendamentos.id, agendamentoId)).limit(1)
  if (!existente[0] || existente[0].clienteId !== cliente.id) {
    return { error: 'Agendamento não encontrado.' }
  }

  await registrarAvisoCancelamento({
    agendamentoId,
    barbeiroId: existente[0].barbeiroId,
    clienteNome: cliente.nome,
    data: existente[0].data,
    hora: existente[0].hora,
  })

  await getDb().delete(agendamentos).where(eq(agendamentos.id, agendamentoId))

  revalidatePath('/cliente/perfil')
  revalidatePath('/admin/agenda')
  revalidatePath('/barbeiro/agenda')
  return {}
}

export async function avaliarVisita(historicoId: string, rating: 'up' | 'down'): Promise<Resultado> {
  await getClienteAtualOuFalhar()

  await getDb().update(haircutRecords).set({ avaliacao: rating }).where(eq(haircutRecords.id, historicoId))

  revalidatePath('/cliente/perfil')
  return {}
}

export async function cancelarMinhaAssinatura(assinaturaId: string): Promise<Resultado> {
  const cliente = await getClienteAtualOuFalhar()

  const rows = await getDb().select().from(assinaturas).where(eq(assinaturas.id, assinaturaId)).limit(1)
  const assinatura = rows[0]
  if (!assinatura || assinatura.clienteId !== cliente.id) {
    return { error: 'Assinatura não encontrada' }
  }

  try {
    await cancelarAssinaturaComAsaas(assinaturaId)
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Não foi possível cancelar a assinatura.' }
  }

  revalidatePath('/cliente/perfil')
  revalidatePath('/admin/assinaturas')
  return {}
}
