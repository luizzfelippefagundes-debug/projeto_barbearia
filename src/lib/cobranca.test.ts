import { describe, expect, it } from 'vitest'
import {
  avisoRecente,
  bloqueiaAtraso,
  foiPago,
  mensagemEmAberto,
  mensagemLembrete,
  normalizarTelefone,
  tentativaExpirou,
} from './cobranca'

describe('normalizarTelefone', () => {
  it('põe o 55 em número com DDD', () => {
    expect(normalizarTelefone('(27) 99638-7654')).toBe('5527996387654')
    expect(normalizarTelefone('2733334444')).toBe('552733334444')
  })

  it('mantém número que já tem o 55', () => {
    expect(normalizarTelefone('+55 27 99638-7654')).toBe('5527996387654')
  })

  it('devolve null pra número vazio ou incompleto', () => {
    expect(normalizarTelefone('')).toBeNull()
    expect(normalizarTelefone('99638-7654')).toBeNull()
  })
})

describe('bloqueiaAtraso', () => {
  it('quem nunca pagou ou já cancelou não vira atrasado', () => {
    expect(bloqueiaAtraso('aguardando')).toBe(true)
    expect(bloqueiaAtraso('cancelado')).toBe(true)
  })

  it('quem já era assinante pode atrasar', () => {
    expect(bloqueiaAtraso('em_dia')).toBe(false)
    expect(bloqueiaAtraso('atrasado')).toBe(false)
  })
})

describe('tentativaExpirou', () => {
  const agora = new Date('2026-12-10T12:00:00Z')

  it('expira ao completar 7 dias', () => {
    expect(tentativaExpirou(new Date('2026-12-03T12:00:00Z'), agora)).toBe(true)
    expect(tentativaExpirou(new Date('2026-12-03T12:00:01Z'), agora)).toBe(false)
  })
})

describe('foiPago', () => {
  it('conta pagamento recebido, confirmado ou em dinheiro', () => {
    for (const status of ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH']) {
      expect(foiPago([{ status: 'PENDING' }, { status }])).toBe(true)
    }
  })

  it('não conta fatura em aberto', () => {
    expect(foiPago([{ status: 'PENDING' }, { status: 'OVERDUE' }])).toBe(false)
    expect(foiPago([])).toBe(false)
  })
})

describe('avisoRecente', () => {
  const agora = new Date('2026-12-10T12:00:00Z')

  it('vale por 24 horas', () => {
    expect(avisoRecente(new Date('2026-12-09T12:00:01Z'), agora)).toBe(true)
    expect(avisoRecente(new Date('2026-12-09T12:00:00Z'), agora)).toBe(false)
    expect(avisoRecente(null, agora)).toBe(false)
  })
})

describe('mensagens', () => {
  const dados = {
    nome: 'Carlos Souza',
    plano: 'Cabelo',
    valor: 79.9,
    link: 'https://exemplo.com/cliente/assinar/1/pagar',
  }

  it('lembrete traz primeiro nome, plano, valor, data e link', () => {
    const texto = mensagemLembrete({ ...dados, vencimento: '2026-12-12' })
    expect(texto).toContain('Oi, Carlos!')
    expect(texto).toContain('Cabelo')
    expect(texto).toContain('79,90')
    expect(texto).toContain('12/12')
    expect(texto).toContain(dados.link)
  })

  it('em aberto traz o link e fala da cobrança automática', () => {
    const texto = mensagemEmAberto(dados)
    expect(texto).toContain('está em aberto')
    expect(texto).toContain(dados.link)
    expect(texto).toContain('cobrados automaticamente')
  })

  it('e-mail no lugar do nome não vai pra saudação', () => {
    expect(mensagemEmAberto({ ...dados, nome: 'fulano@gmail.com' })).toMatch(/^Oi! /)
  })
})
