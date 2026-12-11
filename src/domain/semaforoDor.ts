import { CATALOGO, exercicioPorId } from './catalogo'
import { montarSessaoBike } from './bike'
import type { Articulacao, Checkin, Cor, Exercicio, FaseReab, ItemPlano, Perfil, SessaoPlano, Treino } from './tipos'

export const ARTICULACOES: Articulacao[] = ['ombro', 'joelho']

/** Semáforo da dor: 0–2 verde · 3–4 amarelo · 5+ ou inchaço vermelho. */
export function corDaDor(dor: number, inchaco = false): Cor {
  if (inchaco || dor >= 5) return 'vermelho'
  if (dor >= 3) return 'amarelo'
  return 'verde'
}

/**
 * Até quanto de "estresse" (0..4) a articulação aguenta hoje.
 * A fase da reabilitação define o teto; o semáforo do dia pode baixar esse teto.
 */
export function limiteEstresse(fase: FaseReab | undefined, cor: Cor = 'verde'): number {
  const base = fase ?? 4
  if (cor === 'vermelho') return 1
  if (cor === 'amarelo') return Math.min(base, 2)
  return base
}

/** Fator de carga, pela fase da reabilitação, para exercícios que exigem a articulação lesionada. */
export function fatorCargaPara(fase: FaseReab | undefined): number {
  return { 1: 0.4, 2: 0.5, 3: 0.75, 4: 1 }[fase ?? 4]
}

/** Redução temporária do dia, conforme o semáforo. */
export const FATOR_SEMAFORO: Record<Cor, number> = { verde: 1, amarelo: 0.7, vermelho: 0.5 }

export type Limites = Record<Articulacao, number>

export function limitesDoPerfil(perfil: Perfil, cores: Partial<Record<Articulacao, Cor>> = {}): Limites {
  const limites = { ombro: 4, joelho: 4 } as Limites
  for (const art of ARTICULACOES) {
    if (perfil.lesoes[art]) limites[art] = limiteEstresse(perfil.reab[art], cores[art])
  }
  return limites
}

export const permitido = (ex: Exercicio, limites: Limites): boolean =>
  ARTICULACOES.every((art) => ex.estresse[art] <= limites[art])

/**
 * Ajusta a sessão do dia ao semáforo: troca o que ficou proibido por um substituto
 * seguro do mesmo grupo (ou da reabilitação) e reduz a carga onde precisa.
 * Função pura: devolve uma sessão nova e explica cada mudança em `motivo`.
 */
export function ajustarSessao(
  sessao: SessaoPlano, perfil: Perfil, cores: Partial<Record<Articulacao, Cor>>,
  bike: { idade: number; niveis: number } = { idade: 40, niveis: 8 },
): SessaoPlano {
  const limites = limitesDoPerfil(perfil, cores)
  const usados = new Set(sessao.itens.map((i) => i.exercicioId))
  const itens: ItemPlano[] = []
  const joelhoAlerta = perfil.lesoes.joelho && cores.joelho && cores.joelho !== 'verde'

  for (const item of sessao.itens) {
    const ex = exercicioPorId(item.exercicioId)

    // Bike com joelho no amarelo/vermelho: vira giro leve de recuperação (aquecimento continua aquecimento)
    if (item.bike && joelhoAlerta) {
      const minutos = Math.min(10, Math.round(item.bike.fases.reduce((t, f) => t + f.segundos, 0) / 60))
      const tipo = item.bloco === 'aquecimento' ? 'aquecimento' : 'recuperacao'
      itens.push({
        ...item,
        exercicioId: `bike_${tipo}`,
        bike: montarSessaoBike(tipo, { ...bike, minutos, tetoIntensidade: 0.3 }),
        motivo: item.bloco === 'aquecimento' ? undefined : `Bike trocada por giro leve: joelho no ${cores.joelho} hoje`,
      })
      continue
    }
    const articulacaoAfetada = ARTICULACOES.find((a) => perfil.lesoes[a] && ex.estresse[a] >= 2)

    if (permitido(ex, limites)) {
      if (articulacaoAfetada && cores[articulacaoAfetada] && cores[articulacaoAfetada] !== 'verde') {
        const fator = FATOR_SEMAFORO[cores[articulacaoAfetada]!]
        itens.push({ ...item, fatorSemaforo: fator, motivo: `Carga a ${Math.round(fator * 100)}% hoje: ${articulacaoAfetada} no ${cores[articulacaoAfetada]}` })
      } else {
        itens.push(item)
      }
      continue
    }

    const art = ARTICULACOES.find((a) => ex.estresse[a] > limites[a])!
    const substituto = CATALOGO.find((c) =>
      !usados.has(c.id) && permitido(c, limites) && c.tipo !== 'bike' &&
      (c.grupo === ex.grupo || c.reab?.articulacao === art))

    if (substituto) {
      usados.add(substituto.id)
      const pf = substituto.prescricaoFixa
      itens.push({
        ...item,
        exercicioId: substituto.id,
        series: pf?.series ?? item.series,
        repsMin: pf?.repsMin ?? item.repsMin,
        repsMax: pf?.repsMax ?? item.repsMax,
        segundos: pf?.segundos,
        descanso: pf?.descanso ?? item.descanso,
        motivo: `Trocado (era "${ex.nome}") para poupar o ${art} hoje`,
      })
    }
    // sem substituto seguro: o exercício simplesmente sai da sessão de hoje
  }

  return { ...sessao, itens }
}

