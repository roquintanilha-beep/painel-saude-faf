'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatBRL, formatDate, gerarCsv, tipoCurto, type Proposta } from '@/lib/repasses'
import { SeloOrigem, SeloSituacao } from './selos'

type Coluna = 'data' | 'municipio' | 'proposta' | 'valor'
type Direcao = 'asc' | 'desc'

const POR_PAGINA = 15

function comparar(a: Proposta, b: Proposta, coluna: Coluna): number {
  switch (coluna) {
    case 'data':
      if (!a.ultimo_pagamento && !b.ultimo_pagamento) return b.valor_proposta - a.valor_proposta
      if (!a.ultimo_pagamento) return -1
      if (!b.ultimo_pagamento) return 1
      return a.ultimo_pagamento.localeCompare(b.ultimo_pagamento) || a.valor_pago - b.valor_pago
    case 'municipio':
      return a.municipio.localeCompare(b.municipio, 'pt-BR')
    case 'proposta':
      return a.proposta.localeCompare(b.proposta)
    case 'valor':
      return a.valor_pago - b.valor_pago || a.valor_proposta - b.valor_proposta
  }
}

function CabecalhoOrdenavel({
  rotulo,
  coluna,
  ordem,
  onOrdenar,
  className,
}: {
  rotulo: string
  coluna: Coluna
  ordem: { coluna: Coluna; direcao: Direcao }
  onOrdenar: (c: Coluna) => void
  className?: string
}) {
  const ativa = ordem.coluna === coluna
  const Icone = !ativa ? ArrowUpDown : ordem.direcao === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead
      className={className}
      aria-sort={ativa ? (ordem.direcao === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onOrdenar(coluna)}
        className="inline-flex items-center gap-1 font-medium hover:text-foreground"
      >
        {rotulo}
        <Icone className={ativa ? 'size-3.5' : 'size-3.5 opacity-40'} aria-hidden="true" />
      </button>
    </TableHead>
  )
}

export function TabelaPropostas({
  propostas,
  onSelecionar,
}: {
  propostas: Proposta[]
  onSelecionar: (p: Proposta) => void
}) {
  const [ordem, setOrdem] = useState<{ coluna: Coluna; direcao: Direcao }>({ coluna: 'data', direcao: 'desc' })
  const [pagina, setPagina] = useState(1)

  const ordenadas = useMemo(() => {
    const fator = ordem.direcao === 'asc' ? 1 : -1
    return [...propostas].sort((a, b) => comparar(a, b, ordem.coluna) * fator)
  }, [propostas, ordem])

  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const visiveis = ordenadas.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA)

  const ordenar = (coluna: Coluna) => {
    setPagina(1)
    setOrdem((o) =>
      o.coluna === coluna
        ? { coluna, direcao: o.direcao === 'asc' ? 'desc' : 'asc' }
        : { coluna, direcao: coluna === 'municipio' || coluna === 'proposta' ? 'asc' : 'desc' },
    )
  }

  const exportar = () => {
    const blob = new Blob([gerarCsv(ordenadas)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `repasses_faf_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-labelledby="titulo-tabela" className="flex flex-col rounded-lg border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="titulo-tabela" className="text-base font-semibold">
            Propostas e pagamentos
          </h2>
          <p className="text-sm text-muted-foreground">
            {ordenadas.length} {ordenadas.length === 1 ? 'proposta encontrada' : 'propostas encontradas'}. Clique em
            uma linha para ver os detalhes.
          </p>
        </div>
        <Button variant="outline" onClick={exportar} disabled={ordenadas.length === 0}>
          <Download aria-hidden="true" />
          Exportar CSV
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <CabecalhoOrdenavel rotulo="Dia do pagamento" coluna="data" ordem={ordem} onOrdenar={ordenar} className="pl-5" />
              <CabecalhoOrdenavel rotulo="Município" coluna="municipio" ordem={ordem} onOrdenar={ordenar} />
              <TableHead>Origem</TableHead>
              <CabecalhoOrdenavel rotulo="Proposta" coluna="proposta" ordem={ordem} onOrdenar={ordenar} />
              <TableHead>Tipo</TableHead>
              <TableHead>Situação</TableHead>
              <CabecalhoOrdenavel
                rotulo="Pago / Proposto"
                coluna="valor"
                ordem={ordem}
                onOrdenar={ordenar}
                className="pr-5 text-right [&>button]:ml-auto [&>button]:flex"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visiveis.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                  Nenhuma proposta corresponde aos filtros selecionados.
                </TableCell>
              </TableRow>
            )}
            {visiveis.map((p) => {
              const autor = p.parlamentares[0]
              return (
                <TableRow
                  key={p.proposta}
                  tabIndex={0}
                  onClick={() => onSelecionar(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelecionar(p)
                    }
                  }}
                  className="cursor-pointer focus-visible:bg-accent focus-visible:outline-none"
                >
                  <TableCell className="pl-5 font-mono text-sm tabular-nums">
                    {p.ultimo_pagamento ? (
                      formatDate(p.ultimo_pagamento)
                    ) : (
                      <span className="text-muted-foreground">Não pago</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{p.municipio}</TableCell>
                  <TableCell>
                    <div className="flex max-w-56 flex-col gap-1">
                      <SeloOrigem origem={p.origem} />
                      {p.origem === 'Emenda' && (
                        <span className="truncate text-xs text-muted-foreground">
                          {p.tipo_recurso.replace('Emenda ', '')}
                          {autor && (
                            <>
                              {' · '}
                              <span className="font-medium text-foreground">{autor.nome}</span>
                              {autor.partido && ` (${autor.partido})`}
                              {p.parlamentares.length > 1 && ` +${p.parlamentares.length - 1}`}
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelecionar(p)
                      }}
                      className="font-mono text-sm text-primary underline-offset-4 hover:underline"
                    >
                      {p.proposta}
                    </button>
                  </TableCell>
                  <TableCell className="text-sm">{tipoCurto(p.tipo_proposta)}</TableCell>
                  <TableCell>
                    <SeloSituacao proposta={p} />
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-sm font-medium tabular-nums">{formatBRL(p.valor_pago)}</span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        de {formatBRL(p.valor_proposta)}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <nav
        aria-label="Paginação"
        className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm"
      >
        <span className="text-muted-foreground">
          Página {paginaAtual} de {totalPaginas}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina(paginaAtual - 1)}
            disabled={paginaAtual <= 1}
          >
            <ChevronLeft aria-hidden="true" />
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina(paginaAtual + 1)}
            disabled={paginaAtual >= totalPaginas}
          >
            Próxima
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </nav>
    </section>
  )
}
