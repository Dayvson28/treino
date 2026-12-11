import type { ItemPlano } from './tipos'

/** Um "passo" do modo treino: uma série de um exercício de um participante. */
export interface Passo {
  participante: number // índice no array de participantes
  itemIdx: number
  serie: number // 1..n
  totalSeries: number
}

function passosDe(participante: number, itens: ItemPlano[]): Passo[] {
  return itens.flatMap((item, itemIdx) => {
    const total = item.bike ? 1 : item.series
    return Array.from({ length: total }, (_, i) => ({ participante, itemIdx, serie: i + 1, totalSeries: total }))
  })
}

/**
 * Sozinho: séries em ordem. Em dupla (ou mais): intercala uma série de cada um —
 * enquanto um faz a série na estação, o outro descansa. A estação nunca fica parada.
 */
export function montarFila(listas: ItemPlano[][]): Passo[] {
  const filas = listas.map((itens, i) => passosDe(i, itens))
  const resultado: Passo[] = []
  const maior = Math.max(0, ...filas.map((f) => f.length))
  for (let i = 0; i < maior; i++) {
    for (const fila of filas) if (fila[i]) resultado.push(fila[i])
  }
  return resultado
}