// ---------------- Regra das 24 horas e avanço de fase ----------------

const DIA = 24 * 60 * 60 * 1000

/** Precisa perguntar "como ficou depois do treino"? (treino entre 12h e 72h atrás, sem resposta ainda). */
export function treinoPendenteDe24h(treinos: Treino[], checkins: Checkin[], perfil: Perfil, agora = new Date()): Treino | undefined {
  if (!ARTICULACOES.some((a) => perfil.lesoes[a])) return undefined
  const ultimo = [...treinos].sort((a, b) => b.data.localeCompare(a.data))[0]
  if (!ultimo?.id) return undefined
  const horas = (agora.getTime() - new Date(ultimo.data).getTime()) / (60 * 60 * 1000)
  if (horas < 12 || horas > 72) return undefined
  const respondido = checkins.some((c) => c.tipo === '24h' && c.treinoId === ultimo.id)
  return respondido ? undefined : ultimo
}

export interface AvaliacaoFase {
  articulacao: Articulacao
  acao: 'avancar' | 'recuar' | 'manter'
  motivo: string
}

/**
 * Critérios (conservadores) para sugerir mudança de fase:
 * - avançar: ≥ 6 treinos na fase, últimos 3 check-ins com dor ≤ 2 e sem inchaço, sem piora 24h em 14 dias;
 * - recuar: 2 pioras 24h nos últimos 7 dias.
 */
export function avaliarFase(perfil: Perfil, art: Articulacao, treinos: Treino[], checkins: Checkin[], agora = new Date()): AvaliacaoFase {
  const fase = perfil.reab[art] ?? 4
  const desde = perfil.reabDesde?.[art] ?? perfil.criadoEm
  const pioras = (dias: number) =>
    checkins.filter((c) => c.tipo === '24h' && c.piorou?.[art] && agora.getTime() - new Date(c.data).getTime() <= dias * DIA).length

  if (pioras(7) >= 2 && fase > 1) {
    return { articulacao: art, acao: 'recuar', motivo: `O ${art} piorou depois de 2 treinos nesta semana. Melhor voltar uma fase.` }
  }

  const treinosNaFase = treinos.filter((t) => t.data >= desde).length
  const ultimosPre = checkins.filter((c) => c.tipo === 'pre' && c.dor[art] !== undefined)
    .sort((a, b) => b.data.localeCompare(a.data)).slice(0, 3)
  const doresBaixas = ultimosPre.length === 3 && ultimosPre.every((c) => (c.dor[art] ?? 0) <= 2 && !c.inchaco[art])

  if (fase < 4 && treinosNaFase >= 6 && doresBaixas && pioras(14) === 0) {
    return { articulacao: art, acao: 'avancar', motivo: `${treinosNaFase} treinos na fase ${fase}, dor baixa e sem piora. Pronto para avançar (de preferência com o OK do fisio).` }
  }

  const faltam = Math.max(0, 6 - treinosNaFase)
  return {
    articulacao: art, acao: 'manter',
    motivo: faltam > 0 ? `Faltam ${faltam} treino(s) nesta fase antes de avaliar o avanço.` : 'Aguardando 3 check-ins seguidos com dor ≤ 2 e sem inchaço.',
  }
}

export const NOME_FASE: Record<FaseReab, string> = {
  1: 'Fase 1 — Proteção e isometria',
  2: 'Fase 2 — Amplitude controlada',
  3: 'Fase 3 — Fortalecimento',
  4: 'Fase 4 — Integração total',
}
