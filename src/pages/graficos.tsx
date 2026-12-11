import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { inicioSemana } from '../domain/constancia'
import { kgDePlacas } from '../domain/carga'
import { exercicioPorId } from '../domain/catalogo'
import type { Checkin, Treino } from '../domain/tipos'
import { dataCurta } from '../ui/formato'

// Gráficos compartilhados entre Histórico e Relatório.
// `claro` = versão para impressão (fundo branco).

const eixo = (claro?: boolean) => ({ stroke: claro ? '#555' : '#888', fontSize: 11 })

export function GraficoDor({ checkins, claro, largura }: { checkins: Checkin[]; claro?: boolean; largura?: number }) {
  const dados = checkins
    .filter((c) => c.tipo === 'pre')
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((c) => ({ data: dataCurta(c.data), ombro: c.dor.ombro, joelho: c.dor.joelho }))
  if (dados.length === 0) return <p className="pequeno">Sem registros de dor ainda.</p>
  const grafico = (
    <LineChart data={dados} width={largura} height={220} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
      <CartesianGrid stroke={claro ? '#e5e5e5' : '#2f2f35'} strokeDasharray="3 3" />
      <XAxis dataKey="data" {...eixo(claro)} />
      <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} {...eixo(claro)} />
      <Tooltip contentStyle={{ background: '#1b1b1e', border: '1px solid #333' }} />
      <Legend />
      <Line type="monotone" dataKey="ombro" name="Ombro" stroke="#ff7a00" strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={!claro} />
      <Line type="monotone" dataKey="joelho" name="Joelho" stroke="#2dd4bf" strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={!claro} />
    </LineChart>
  )
  return largura ? grafico : <ResponsiveContainer width="100%" height={220}>{grafico}</ResponsiveContainer>
}

export function evolucaoCarga(treinos: Treino[], exercicioId: string, placasKg: number[]) {
  return treinos
    .filter((t) => t.itens.some((i) => i.exercicioId === exercicioId && i.series.length))
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((t) => {
      const item = t.itens.find((i) => i.exercicioId === exercicioId)!
      const maxPlacas = Math.max(...item.series.map((s) => s.placas ?? 0))
      const melhorReps = Math.max(...item.series.map((s) => s.reps ?? 0))
      const segundos = Math.max(...item.series.map((s) => s.segundos ?? 0))
      return { data: dataCurta(t.data), kg: kgDePlacas(placasKg, maxPlacas), reps: melhorReps, segundos }
    })
}

export function GraficoCarga({ treinos, exercicioId, placasKg, claro, largura }: { treinos: Treino[]; exercicioId: string; placasKg: number[]; claro?: boolean; largura?: number }) {
  const dados = evolucaoCarga(treinos, exercicioId, placasKg)
  const ehEstacao = exercicioPorId(exercicioId).equipamento === 'estacao'
  if (dados.length === 0) return <p className="pequeno">Ainda sem registros deste exercício.</p>
  const grafico = (
    <LineChart data={dados} width={largura} height={200} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
      <CartesianGrid stroke={claro ? '#e5e5e5' : '#2f2f35'} strokeDasharray="3 3" />
      <XAxis dataKey="data" {...eixo(claro)} />
      <YAxis {...eixo(claro)} />
      <Tooltip contentStyle={{ background: '#1b1b1e', border: '1px solid #333' }} />
      <Legend />
      {ehEstacao && <Line type="monotone" dataKey="kg" name="Carga (kg)" stroke="#ff7a00" strokeWidth={2} isAnimationActive={!claro} />}
      <Line type="monotone" dataKey="reps" name="Melhor série (reps)" stroke="#a78bfa" strokeWidth={2} isAnimationActive={!claro} />
    </LineChart>
  )
  return largura ? grafico : <ResponsiveContainer width="100%" height={200}>{grafico}</ResponsiveContainer>
}

export function GraficoVolume({ treinos, placasKg }: { treinos: Treino[]; placasKg: number[] }) {
  const mapa = new Map<string, number>()
  for (const t of treinos) {
    const chave = inicioSemana(new Date(t.data)).toISOString()
    const volume = t.itens.flatMap((i) => i.series).reduce((s, x) => s + (x.reps ?? 0) * kgDePlacas(placasKg, x.placas ?? 0), 0)
    mapa.set(chave, (mapa.get(chave) ?? 0) + volume)
  }
  const dados = [...mapa.entries()].sort().slice(-10).map(([k, v]) => ({ semana: dataCurta(k), volume: Math.round(v) }))
  if (dados.length === 0) return <p className="pequeno">Sem treinos ainda.</p>
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={dados} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
        <CartesianGrid stroke="#2f2f35" strokeDasharray="3 3" />
        <XAxis dataKey="semana" {...eixo()} />
        <YAxis {...eixo()} />
        <Tooltip contentStyle={{ background: '#1b1b1e', border: '1px solid #333' }} formatter={(v) => [`${v} kg`, 'Volume']} />
        <Bar dataKey="volume" fill="#ff7a00" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
