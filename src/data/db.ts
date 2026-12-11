import Dexie, { type EntityTable } from 'dexie'
import type { Checkin, ConfigEquipamento, EstadoExercicio, Perfil, Plano, Treino } from '../domain/tipos'

// Banco local do navegador (IndexedDB) via Dexie.
// Os dados ficam no aparelho: nada vai para a internet.

export interface VideoExercicio {
  exercicioId: string
  blob: Blob
  tipo: string
  salvoEm: string
}

export interface RegistroConfig {
  chave: 'equipamento'
  valor: ConfigEquipamento
}

export class BancoTreino extends Dexie {
  perfis!: EntityTable<Perfil, 'id'>
  planos!: EntityTable<Plano, 'id'>
  treinos!: EntityTable<Treino, 'id'>
  checkins!: EntityTable<Checkin, 'id'>
  estados!: Dexie.Table<EstadoExercicio, [number, string]>
  videos!: EntityTable<VideoExercicio, 'exercicioId'>
  config!: EntityTable<RegistroConfig, 'chave'>

  constructor() {
    super('treino-familia')
    // Só os campos usados em buscas aparecem aqui (índices); o resto é guardado normalmente.
    this.version(1).stores({
      perfis: '++id',
      planos: '++id, perfilId',
      treinos: '++id, perfilId, data',
      checkins: '++id, perfilId, data, treinoId',
      estados: '[perfilId+exercicioId], perfilId',
      videos: 'exercicioId',
      config: 'chave',
    })
  }
}

export const db = new BancoTreino()
