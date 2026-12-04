import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '../../../../db'
import { assinaturas } from '../../../../db/schema'
import { buscarAssinatura, buscarTodosPagamentosDaAssinatura, confirmarStatusEmDia } from '../../../../lib/asaas'
import { cancelarAssinaturaComAsaas } from '../../../../lib/asaasCancelamento'
import { enfileirarAvisoCobranca } from '../../../../lib/avisoCobranca'
import { DIAS_LEMBRETE_ANTES, foiPago, tentativaExpirou } from '../../../../lib/cobranca'
import { addDays, getHojeISO } from '../../../../lib/dateUtils'

export const maxDuration = 60

/** Tarefa diária (agendada no vercel.json): cancela tentativas de assinatura
 * abandonadas e lembra quem não tem cobrança automática antes de vencer. */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  }

  const tentativas = await expirarTentativasAbandonadas()
  const lembretes = await enviarLembretes()
  return NextResponse.json({ ok: true, tentativas, lembretes })
}

async function expirarTentativasAbandonadas() {
  const db = getDb()
  const aguardando = await db.select().from(assinaturas).where(eq(assinaturas.status, 'aguardando'))
  const agora = new Date()
  let canceladas = 0
  let ativadas = 0
  let erros = 0

  for (const a of aguardando) {
    if (!tentativaExpirou(a.criadoEm, agora)) continue
    try {
      if (a.asaasSubscriptionId) {
        // Confere no Asaas antes: o aviso de pagamento pode ter se perdido,
        // e cancelar quem pagou seria muito pior que deixar pendurado.
        const pagamentos = await buscarTodosPagamentosDaAssinatura(a.asaasSubscriptionId)
        if (foiPago(pagamentos)) {
          const status = await confirmarStatusEmDia(a.asaasSubscriptionId, 'em_dia')
          await db.update(assinaturas).set({ status }).where(eq(assinaturas.id, a.id))
          ativadas++
          continue
        }
      }
      await cancelarAssinaturaComAsaas(a.id)
      canceladas++
    } catch (err) {
      console.error('[cron] erro ao expirar tentativa', a.id, err)
      erros++
    }
  }

  return { canceladas, ativadas, erros }
}

async function enviarLembretes() {
  const barbeariaId = process.env.AVISOS_COBRANCA_BARBEARIA_ID
  if (!barbeariaId) return { desligado: true }

  const emDia = await getDb()
    .select({ id: assinaturas.id, asaasSubscriptionId: assinaturas.asaasSubscriptionId })
    .from(assinaturas)
    .where(and(eq(assinaturas.barbeariaId, barbeariaId), eq(assinaturas.status, 'em_dia')))
  const vencimento = addDays(getHojeISO(), DIAS_LEMBRETE_ANTES)
  let enfileirados = 0
  let erros = 0

  for (const a of emDia) {
    if (!a.asaasSubscriptionId) continue
    try {
      const pagamentos = await buscarTodosPagamentosDaAssinatura(a.asaasSubscriptionId)
      if (!pagamentos.some((p) => p.status === 'PENDING' && p.dueDate === vencimento)) continue
      // No cartão o Asaas cobra sozinho — não precisa lembrar.
      const sub = await buscarAssinatura(a.asaasSubscriptionId)
      if (sub.billingType === 'CREDIT_CARD') continue
      if ((await enfileirarAvisoCobranca(a.id, vencimento)) === 'enfileirado') enfileirados++
    } catch (err) {
      console.error('[cron] erro no lembrete', a.id, err)
      erros++
    }
  }

  return { enfileirados, erros }
}
