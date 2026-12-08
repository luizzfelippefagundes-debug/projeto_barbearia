import { describe, expect, it } from 'vitest'
import type { Agendamento, Assinatura, Barbeiro, Cliente, PlanoAssinatura, Produto, Servico, Venda } from '../types'
import {
  COMISSAO_AVULSO_PERCENT,
  COMISSAO_PLANO_PERCENT,
  getClientesPlanoSemVisitaNoMes,
  getComissaoServicosBarbeiroNoMes,
  getComissaoTotalBarbeiro,
  getComissaoVendasProdutos,
  getCortesNoMesPorBarbeiro,
  getFechamentoCaixa,
  getMRR,
  getNovosAssinantesPorMes,
  getProgressoClientesPlano,
  getVendasComissionaveisDoBarbeiroNoMes,
} from './derive'

const MES = '2026-09'

const servicos: Servico[] = [
  { id: 'cabelo', nome: 'Cabelo', duracaoMin: 30, precoAvulso: 40, barbeiroId: null, ativo: true },
  { id: 'barba', nome: 'Barba', duracaoMin: 20, precoAvulso: 30, barbeiroId: null, ativo: true },
  { id: 'pezinho', nome: 'Pezinho', duracaoMin: 10, precoAvulso: 15, barbeiroId: null, ativo: true },
  { id: 'sobrancelha', nome: 'Sobrancelha', duracaoMin: 10, precoAvulso: 10, barbeiroId: null, ativo: true },
]

const planoCompleto: PlanoAssinatura = {
  id: 'plano129',
  nome: 'Cabelo, Barba e Pezinho',
  valorMensal: 129.9,
  ativo: true,
  servicosInclusos: [
    { servicoId: 'cabelo', nome: 'Cabelo', limiteMensal: null },
    { servicoId: 'barba', nome: 'Barba', limiteMensal: null },
    { servicoId: 'pezinho', nome: 'Pezinho', limiteMensal: null },
  ],
}

const planoComLimite: PlanoAssinatura = {
  id: 'planoVIP',
  nome: 'VIP',
  valorMensal: 229.9,
  ativo: true,
  servicosInclusos: [{ servicoId: 'sobrancelha', nome: 'Sobrancelha', limiteMensal: 1 }],
}

const barbeiroDono: Barbeiro = {
  id: 'dono1',
  nome: 'Dono',
  papel: 'dono',
  ativo: true,
  convitePendente: false,
  diasTrabalho: [1, 2, 3, 4, 5, 6],
  horaInicio: '09:00',
  horaFim: '18:45',
}

const barbeiroA: Barbeiro = {
  id: 'barbeiroA',
  nome: 'Barbeiro A',
  papel: 'barbeiro',
  ativo: true,
  convitePendente: false,
  diasTrabalho: [1, 2, 3, 4, 5, 6],
  horaInicio: '09:00',
  horaFim: '18:45',
}

const barbeiroB: Barbeiro = {
  id: 'barbeiroB',
  nome: 'Barbeiro B',
  papel: 'barbeiro',
  ativo: true,
  convitePendente: false,
  diasTrabalho: [1, 2, 3, 4, 5, 6],
  horaInicio: '09:00',
  horaFim: '18:45',
}

function cliente(id: string, historico: Cliente['historico'] = []): Cliente {
  return {
    id,
    barbeariaId: 'barbearia-teste',
    nome: `Cliente ${id}`,
    telefone: '27999999999',
    tags: [],
    historico,
    loyaltyCortesAtual: 0,
    loyaltyCortesMeta: 10,
    canalIndicacao: 'outro',
    criadoEm: '2026-01-01',
  }
}

function agendamento(overrides: Partial<Agendamento> & Pick<Agendamento, 'id' | 'data' | 'hora' | 'barbeiroId' | 'servicoIds'>): Agendamento {
  return {
    clienteId: 'cliente1',
    status: 'atendido',
    ...overrides,
  }
}

function assinatura(overrides: Partial<Assinatura> & Pick<Assinatura, 'id' | 'clienteId' | 'planoId'>): Assinatura {
  return {
    status: 'em_dia',
    proximaCobranca: '2026-10-01',
    criadoEm: '2026-01-01',
    ...overrides,
  }
}

