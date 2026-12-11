import { db } from './db'
import { CONFIG_PADRAO, type Articulacao, type Checkin, type ConfigEquipamento, type EstadoExercicio, type FaseReab, type Perfil, type Plano, type Treino } from '../domain/tipos'
import { gerarPlano } from '../domain/motorPlano'
import { exercicioPorId } from '../domain/catalogo'
import { atualizarEstado } from '../domain/progressao'
import { ARTICULACOES } from '../domain/semaforoDor'

// Repositório: o único lugar que conversa com o banco.
// Se um dia os dados forem para a nuvem, só este arquivo muda.

// ---------- Configuração ----------
export async function lerConfig(): Promise<ConfigEquipamento> {
  const reg = await db.config.get('equipamento')
  return { ...CONFIG_PADRAO, ...reg?.valor }
}

export async function salvarConfig(valor: ConfigEquipamento): Promise<void> {
  await db.config.put({ chave: 'equipamento', valor })
}

// ---------- Perfis e planos ----------
export async function salvarPerfil(perfil: Perfil): Promise<number> {
  const id = (await db.perfis.put(perfil)) as number
  await regenerarPlano(id)
  return id
}

export async function excluirPerfil(id: number): Promise<void> {
  await db.transaction('rw', [db.perfis, db.planos, db.treinos, db.checkins, db.estados], async () => {
    await db.perfis.delete(id)
    await db.planos.where('perfilId').equals(id).delete()
    await db.treinos.where('perfilId').equals(id).delete()
    await db.checkins.where('perfilId').equals(id).delete()
    await db.estados.where('perfilId').equals(id).delete()
  })
}

export async function regenerarPlano(perfilId: number): Promise<Plano> {
  const perfil = await db.perfis.get(perfilId)
  if (!perfil) throw new Error('Perfil não encontrado')
  const config = await lerConfig()
  const plano = gerarPlano(perfil, { niveisBike: config.niveisBike })
  plano.id = (await db.planos.add(plano)) as number
  return plano
}

export async function planoAtual(perfilId: number): Promise<Plano | undefined> {
  const planos = await db.planos.where('perfilId').equals(perfilId).sortBy('criadoEm')
  return planos.at(-1)
}

/** Índice da próxima sessão: treinos feitos desde a criação do plano, em rodízio. */
export async function proximaSessaoIdx(plano: Plano): Promise<number> {
  const feitos = await db.treinos.where('perfilId').equals(plano.perfilId).filter((t) => t.data >= plano.criadoEm).count()
  return feitos % plano.sessoes.length
}

export async function mudarFase(perfilId: number, art: Articulacao, fase: FaseReab): Promise<void> {
  const perfil = await db.perfis.get(perfilId)
  if (!perfil) return
  perfil.reab = { ...perfil.reab, [art]: fase }
  perfil.reabDesde = { ...perfil.reabDesde, [art]: new Date().toISOString() }
  await salvarPerfil(perfil)
}

// ---------- Estados (carga atual de cada exercício) ----------
export const lerEstado = (perfilId: number, exercicioId: string) => db.estados.get([perfilId, exercicioId])

// ---------- Treino ----------
export interface ResultadoSalvar { treinoId: number; mensagens: { exercicio: string; texto: string }[] }

