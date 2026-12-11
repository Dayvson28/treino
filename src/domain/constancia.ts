import type { Checkin, Treino } from './tipos'

/** Segunda-feira 00:00 da semana da data (em horário local). */
export function inicioSemana(data: Date): Date {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate())
  const diaDaSemana = (d.getDay() + 6) % 7 // segunda = 0
  d.setDate(d.getDate() - diaDaSemana)
  return d
}

/** Data local no formato AAAA-MM-DD (sem converter para UTC). */
const dataLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const chaveSemana = (data: Date) => dataLocal(inicioSemana(data))

function treinosPorSemana(treinos: Treino[]): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const t of treinos) {
    const chave = chaveSemana(new Date(t.data))
    mapa.set(chave, (mapa.get(chave) ?? 0) + 1)
  }
  return mapa
}

/** % da meta semanal cumprida nas últimas `semanas` (semana atual incluída). */
export function percentualMeta(treinos: Treino[], meta: number, semanas = 4, hoje = new Date()): number {
  const mapa = treinosPorSemana(treinos)
  let soma = 0
  for (let i = 0; i < semanas; i++) {
    const d = inicioSemana(hoje)
    d.setDate(d.getDate() - 7 * i)
    soma += Math.min(mapa.get(dataLocal(d)) ?? 0, meta)
  }
  return Math.round((soma / (meta * semanas)) * 100)
}

/** Semanas seguidas batendo a meta. A semana atual só conta se já bateu. */
export function sequenciaSemanas(treinos: Treino[], meta: number, hoje = new Date()): number {
  const mapa = treinosPorSemana(treinos)
  const d = inicioSemana(hoje)
  if ((mapa.get(dataLocal(d)) ?? 0) < meta) d.setDate(d.getDate() - 7)
  let seq = 0
  while ((mapa.get(dataLocal(d)) ?? 0) >= meta) {
    seq++
    d.setDate(d.getDate() - 7)
  }
  return seq
}

export interface Medalha { id: string; emoji: string; nome: string; descricao: string; conquistada: boolean }

export function medalhas(treinos: Treino[], checkins: Checkin[], meta: number, hoje = new Date()): Medalha[] {
  const total = treinos.length
  const emDupla = treinos.filter((t) => t.emDupla).length
  const verdes = checkins.filter((c) => c.tipo === 'pre' && Object.values(c.dor).every((d) => (d ?? 0) <= 2)).length
  const seq = sequenciaSemanas(treinos, meta, hoje)
  const lista: Omit<Medalha, 'conquistada'>[] = [
    { id: 'primeiro', emoji: '🌱', nome: 'Primeiro passo', descricao: 'Concluiu o primeiro treino' },
    { id: 't10', emoji: '🔥', nome: 'Pegando ritmo', descricao: '10 treinos concluídos' },
    { id: 't25', emoji: '💪', nome: 'Hábito formado', descricao: '25 treinos concluídos' },
    { id: 't50', emoji: '🏆', nome: 'Meio século', descricao: '50 treinos concluídos' },
    { id: 't100', emoji: '👑', nome: 'Lenda da casa', descricao: '100 treinos concluídos' },
    { id: 's4', emoji: '📅', nome: 'Um mês firme', descricao: '4 semanas seguidas batendo a meta' },
    { id: 's12', emoji: '🗓️', nome: 'Trimestre de ferro', descricao: '12 semanas seguidas batendo a meta' },
    { id: 'dupla', emoji: '🤝', nome: 'Dupla dinâmica', descricao: '5 treinos em dupla' },
    { id: 'verde', emoji: '🟢', nome: 'Articulações felizes', descricao: '10 check-ins no verde' },
  ]
  const ganhou: Record<string, boolean> = {
    primeiro: total >= 1, t10: total >= 10, t25: total >= 25, t50: total >= 50, t100: total >= 100,
    s4: seq >= 4, s12: seq >= 12, dupla: emDupla >= 5, verde: verdes >= 10,
  }
  return lista.map((m) => ({ ...m, conquistada: ganhou[m.id] }))
}
