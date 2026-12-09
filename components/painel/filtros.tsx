'use client'

import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FILTROS_INICIAIS, TIPOS_PROPOSTA, TIPOS_RECURSO, type Filtros } from '@/lib/repasses'

interface Opcao {
  value: string
  label: string
}

function CampoSelect({
  id,
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  id: string
  rotulo: string
  valor: string
  opcoes: Opcao[]
  onChange: (v: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {rotulo}
      </label>
      <Select items={opcoes} value={valor} onValueChange={(v) => onChange(String(v ?? 'todos'))}>
        <SelectTrigger id={id} className="h-9 w-full bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function BarraFiltros({
  filtros,
  municipios,
  onChange,
}: {
  filtros: Filtros
  municipios: string[]
  onChange: (f: Filtros) => void
}) {
  const set = <K extends keyof Filtros>(k: K, v: Filtros[K]) => onChange({ ...filtros, [k]: v })
  const ativos = (Object.keys(FILTROS_INICIAIS) as (keyof Filtros)[]).some(
    (k) => filtros[k] !== FILTROS_INICIAIS[k],
  )

  return (
    <section aria-label="Filtros" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="busca" className="text-xs font-medium text-muted-foreground">
          Buscar
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="busca"
            type="search"
            value={filtros.busca}
            onChange={(e) => set('busca', e.target.value)}
            placeholder="Nº da proposta, município, parlamentar, nº da emenda ou portaria"
            className="h-10 bg-background pl-9"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <CampoSelect
          id="f-municipio"
          rotulo="Município"
          valor={filtros.municipio}
          onChange={(v) => set('municipio', v)}
          opcoes={[
            { value: 'todos', label: 'Todos os municípios' },
            ...municipios.map((m) => ({ value: m, label: m })),
          ]}
        />
        <CampoSelect
          id="f-origem"
          rotulo="Origem"
          valor={filtros.origem}
          onChange={(v) => set('origem', v as Filtros['origem'])}
          opcoes={[
            { value: 'todos', label: 'Todos' },
            { value: 'Emenda', label: 'Emenda' },
            { value: 'Programa', label: 'Programa' },
          ]}
        />
        <CampoSelect
          id="f-recurso"
          rotulo="Tipo de recurso"
          valor={filtros.tipoRecurso}
          onChange={(v) => set('tipoRecurso', v)}
          opcoes={[{ value: 'todos', label: 'Todos' }, ...TIPOS_RECURSO.map((t) => ({ value: t, label: t }))]}
        />
        <CampoSelect
          id="f-proposta"
          rotulo="Tipo de proposta"
          valor={filtros.tipoProposta}
          onChange={(v) => set('tipoProposta', v)}
          opcoes={[{ value: 'todos', label: 'Todos' }, ...TIPOS_PROPOSTA.map((t) => ({ value: t, label: t }))]}
        />
        <CampoSelect
          id="f-status"
          rotulo="Status de pagamento"
          valor={filtros.status}
          onChange={(v) => set('status', v as Filtros['status'])}
          opcoes={[
            { value: 'todos', label: 'Todas' },
            { value: 'paga', label: 'Pagas' },
            { value: 'empenhada', label: 'Empenhadas a pagar' },
            { value: 'analise', label: 'Em análise' },
          ]}
        />
      </div>

      {ativos && (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => onChange(FILTROS_INICIAIS)}>
            <X aria-hidden="true" />
            Limpar filtros
          </Button>
        </div>
      )}
    </section>
  )
}
