import { cn } from '@/lib/utils'
import { situacaoInfo, type Proposta } from '@/lib/repasses'

export function SeloOrigem({ origem }: { origem: Proposta['origem'] }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        origem === 'Emenda' ? 'bg-emenda-soft text-emenda' : 'bg-programa-soft text-programa',
      )}
    >
      <span
        className={cn('size-1.5 rounded-full', origem === 'Emenda' ? 'bg-emenda' : 'bg-programa')}
        aria-hidden="true"
      />
      {origem}
    </span>
  )
}

export function SeloSituacao({ proposta }: { proposta: Proposta }) {
  const info = situacaoInfo(proposta)
  return (
    <span
      title={info.explicacao}
      className={cn(
        'inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        info.status === 'paga' && 'border-emenda/30 bg-emenda-soft text-emenda',
        info.status === 'empenhada' && 'border-programa/30 bg-programa-soft text-programa',
        info.status === 'analise' && 'border-pendente/30 bg-pendente-soft text-foreground',
      )}
    >
      {info.rotulo}
    </span>
  )
}
