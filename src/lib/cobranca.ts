import { formatBRL } from './format'
import type { StatusPagamento } from '../types/common'

/** Regras de cobrança sem banco nem rede — ficam aqui pra dar pra testar. */

export const DIAS_LEMBRETE_ANTES = 2
export const DIAS_PRA_EXPIRAR_TENTATIVA = 7

const DIA_MS = 24 * 60 * 60 * 1000
const STATUS_ASAAS_PAGO = new Set(['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'])

/** O WhatsApp só acha o número com o 55 na frente. */
export function normalizarTelefone(telefone: string): string | null {
  const digitos = telefone.replace(/\D/g, '')
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) return digitos
  return null
}

/** Fatura vencida não transforma em "atrasado" quem nunca pagou
 * ("aguardando") nem ressuscita assinatura cancelada. */
export function bloqueiaAtraso(statusAtual: StatusPagamento): boolean {
  return statusAtual === 'aguardando' || statusAtual === 'cancelado'
}

export function tentativaExpirou(criadoEm: Date, agora: Date): boolean {
  return agora.getTime() - criadoEm.getTime() >= DIAS_PRA_EXPIRAR_TENTATIVA * DIA_MS
}

export function foiPago(pagamentos: Array<{ status: string }>): boolean {
  return pagamentos.some((p) => STATUS_ASAAS_PAGO.has(p.status))
}

/** Evita mandar duas mensagens de cobrança pra mesma pessoa no mesmo dia. */
export function avisoRecente(ultimoEnvio: Date | null, agora: Date): boolean {
  return ultimoEnvio !== null && agora.getTime() - ultimoEnvio.getTime() < DIA_MS
}

interface DadosMensagem {
  nome: string
  plano: string
  valor: number
  link: string
}

function saudacao(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0]
  // Alguns cadastros têm o e-mail no lugar do nome.
  return primeiro && !primeiro.includes('@') ? `Oi, ${primeiro}!` : 'Oi!'
}

export function mensagemLembrete({ nome, plano, valor, link, vencimento }: DadosMensagem & { vencimento: string }): string {
  const [, mes, dia] = vencimento.split('-')
  return (
    `${saudacao(nome)} Passando para lembrar que seu plano ${plano} (${formatBRL(valor)}) vence em ${dia}/${mes}. ` +
    `Para pagar, é só acessar: ${link}`
  )
}

export function mensagemEmAberto({ nome, plano, valor, link }: DadosMensagem): string {
  return (
    `${saudacao(nome)} O pagamento do seu plano ${plano} (${formatBRL(valor)}) está em aberto. ` +
    `Para continuar usando o plano, pague por aqui: ${link}\n\n` +
    `Pagando com cartão, os próximos meses são cobrados automaticamente.`
  )
}