/** Salva o treino e atualiza a progressão de cada exercício. Tudo numa transação. */
export async function salvarTreino(treino: Treino, planoItens: Plano['sessoes'][number]['itens']): Promise<ResultadoSalvar> {
  const perfil = await db.perfis.get(treino.perfilId)
  if (!perfil) throw new Error('Perfil não encontrado')
  const config = await lerConfig()
  const mensagens: ResultadoSalvar['mensagens'] = []

  const treinoId = await db.transaction('rw', [db.treinos, db.estados], async () => {
    const id = (await db.treinos.add(treino)) as number
    for (const feito of treino.itens) {
      const item = planoItens.find((i) => i.exercicioId === feito.exercicioId)
      if (!item) continue
      const ex = exercicioPorId(feito.exercicioId)
      const atual = await db.estados.get([perfil.id!, ex.id])
      // Dia de carga reduzida pelo semáforo: a progressão fica pausada (só desce se doeu).
      if ((item.fatorSemaforo ?? 1) < 1) {
        if (atual && feito.doeu?.length && ex.equipamento === 'estacao') {
          await db.estados.put({ ...atual, placas: Math.max(1, atual.placas - 1), sucessosSeguidos: 0, atualizadoEm: new Date().toISOString() })
          mensagens.push({ exercicio: ex.nome, texto: `Doeu: próxima vez ${Math.max(1, atual.placas - 1)} placa(s)` })
        } else {
          mensagens.push({ exercicio: ex.nome, texto: 'Carga reduzida hoje pelo semáforo: progressão pausada' })
        }
        continue
      }
      const r = atualizarEstado(ex, item, feito, atual, perfil, config.placasKg.length)
      if (r) {
        await db.estados.put(r.estado)
        mensagens.push({ exercicio: ex.nome, texto: r.mensagem })
      }
    }
    return id
  })
  return { treinoId, mensagens }
}

// ---------- Check-ins ----------
export const salvarCheckin = (c: Checkin) => db.checkins.add(c)

/**
 * Regra das 24 h: se piorou no dia seguinte, cada exercício daquele treino que
 * exige a articulação volta 1 placa (ou 5 s na isometria).
 */
export async function aplicarPiora24h(perfilId: number, treinoId: number, piorou: Partial<Record<Articulacao, boolean>>): Promise<string[]> {
  const treino = await db.treinos.get(treinoId)
  if (!treino) return []
  const avisos: string[] = []
  for (const feito of treino.itens) {
    const ex = exercicioPorId(feito.exercicioId)
    const afetou = ARTICULACOES.some((a) => piorou[a] && ex.estresse[a] >= 2)
    if (!afetou) continue
    const estado: EstadoExercicio | undefined = await db.estados.get([perfilId, ex.id])
    if (!estado) continue
    if (ex.tipo === 'isometria') estado.segundosAlvo = Math.max(10, (estado.segundosAlvo ?? 20) - 5)
    else if (ex.equipamento === 'estacao') estado.placas = Math.max(1, estado.placas - 1)
    estado.sucessosSeguidos = 0
    estado.atualizadoEm = new Date().toISOString()
    await db.estados.put(estado)
    avisos.push(ex.nome)
  }
  return avisos
}

// ---------- Backup ----------
const VERSAO_BACKUP = 1

export async function exportarBackup(): Promise<Blob> {
  const dados = {
    app: 'treino-familia', versao: VERSAO_BACKUP, exportadoEm: new Date().toISOString(),
    perfis: await db.perfis.toArray(),
    planos: await db.planos.toArray(),
    treinos: await db.treinos.toArray(),
    checkins: await db.checkins.toArray(),
    estados: await db.estados.toArray(),
    config: await db.config.toArray(),
  }
  return new Blob([JSON.stringify(dados)], { type: 'application/json' })
}

/** Substitui os dados atuais pelo backup (vídeos não entram no backup por causa do tamanho). */
export async function importarBackup(texto: string): Promise<void> {
  const dados = JSON.parse(texto)
  if (dados?.app !== 'treino-familia' || !Array.isArray(dados.perfis)) {
    throw new Error('Arquivo não é um backup deste app.')
  }
  await db.transaction('rw', [db.perfis, db.planos, db.treinos, db.checkins, db.estados, db.config], async () => {
    await Promise.all([db.perfis.clear(), db.planos.clear(), db.treinos.clear(), db.checkins.clear(), db.estados.clear(), db.config.clear()])
    await db.perfis.bulkAdd(dados.perfis)
    await db.planos.bulkAdd(dados.planos ?? [])
    await db.treinos.bulkAdd(dados.treinos ?? [])
    await db.checkins.bulkAdd(dados.checkins ?? [])
    await db.estados.bulkAdd(dados.estados ?? [])
    await db.config.bulkAdd(dados.config ?? [])
  })
}