describe('contaComoAtendimento (via getCortesNoMesPorBarbeiro)', () => {
  it('conta "atendido" sempre', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-10', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], status: 'atendido' })]
    expect(getCortesNoMesPorBarbeiro(ags, 'barbeiroA', MES)).toBe(1)
  })

  it('não conta "confirmado" cujo horário ainda não chegou (data futura)', () => {
    const ags = [agendamento({ id: 'a1', data: '2099-09-10', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], status: 'confirmado' })]
    expect(getCortesNoMesPorBarbeiro(ags, 'barbeiroA', '2099-09')).toBe(0)
  })

  it('conta "confirmado" cuja data já passou', () => {
    const ags = [agendamento({ id: 'a1', data: '2020-01-10', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], status: 'confirmado' })]
    expect(getCortesNoMesPorBarbeiro(ags, 'barbeiroA', '2020-01')).toBe(1)
  })

  it('nunca conta linha de continuação (mesmo visita, não visita nova)', () => {
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-10', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo', 'barba'], status: 'atendido' }),
      agendamento({ id: 'a2', data: '2026-09-10', hora: '10:45', barbeiroId: 'barbeiroA', servicoIds: [], status: 'atendido', continuacaoDeId: 'a1' }),
    ]
    expect(getCortesNoMesPorBarbeiro(ags, 'barbeiroA', MES)).toBe(1)
  })
})

describe('comissão avulso — 50% por serviço, toda visita, sem teto', () => {
  it('rende 50% do preço cheio pra cliente sem plano', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-10', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const comissao = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [], [], [barbeiroA], 'barbeiroA', MES)
    expect(comissao).toBeCloseTo(40 * (COMISSAO_AVULSO_PERCENT / 100))
  })

  it('rende comissão de novo a cada visita avulsa (não é fixo por cliente)', () => {
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-03', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' }),
      agendamento({ id: 'a2', data: '2026-09-20', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' }),
    ]
    const comissao = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [], [], [barbeiroA], 'barbeiroA', MES)
    expect(comissao).toBeCloseTo(2 * 40 * (COMISSAO_AVULSO_PERCENT / 100))
  })
})

describe('comissão de plano — valor fixo por cliente/mês, dono nunca disputa', () => {
  it('rende 45% da mensalidade uma única vez, pro barbeiro que atendeu', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo', 'barba'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const comissao = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], 'barbeiroA', MES)
    expect(comissao).toBeCloseTo(129.9 * (COMISSAO_PLANO_PERCENT / 100))
  })

  it('não rende de novo se o mesmo cliente voltar no mesmo mês (com o mesmo ou outro barbeiro)', () => {
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' }),
      agendamento({ id: 'a2', data: '2026-09-20', hora: '10:00', barbeiroId: 'barbeiroB', servicoIds: ['barba'], clienteId: 'c1' }),
    ]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const barbeiros = [barbeiroA, barbeiroB]
    const comissaoA = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, barbeiros, 'barbeiroA', MES)
    const comissaoB = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, barbeiros, 'barbeiroB', MES)
    expect(comissaoA).toBeCloseTo(129.9 * (COMISSAO_PLANO_PERCENT / 100))
    expect(comissaoB).toBe(0)
  })

  it('atendimento do dono não conta como ativador — o próximo barbeiro de verdade leva a comissão inteira', () => {
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-03', hora: '10:00', barbeiroId: 'dono1', servicoIds: ['cabelo', 'barba'], clienteId: 'c1' }),
      agendamento({ id: 'a2', data: '2026-09-20', hora: '11:00', barbeiroId: 'barbeiroA', servicoIds: ['pezinho'], clienteId: 'c1' }),
    ]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const barbeiros = [barbeiroDono, barbeiroA]
    const comissaoDono = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, barbeiros, 'dono1', MES)
    const comissaoA = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, barbeiros, 'barbeiroA', MES)
    expect(comissaoDono).toBe(0)
    expect(comissaoA).toBeCloseTo(129.9 * (COMISSAO_PLANO_PERCENT / 100))
  })

  it('se só o dono atender o cliente de plano no mês, ninguém recebe comissão de plano', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-03', hora: '10:00', barbeiroId: 'dono1', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const comissaoDono = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroDono], 'dono1', MES)
    expect(comissaoDono).toBe(0)
  })

  it('serviço fora do plano, na mesma visita que ativa o plano, ainda rende 50% avulso', () => {
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo', 'sobrancelha'], clienteId: 'c1' }),
    ]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const comissao = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], 'barbeiroA', MES)
    const esperado = 129.9 * (COMISSAO_PLANO_PERCENT / 100) + 10 * (COMISSAO_AVULSO_PERCENT / 100)
    expect(comissao).toBeCloseTo(esperado)
  })

  it('serviço do plano com limite mensal esgotado vira avulso (50%, não 45%)', () => {
    const historico = [{ id: 'h1', data: '2026-09-01', barbeiroId: 'barbeiroA', servicoId: 'sobrancelha' }]
    const ags = [
      agendamento({ id: 'a1', data: '2026-09-15', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['sobrancelha'], clienteId: 'c1' }),
    ]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'planoVIP' })]
    const comissao = getComissaoServicosBarbeiroNoMes(ags, servicos, [cliente('c1', historico)], [planoComLimite], assinaturas, [barbeiroA], 'barbeiroA', MES)
    // sobrancelha já foi usada 1x (limite é 1x/mês) -> essa 2ª vez conta como avulso
    expect(comissao).toBeCloseTo(10 * (COMISSAO_AVULSO_PERCENT / 100))
  })
})

