export type Origem = 'Emenda' | 'Programa'

export interface Parlamentar {
  nome: string
  partido: string
  emenda: string
  valor_indicado: number
}

export interface Pagamento {
  data_pagamento: string
  parcela: string
  ordem_bancaria: string
  valor_liquido: number
  processo: string
}

export interface Proposta {
  proposta: string
  ano: number
  uf: string
  municipio: string
  entidade: string
  esfera: string
  origem: Origem
  tipo_recurso: string
  tipo_proposta: string
  portaria: string | null
  data_portaria: string | null
  situacao: string
  valor_proposta: number
  valor_empenhado: number
  valor_pago: number
  valor_a_pagar: number
  ultimo_pagamento: string | null
  parlamentares: Parlamentar[]
  pagamentos: Pagamento[]
  url_detalhe: string
}

export interface RepassesData {
  atualizado_em: string
  filtros: { ano: number; uf: string; municipio_ibge: string }
  total_propostas: number
  propostas: Proposta[]
}

export type StatusPagamento = 'paga' | 'empenhada' | 'analise'

export const TIPOS_RECURSO = ['Programa', 'Emenda Individual', 'Emenda de Bancada', 'Emenda de Comissão'] as const
export const TIPOS_PROPOSTA = ['CUSTEIO MAC', 'CUSTEIO PAP', 'INCREMENTO MAC', 'INCREMENTO PAP', 'EQUIPAMENTO'] as const

export interface Filtros {
  busca: string
  municipio: string
  origem: 'todos' | Origem
  tipoRecurso: string
  tipoProposta: string
  status: 'todos' | StatusPagamento
}

export const FILTROS_INICIAIS: Filtros = {
  busca: '',
  municipio: 'todos',
  origem: 'todos',
  tipoRecurso: 'todos',
  tipoProposta: 'todos',
  status: 'todos',
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

export const formatBRL = (v: number) => brl.format(v)
export const formatBRLCompact = (v: number) => brlCompact.format(v)
export const formatPct = (v: number) => pct.format(Number.isFinite(v) ? v : 0)

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'long',
    timeStyle: 'short',
  })
}

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function statusPagamento(p: Proposta): StatusPagamento {
  if (p.situacao === 'Proposta Paga' || (p.valor_pago > 0 && p.valor_a_pagar === 0)) return 'paga'
  if (p.valor_empenhado > 0) return 'empenhada'
  return 'analise'
}

export interface SituacaoInfo {
  rotulo: string
  explicacao: string
  status: StatusPagamento
}

const SITUACOES: Record<string, Omit<SituacaoInfo, 'status'>> = {
  'Proposta Paga': {
    rotulo: 'Paga',
    explicacao: 'O dinheiro já foi transferido do Fundo Nacional para o Fundo Municipal de Saúde.',
  },
  'Proposta aprovada para Pagamento': {
    rotulo: 'Aprovada p/ pagamento',
    explicacao: 'Tudo aprovado e empenhado. Falta apenas a emissão da Ordem Bancária.',
  },
  'Proposta Empenhada aguardando Formalização': {
    rotulo: 'Empenhada',
    explicacao: 'O recurso já está reservado (empenhado) e aguarda a formalização para ser pago.',
  },
  'Proposta Favorável aguardando Classificação Orçamentária': {
    rotulo: 'Aguardando orçamento',
    explicacao: 'O mérito foi aprovado; aguarda a classificação orçamentária para ser empenhada.',
  },
  'Proposta enviada para Análise Técnica de Mérito': {
    rotulo: 'Em análise técnica',
    explicacao: 'A área técnica do Ministério da Saúde está avaliando o mérito da proposta.',
  },
  'Proposta para Adequação Técnica de Mérito': {
    rotulo: 'Em adequação',
    explicacao: 'A proposta voltou ao município para ajustes antes de seguir na análise.',
  },
}

export function situacaoInfo(p: Proposta): SituacaoInfo {
  const info = SITUACOES[p.situacao] ?? {
    rotulo: p.situacao.replace(/^Proposta\s+/i, ''),
    explicacao: p.situacao,
  }
  return { ...info, status: statusPagamento(p) }
}

export function tipoCurto(tipo: string) {
  if (tipo.endsWith('MAC')) return 'MAC'
  if (tipo.endsWith('PAP')) return 'PAP'
  if (tipo === 'EQUIPAMENTO') return 'Equipamento'
  return tipo
}

