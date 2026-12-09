'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { descricaoTipo, formatBRL, formatBRLCompact, type Proposta, pagamentosPorMes, resumoPorTipo } from '@/lib/repasses'

const config = {
  emenda: { label: 'Emendas', color: 'var(--emenda)' },
  programa: { label: 'Programas', color: 'var(--programa)' },
} satisfies ChartConfig

export function GraficoMensal({ propostas, ano }: { propostas: Proposta[]; ano: number }) {
  const dados = pagamentosPorMes(propostas, ano)
  const resumo = resumoPorTipo(propostas)
  const maxPago = Math.max(1, ...resumo.map((r) => r.pago))

  return (
    <section aria-label="Pagamentos ao longo do ano" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5 lg:col-span-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">Quanto foi pago a cada mês</h2>
          <p className="text-sm text-muted-foreground">
            Soma das Ordens Bancárias emitidas em {ano}, separadas pela origem do recurso.
          </p>
        </div>
        <ChartContainer config={config} className="aspect-auto h-72 w-full">
          <BarChart data={dados} margin={{ left: 8, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="mes" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={72}
              tickFormatter={(v: number) => formatBRLCompact(v)}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)' }}
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <span
                          className="size-2.5 rounded-sm"
                          style={{ background: `var(--color-${name})` }}
                          aria-hidden="true"
                        />
                        {config[name as keyof typeof config]?.label}
                      </span>
                      <span className="font-mono font-medium tabular-nums">{formatBRL(Number(value))}</span>
                    </div>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="programa" stackId="a" fill="var(--color-programa)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="emenda" stackId="a" fill="var(--color-emenda)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </div>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">Por tipo de proposta</h2>
          <p className="text-sm text-muted-foreground">Valor pago e saldo pendente em cada modalidade.</p>
        </div>
        <ul className="flex flex-col gap-4">
          {resumo.map((r) => (
            <li key={r.tipo} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{r.tipo}</span>
                <span className="font-mono text-sm tabular-nums">{formatBRLCompact(r.pago)}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(r.pago / maxPago) * 100}%` }} />
              </div>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span className="truncate">{descricaoTipo(r.tipo)}</span>
                <span className="shrink-0">
                  {r.quantidade} prop.{r.aPagar > 0 ? ` · ${formatBRLCompact(r.aPagar)} a pagar` : ''}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
