import { CalendarClock, Landmark } from 'lucide-react'
import { formatDateTime, type RepassesData } from '@/lib/repasses'

export function Cabecalho({ data }: { data?: RepassesData }) {
  const municipio = data?.propostas[0]?.municipio
  return (
    <header className="border-b border-border bg-card">
      <div className="h-1 bg-primary" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 md:flex-row md:items-end md:justify-between md:px-8">
        <div className="flex items-start gap-4">
          <div className="hidden size-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground sm:flex">
            <Landmark className="size-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Fundo Nacional de Saúde · Transferências Fundo a Fundo
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">
              Painel de Repasses Fundo a Fundo (FNS)
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">
              Acompanhe quanto o Ministério da Saúde já transferiu ao Fundo Municipal de Saúde, de onde veio
              cada recurso (emenda parlamentar ou programa) e o que ainda está em tramitação.
            </p>
          </div>
        </div>
        {data && (
          <dl className="flex flex-col gap-1 text-sm md:items-end">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarClock className="size-4" aria-hidden="true" />
              <dt>Atualizado em</dt>
            </div>
            <dd className="font-medium">{formatDateTime(data.atualizado_em)}</dd>
            <dd className="text-xs text-muted-foreground">
              {[
                data.filtros.municipio_ibge === 'TODOS' ? 'TODOS OS MUNICÍPIOS' : municipio,
                data.filtros.uf,
                `Exercício ${data.filtros.ano}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                · {data.total_propostas.toLocaleString('pt-BR')} propostas
            </dd>
          </dl>
        )}
      </div>
    </header>
  )
}
