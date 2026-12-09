'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { calcularKpis, filtrarPropostas, FILTROS_INICIAIS, type Filtros, type Proposta, type RepassesData } from '@/lib/repasses'
import { Cabecalho } from './cabecalho'
import { BarraFiltros } from './filtros'
import { CartoesKpi } from './kpis'
import { GraficoMensal } from './grafico-mensal'
import { TabelaPropostas } from './tabela-propostas'
import { DetalheProposta } from './detalhe-proposta'

const fetcher = async (url: string): Promise<RepassesData> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Falha ao carregar os dados')
  return res.json()
}

export function Painel() {
  const { data, error, isLoading } = useSWR('/data/repasses_faf.json', fetcher, { revalidateOnFocus: false })
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_INICIAIS)
  const [selecionada, setSelecionada] = useState<Proposta | null>(null)
  const [aberto, setAberto] = useState(false)

  const municipios = useMemo(
    () => [...new Set((data?.propostas ?? []).map((p) => p.municipio))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [data],
  )
  const filtradas = useMemo(() => filtrarPropostas(data?.propostas ?? [], filtros), [data, filtros])
  const kpis = useMemo(() => calcularKpis(filtradas), [filtradas])

  return (
    <div className="flex min-h-dvh flex-col">
      <Cabecalho data={data} />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        {error && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-card p-4 text-sm text-destructive">
            Não foi possível carregar os dados dos repasses. Tente recarregar a página.
          </p>
        )}
        {isLoading && (
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando dados">
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-36 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-lg bg-muted" />
          </div>
        )}
        {data && (
          <>
            <BarraFiltros filtros={filtros} municipios={municipios} onChange={setFiltros} />
            <CartoesKpi kpis={kpis} />
            <GraficoMensal propostas={filtradas} ano={data.filtros.ano} />
            <TabelaPropostas
              key={JSON.stringify(filtros)}
              propostas={filtradas}
              onSelecionar={(p) => {
                setSelecionada(p)
                setAberto(true)
              }}
            />
          </>
        )}
      </main>
      <footer className="border-t border-border bg-card">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs leading-relaxed text-muted-foreground md:px-8">
          Fonte: Consulta FNS (consultafns.saude.gov.br). Valores em reais; o painel é informativo e não substitui as
          publicações oficiais.
        </p>
      </footer>
      <DetalheProposta proposta={selecionada} aberto={aberto} onAbertoChange={setAberto} />
    </div>
  )
}