describe('getProgressoClientesPlano', () => {
  it('mostra a comissão ganha por cada cliente de plano atendido pelo barbeiro', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const progresso = getProgressoClientesPlano(ags, servicos, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], 'barbeiroA', MES)
    expect(progresso).toHaveLength(1)
    expect(progresso[0].comissaoGanha).toBeCloseTo(129.9 * (COMISSAO_PLANO_PERCENT / 100))
  })
})

describe('getComissaoTotalBarbeiro', () => {
  it('soma comissão de serviços + comissão de vendas de produto', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const total = getComissaoTotalBarbeiro(ags, servicos, [cliente('c1')], [], [], [barbeiroA], 'barbeiroA', MES, 100)
    const esperado = 40 * (COMISSAO_AVULSO_PERCENT / 100) + 100 * 0.1
    expect(total).toBeCloseTo(esperado)
  })
})

describe('getMRR — só conta assinatura realmente paga', () => {
  it('conta em_dia e atrasado', () => {
    const assinaturas = [
      assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129', status: 'em_dia' }),
      assinatura({ id: 's2', clienteId: 'c2', planoId: 'plano129', status: 'atrasado' }),
    ]
    expect(getMRR(assinaturas, [planoCompleto])).toBeCloseTo(2 * 129.9)
  })

  it('ignora "aguardando" (nunca confirmou pagamento) e "cancelado"', () => {
    const assinaturas = [
      assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129', status: 'aguardando' }),
      assinatura({ id: 's2', clienteId: 'c2', planoId: 'plano129', status: 'cancelado' }),
    ]
    expect(getMRR(assinaturas, [planoCompleto])).toBe(0)
  })
})

describe('getFechamentoCaixa — avulso não conta serviço já coberto por plano', () => {
  it('serviço coberto pelo plano entra como R$0 no avulso (já foi pago na mensalidade)', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const fechamento = getFechamentoCaixa(ags, servicos, [], assinaturas, [planoCompleto], [cliente('c1')], MES)
    expect(fechamento.avulso).toBe(0)
  })

  it('serviço fora do plano entra com preço cheio no avulso', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const fechamento = getFechamentoCaixa(ags, servicos, [], [], [], [cliente('c1')], MES)
    expect(fechamento.avulso).toBe(40)
  })
})

