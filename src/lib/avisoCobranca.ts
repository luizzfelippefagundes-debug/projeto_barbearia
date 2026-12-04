import { eq } from 'drizzle-orm'
import { getDb } from '../db'
import { assinaturas, avisosBarbeiro, clientes, planosAssinatura } from '../db/schema'
import { avisoRecente, mensagemEmAberto, mensagemLembrete, normalizarTelefone } from './cobranca'
import { getBaseUrl } from './baseUrl'

/** O envio só liga quando essa variável tem o id da barbearia atendida pelo
 * bot. Vazia = desligado: com o WhatsApp desconectado o bot apaga o aviso
 * mesmo sem conseguir enviar, e a mensagem se perderia. */
export function avisosLigadosPara(barbeariaId: string): boolean {
  return process.env.AVISOS_COBRANCA_BARBEARIA_ID === barbeariaId
}

export type ResultadoAviso = 'enfileirado' | 'desligado' | 'sem_telefone' | 'recente' | 'nao_encontrada'

/** Coloca a mensagem de cobrança na fila que o bot do WhatsApp já consome
 * (a tabela se chama `avisos_barbeiro`, mas o bot envia pra qualquer
 * número). `vencimento` preenchido = lembrete antes de vencer; sem ele =
 * fatura em aberto. */
export async function enfileirarAvisoCobranca(assinaturaId: string, vencimento?: string): Promise<ResultadoAviso> {
  const db = getDb()
  const [dados] = await db
    .select({
      barbeariaId: assinaturas.barbeariaId,
      ultimoReenvioEm: assinaturas.ultimoReenvioEm,
      nome: clientes.nome,
      telefone: clientes.telefone,
      plano: planosAssinatura.nome,
      valor: planosAssinatura.valorMensal,
    })
    .from(assinaturas)
    .innerJoin(clientes, eq(clientes.id, assinaturas.clienteId))
    .innerJoin(planosAssinatura, eq(planosAssinatura.id, assinaturas.planoId))
    .where(eq(assinaturas.id, assinaturaId))
    .limit(1)
  if (!dados) return 'nao_encontrada'
  if (!avisosLigadosPara(dados.barbeariaId)) return 'desligado'

  const agora = new Date()
  if (avisoRecente(dados.ultimoReenvioEm, agora)) return 'recente'

  const telefone = normalizarTelefone(dados.telefone)
  if (!telefone) return 'sem_telefone'

  // Na Vercel o cron chega por um endereço interno do deploy — o link do
  // cliente precisa ser o domínio de produção.
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const base = dominio ? `https://${dominio}` : await getBaseUrl()
  const texto = {
    nome: dados.nome,
    plano: dados.plano,
    valor: Number(dados.valor),
    link: `${base}/cliente/assinar/${assinaturaId}/pagar`,
  }

  await db.insert(avisosBarbeiro).values({
    barbeiroTelefone: telefone,
    mensagem: vencimento ? mensagemLembrete({ ...texto, vencimento }) : mensagemEmAberto(texto),
  })
  await db.update(assinaturas).set({ ultimoReenvioEm: agora }).where(eq(assinaturas.id, assinaturaId))
  return 'enfileirado'
}
