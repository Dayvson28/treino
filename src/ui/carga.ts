import { cargaInicialKg, kgDePlacas, placasParaKg } from '../domain/carga'
import type { EstadoExercicio, Exercicio, ItemPlano, Perfil } from '../domain/tipos'

export interface AlvoDoDia {
  placas?: number // só exercícios da estação
  kg?: number
  reps: number
  segundos?: number
}

/** O que a pessoa deve fazer hoje neste item: carga (placas/kg), repetições ou tempo. */
export function alvoDoDia(ex: Exercicio, item: ItemPlano, perfil: Perfil, estado: EstadoExercicio | undefined, placasKg: number[]): AlvoDoDia {
  const reps = Math.min(Math.max(estado?.repsAlvo ?? item.repsMin, item.repsMin), item.repsMax)
  const segundos = estado?.segundosAlvo ?? item.segundos
  if (ex.equipamento !== 'estacao') return { reps, segundos }

  // fatorCarga (fase da reabilitação) só vale para a 1ª estimativa; depois manda o histórico real.
  const base = estado?.placas ?? Math.max(1, Math.round(placasParaKg(placasKg, cargaInicialKg(ex, perfil)) * (item.fatorCarga ?? 1)))
  // fatorSemaforo é só de hoje
  const placas = Math.max(1, Math.round(base * (item.fatorSemaforo ?? 1)))
  return { placas, kg: kgDePlacas(placasKg, placas), reps, segundos }
}

export const textoCarga = (placas: number, placasKg: number[]) => `${placas} placa${placas > 1 ? 's' : ''} · ${kgDePlacas(placasKg, placas)} kg`