export function descricaoTipo(tipo: string) {
  if (tipo.endsWith('MAC')) return 'Média e Alta Complexidade (hospitais, exames, especialidades)'
  if (tipo.endsWith('PAP')) return 'Atenção Primária (UBS, Saúde da Família)'
  if (tipo === 'EQUIPAMENTO') return 'Compra de equipamentos e material permanente'
  return ''
}

function normalizar(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function filtrarPropostas(propostas: Proposta[], f: Filtros) {
  const termo = normalizar(f.busca.trim())
  return propostas.filter((p) => {
    if (f.municipio !== 'todos' && p.municipio !== f.municipio) return false
    if (f.origem !== 'todos' && p.origem !== f.origem) return false
    if (f.tipoRecurso !== 'todos' && p.tipo_recurso !== f.tipoRecurso) return false
    if (f.tipoProposta !== 'todos' && p.tipo_proposta !== f.tipoProposta) return false
    if (f.status !== 'todos' && statusPagamento(p) !== f.status) return false
    if (termo) {
      const alvo = normalizar(
        [
          p.proposta,
          p.municipio,
          p.portaria ?? '',
          ...p.parlamentares.flatMap((pa) => [pa.nome, pa.emenda, pa.partido]),
        ].join(' '),
      )
      if (!alvo.includes(termo)) return false
    }
    return true
  })
}

export interface Kpis {
  totalPago: number
  pagoEmenda: number
  pagoPrograma: number
  saldoAPagar: number
  qtdPendentes: number
  qtdTotal: number
}

export function calcularKpis(propostas: Proposta[]): Kpis {
  let totalPago = 0
  let pagoEmenda = 0
  let pagoPrograma = 0
  let saldoAPagar = 0
  let qtdPendentes = 0
  for (const p of propostas) {
    totalPago += p.valor_pago
    if (p.origem === 'Emenda') pagoEmenda += p.valor_pago
    else pagoPrograma += p.valor_pago
    if (p.valor_a_pagar > 0) {
      saldoAPagar += p.valor_a_pagar
      qtdPendentes += 1
    }
  }
  return { totalPago, pagoEmenda, pagoPrograma, saldoAPagar, qtdPendentes, qtdTotal: propostas.length }
}

export function pagamentosPorMes(propostas: Proposta[], ano: number) {
  const meses = MESES.map((mes) => ({ mes, emenda: 0, programa: 0 }))
  for (const p of propostas) {
    for (const pg of p.pagamentos) {
      const [y, m] = pg.data_pagamento.split('-').map(Number)
      if (y !== ano) continue
      const alvo = meses[m - 1]
      if (!alvo) continue
      if (p.origem === 'Emenda') alvo.emenda += pg.valor_liquido
      else alvo.programa += pg.valor_liquido
    }
  }
  return meses
}

export function resumoPorTipo(propostas: Proposta[]) {
  return TIPOS_PROPOSTA.map((tipo) => {
    const doTipo = propostas.filter((p) => p.tipo_proposta === tipo)
    return {
      tipo,
      quantidade: doTipo.length,
      pago: doTipo.reduce((s, p) => s + p.valor_pago, 0),
      aPagar: doTipo.reduce((s, p) => s + p.valor_a_pagar, 0),
    }
  })
}

function csvCelula(v: string | number) {
  const s = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function gerarCsv(propostas: Proposta[]) {
  const cabecalho = [
    'Dia do Pagamento',
    'Município',
    'Origem',
    'Tipo de Recurso',
    'Parlamentares',
    'Emendas',
    'Proposta',
    'Tipo de Proposta',
    'Portaria',
    'Situação',
    'Valor Proposta (R$)',
    'Valor Empenhado (R$)',
    'Valor Pago (R$)',
    'Valor a Pagar (R$)',
  ]
  const linhas = propostas.map((p) =>
    [
      formatDate(p.ultimo_pagamento),
      p.municipio,
      p.origem,
      p.tipo_recurso,
      p.parlamentares.map((pa) => (pa.partido ? `${pa.nome} (${pa.partido})` : pa.nome)).join(' | '),
      p.parlamentares.map((pa) => pa.emenda).join(' | '),
      p.proposta,
      p.tipo_proposta,
      p.portaria ?? '',
      p.situacao,
      p.valor_proposta,
      p.valor_empenhado,
      p.valor_pago,
      p.valor_a_pagar,
    ]
      .map(csvCelula)
      .join(';'),
  )
  return '\uFEFF' + [cabecalho.join(';'), ...linhas].join('\n')
}
