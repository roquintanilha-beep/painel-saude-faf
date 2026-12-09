import { cn } from '@/lib/utils'
import { formatBRL, formatPct, type Kpis } from '@/lib/repasses'

function Cartao({
  titulo,
  valor,
  detalhe,
  explicacao,
  marcador,
  proporcao,
}: {
  titulo: string
  valor: string
  detalhe?: string
  explicacao: string
  marcador: string
  proporcao?: number
}) {
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <span className={cn('size-2.5 rounded-full', marcador)} aria-hidden="true" />
        <h2 className="text-sm font-medium text-muted-foreground">{titulo}</h2>
      </div>
      <p className="font-mono text-2xl font-medium tracking-tight tabular-nums">{valor}</p>
      {proporcao !== undefined && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className={cn('h-full rounded-full', marcador)} style={{ width: `${Math.min(100, proporcao * 100)}%` }} />
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        {detalhe && <p className="text-sm font-medium">{detalhe}</p>}
        <p className="text-xs leading-relaxed text-muted-foreground">{explicacao}</p>
      </div>
    </article>
  )
}

export function CartoesKpi({ kpis }: { kpis: Kpis }) {
  const pEmenda = kpis.totalPago ? kpis.pagoEmenda / kpis.totalPago : 0
  const pPrograma = kpis.totalPago ? kpis.pagoPrograma / kpis.totalPago : 0
  return (
    <section aria-label="Indicadores" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Cartao
        titulo="Total pago"
        valor={formatBRL(kpis.totalPago)}
        detalhe={`${kpis.qtdTotal} propostas no filtro`}
        explicacao="Soma do que já caiu na conta do Fundo Municipal de Saúde."
        marcador="bg-primary"
      />
      <Cartao
        titulo="Via emendas parlamentares"
        valor={formatBRL(kpis.pagoEmenda)}
        detalhe={`${formatPct(pEmenda)} do total pago`}
        explicacao="Recursos indicados por deputados, senadores, bancadas ou comissões."
        marcador="bg-emenda"
        proporcao={pEmenda}
      />
      <Cartao
        titulo="Via programas do Ministério"
        valor={formatBRL(kpis.pagoPrograma)}
        detalhe={`${formatPct(pPrograma)} do total pago`}
        explicacao="Recursos de programas e políticas do Ministério da Saúde."
        marcador="bg-programa"
        proporcao={pPrograma}
      />
      <Cartao
        titulo="Saldo a pagar / em tramitação"
        valor={formatBRL(kpis.saldoAPagar)}
        detalhe={`${kpis.qtdPendentes} ${kpis.qtdPendentes === 1 ? 'proposta' : 'propostas'} pendentes`}
        explicacao="Valores ainda em análise, empenhados ou aguardando pagamento."
        marcador="bg-pendente"
      />
    </section>
  )
}
