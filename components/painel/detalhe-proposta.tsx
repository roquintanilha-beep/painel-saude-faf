'use client'

import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { descricaoTipo, formatBRL, formatDate, formatPct, situacaoInfo, type Proposta } from '@/lib/repasses'
import { SeloOrigem, SeloSituacao } from './selos'

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</h3>
      {children}
    </section>
  )
}

function LinhaDoTempo({ p }: { p: Proposta }) {
  const etapas = [
    {
      nome: 'Proposto',
      valor: p.valor_proposta,
      texto: 'Valor pedido pelo município e cadastrado no FNS.',
      cor: 'bg-muted-foreground',
    },
    {
      nome: 'Empenhado',
      valor: p.valor_empenhado,
      texto: 'Valor reservado no orçamento federal: é a garantia de que o dinheiro existe.',
      cor: 'bg-programa',
    },
    {
      nome: 'Pago',
      valor: p.valor_pago,
      texto: 'Valor efetivamente transferido ao Fundo Municipal de Saúde.',
      cor: 'bg-emenda',
    },
  ]
  return (
    <ol className="flex flex-col">
      {etapas.map((e, i) => {
        const concluida = e.valor > 0
        const proporcao = p.valor_proposta ? e.valor / p.valor_proposta : 0
        return (
          <li key={e.nome} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  'mt-1 size-3 shrink-0 rounded-full border-2',
                  concluida ? cn(e.cor, 'border-transparent') : 'border-border bg-card',
                )}
                aria-hidden="true"
              />
              {i < etapas.length - 1 && <span className="w-px flex-1 bg-border" aria-hidden="true" />}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 pb-5">
              <div className="flex items-baseline justify-between gap-2">
                <span className={cn('text-sm font-medium', !concluida && 'text-muted-foreground')}>
                  {i + 1}. {e.nome}
                </span>
                <span className="font-mono text-sm tabular-nums">{formatBRL(e.valor)}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className={cn('h-full rounded-full', e.cor)} style={{ width: `${proporcao * 100}%` }} />
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {e.texto}
                {i > 0 && ` ${formatPct(proporcao)} do proposto.`}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Dado({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm font-medium">{valor}</dd>
    </div>
  )
}

export function DetalheProposta({
  proposta,
  aberto,
  onAbertoChange,
}: {
  proposta: Proposta | null
  aberto: boolean
  onAbertoChange: (v: boolean) => void
}) {
  return (
    <Sheet open={aberto} onOpenChange={onAbertoChange}>
      <SheetContent
        side="right"
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl gap-0 overflow-y-auto p-0"
      >
        {proposta && <Conteudo p={proposta} />}
      </SheetContent>
    </Sheet>
  )
}

function Conteudo({ p }: { p: Proposta }) {
  const info = situacaoInfo(p)
  return (
    <>
      <SheetHeader className="gap-3 border-b border-border p-6 pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <SeloOrigem origem={p.origem} />
          <SeloSituacao proposta={p} />
        </div>
        <SheetTitle className="font-mono text-lg">Proposta {p.proposta}</SheetTitle>
        <SheetDescription className="leading-relaxed">
          {p.tipo_recurso} · {p.tipo_proposta} para {p.entidade.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}{' '}
          ({p.municipio}/{p.uf}).
        </SheetDescription>
        <p className="rounded-md bg-muted p-3 text-sm leading-relaxed">
          <span className="font-medium">Situação: </span>
          {info.explicacao}
        </p>
      </SheetHeader>

      <div className="flex flex-col gap-8 p-6">
        <Secao titulo="Caminho do dinheiro">
          <LinhaDoTempo p={p} />
          {p.valor_a_pagar > 0 && (
            <p className="rounded-md border border-pendente/40 bg-pendente-soft p-3 text-sm">
              Ainda falta pagar <span className="font-mono font-medium">{formatBRL(p.valor_a_pagar)}</span>.
            </p>
          )}
        </Secao>

        <Secao titulo="Portaria e classificação">
          <dl className="grid grid-cols-2 gap-4">
            <Dado rotulo="Portaria" valor={p.portaria ? `nº ${p.portaria}` : 'Ainda não publicada'} />
            <Dado rotulo="Data da portaria" valor={formatDate(p.data_portaria)} />
            <Dado rotulo="Tipo de proposta" valor={p.tipo_proposta} />
            <Dado rotulo="Esfera" valor={p.esfera} />
            <div className="col-span-2">
              <Dado rotulo="O que financia" valor={descricaoTipo(p.tipo_proposta) || '—'} />
            </div>
          </dl>
        </Secao>

        <Secao titulo="Parlamentares e emendas">
          {p.parlamentares.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Esta proposta não tem indicação parlamentar: o recurso vem de um programa do Ministério da Saúde.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
              {p.parlamentares.map((pa) => (
                <li key={`${pa.emenda}-${pa.nome}`} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">
                      {pa.nome}
                      {pa.partido && <span className="font-normal text-muted-foreground"> · {pa.partido}</span>}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">Emenda {pa.emenda}</span>
                  </div>
                  <span className="shrink-0 font-mono text-sm tabular-nums">{formatBRL(pa.valor_indicado)}</span>
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <Secao titulo="Ordens bancárias">
          {p.pagamentos.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nenhuma Ordem Bancária emitida ainda. Ela aparece aqui quando o dinheiro for transferido.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Data</th>
                    <th scope="col" className="px-3 py-2 font-medium">Parcela</th>
                    <th scope="col" className="px-3 py-2 font-medium">OB</th>
                    <th scope="col" className="px-3 py-2 font-medium">Processo</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Valor líquido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {p.pagamentos.map((pg) => (
                    <tr key={pg.ordem_bancaria}>
                      <td className="px-3 py-2 font-mono whitespace-nowrap">{formatDate(pg.data_pagamento)}</td>
                      <td className="px-3 py-2">{pg.parcela}</td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap">{pg.ordem_bancaria}</td>
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{pg.processo}</td>
                      <td className="px-3 py-2 text-right font-mono whitespace-nowrap tabular-nums">
                        {formatBRL(pg.valor_liquido)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Secao>
      </div>

      <SheetFooter className="sticky bottom-0 border-t border-border bg-popover p-6">
        <Button
          size="lg"
          className="w-full"
          nativeButton={false}
          render={<a href={p.url_detalhe} target="_blank" rel="noopener noreferrer" />}
        >
          Abrir no Portal FNS
          <ExternalLink aria-hidden="true" />
        </Button>
      </SheetFooter>
    </>
  )
}