describe('getClientesPlanoSemVisitaNoMes', () => {
  it('lista cliente de plano que ainda não foi atendido por ninguém no mês', () => {
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const lista = getClientesPlanoSemVisitaNoMes([], [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], MES)
    expect(lista).toHaveLength(1)
    expect(lista[0].clienteId).toBe('c1')
  })

  it('some da lista assim que um barbeiro de verdade atende (ativa o plano)', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'barbeiroA', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const lista = getClientesPlanoSemVisitaNoMes(ags, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], MES)
    expect(lista).toHaveLength(0)
  })

  it('continua na lista se só o dono atendeu (dono não ativa o plano)', () => {
    const ags = [agendamento({ id: 'a1', data: '2026-09-05', hora: '10:00', barbeiroId: 'dono1', servicoIds: ['cabelo'], clienteId: 'c1' })]
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129' })]
    const lista = getClientesPlanoSemVisitaNoMes(ags, [cliente('c1')], [planoCompleto], assinaturas, [barbeiroDono], MES)
    expect(lista).toHaveLength(1)
  })

  it('não lista cliente com plano atrasado ou cancelado', () => {
    const assinaturas = [assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129', status: 'atrasado' })]
    const lista = getClientesPlanoSemVisitaNoMes([], [cliente('c1')], [planoCompleto], assinaturas, [barbeiroA], MES)
    expect(lista).toHaveLength(0)
  })
})

describe('getNovosAssinantesPorMes — últimos 6 meses, incluindo meses sem nenhuma', () => {
  it('agrupa por mês de criação e preenche meses vazios com zero', () => {
    const assinaturas = [
      assinatura({ id: 's1', clienteId: 'c1', planoId: 'plano129', criadoEm: '2026-07-10' }),
      assinatura({ id: 's2', clienteId: 'c2', planoId: 'plano129', criadoEm: '2026-07-20' }),
      assinatura({ id: 's3', clienteId: 'c3', planoId: 'plano129', criadoEm: '2026-09-05' }),
    ]
    const resultado = getNovosAssinantesPorMes(assinaturas, '2026-09-15')
    expect(resultado).toEqual([
      { mes: '2026-04', quantidade: 0 },
      { mes: '2026-05', quantidade: 0 },
      { mes: '2026-06', quantidade: 0 },
      { mes: '2026-07', quantidade: 2 },
      { mes: '2026-08', quantidade: 0 },
      { mes: '2026-09', quantidade: 1 },
    ])
  })
})

describe('getVendasComissionaveisDoBarbeiroNoMes — 10% sobre produtos com exceções', () => {
  const prods: Produto[] = [
    { id: 'p1', nome: 'Pasta Matte', precoVenda: 50, estoque: 10, estoqueMinimo: 2, categoria: 'Finalização', geraComissao: true },
    { id: 'p2', nome: 'Bálsamo Para Barbear Manteiga De Karite', precoVenda: 40, estoque: 10, estoqueMinimo: 2, categoria: 'Barba', geraComissao: false },
    { id: 'p3', nome: 'Gel Para Barbear Extrato De Calêndula 500ml', precoVenda: 60, estoque: 10, estoqueMinimo: 2, categoria: 'Barba', geraComissao: false },
  ]

  it('ignora produtos com geraComissao=false e aplica 10% só nos demais', () => {
    const vendasMes: Venda[] = [
      { id: 'v1', produtoId: 'p1', barbeiroId: 'barbeiroA', quantidade: 2, data: '2026-09-10', valorTotal: 100, statusEntrega: 'entregue', criadoEm: '2026-09-10T10:00:00Z' },
      { id: 'v2', produtoId: 'p2', barbeiroId: 'barbeiroA', quantidade: 1, data: '2026-09-10', valorTotal: 40, statusEntrega: 'entregue', criadoEm: '2026-09-10T10:00:00Z' },
      { id: 'v3', produtoId: 'p3', barbeiroId: 'barbeiroA', quantidade: 1, data: '2026-09-11', valorTotal: 60, statusEntrega: 'pendente', criadoEm: '2026-09-11T10:00:00Z' },
      { id: 'v4', produtoId: 'p1', barbeiroId: undefined, quantidade: 1, data: '2026-09-12', valorTotal: 50, statusEntrega: 'pendente', criadoEm: '2026-09-12T10:00:00Z' },
    ]
    const totalComissionavel = getVendasComissionaveisDoBarbeiroNoMes(vendasMes, prods, 'barbeiroA', MES)
    expect(totalComissionavel).toBe(100)
    expect(getComissaoVendasProdutos(totalComissionavel)).toBe(10)
  })
})
