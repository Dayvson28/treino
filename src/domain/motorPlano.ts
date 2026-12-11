import { CATALOGO, exercicioPorId } from './catalogo'
import { montarSessaoBike } from './bike'
import { idadeDe } from './carga'
import { ARTICULACOES, fatorCargaPara, limitesDoPerfil, permitido, type Limites } from './semaforoDor'
import type { Exercicio, Grupo, ItemPlano, Objetivo, Perfil, Plano, SessaoPlano } from './tipos'

// --------------------------------------------------------------------------------
// Motor de regras: perfil + catálogo → plano semanal. É uma função PURA:
// o mesmo perfil sempre gera o mesmo plano (fácil de testar e de explicar).
// --------------------------------------------------------------------------------

interface Prescricao { series: number; repsMin: number; repsMax: number; descanso: number }

const PRESCRICAO_POR_OBJETIVO: Record<Objetivo, Prescricao> = {
  forca: { series: 3, repsMin: 5, repsMax: 8, descanso: 120 },
  hipertrofia: { series: 3, repsMin: 8, repsMax: 12, descanso: 90 },
  emagrecer: { series: 3, repsMin: 12, repsMax: 15, descanso: 45 },
  condicionamento: { series: 3, repsMin: 12, repsMax: 15, descanso: 40 },
  saude: { series: 2, repsMin: 10, repsMax: 12, descanso: 60 },
  reabilitacao: { series: 2, repsMin: 12, repsMax: 15, descanso: 60 },
}

export function prescricaoBase(perfil: Perfil): Prescricao {
  const p = { ...PRESCRICAO_POR_OBJETIVO[perfil.objetivo] }
  if (perfil.nivel === 'iniciante') {
    p.series = Math.max(2, p.series - (perfil.objetivo === 'saude' ? 0 : 1))
    if (perfil.objetivo === 'forca') { p.repsMin = 8; p.repsMax = 10 } // força com técnica primeiro
  }
  if (perfil.nivel === 'avancado') p.series += 1
  if (idadeDe(perfil) >= 60) { p.repsMin = Math.max(p.repsMin, 10); p.repsMax = Math.max(p.repsMax, 12); p.descanso += 15 }
  return p
}

// Modelos de sessão: cada "vaga" é um grupo muscular; o motor escolhe o exercício.
const MODELOS: Record<string, { nome: string; foco: string; vagas: Grupo[] }> = {
  fullA: { nome: 'Corpo todo A', foco: 'Pernas, empurrar e puxar', vagas: ['quadriceps', 'costas', 'peito', 'posterior', 'manguito', 'gluteo', 'core', 'biceps'] },
  fullB: { nome: 'Corpo todo B', foco: 'Pernas, puxar e ombros', vagas: ['gluteo', 'peito', 'costas', 'quadriceps', 'ombro', 'triceps', 'core', 'panturrilha'] },
  superior: { nome: 'Superior', foco: 'Peito, costas, ombros e braços', vagas: ['peito', 'costas', 'ombro', 'costas', 'manguito', 'biceps', 'triceps', 'core'] },
  inferior: { nome: 'Inferior', foco: 'Pernas, glúteos e abdômen', vagas: ['quadriceps', 'posterior', 'gluteo', 'quadriceps', 'core', 'panturrilha', 'posterior'] },
  condicionamento: { nome: 'Condicionamento', foco: 'Bike + circuito leve', vagas: ['gluteo', 'core', 'costas', 'quadriceps', 'manguito'] },
}

export function divisaoSemanal(dias: number): { nome: string; modelos: string[] } {
  if (dias <= 3) return { nome: `Corpo todo (${dias}x/semana, alternando A e B)`, modelos: ['fullA', 'fullB'] }
  if (dias === 4) return { nome: 'Superior / Inferior (4x/semana)', modelos: ['superior', 'inferior', 'superior', 'inferior'] }
  if (dias === 5) return { nome: 'Superior / Inferior + Condicionamento (5x/semana)', modelos: ['superior', 'inferior', 'condicionamento', 'superior', 'inferior'] }
  return { nome: 'Superior / Inferior + Condicionamento (6x/semana)', modelos: ['superior', 'inferior', 'condicionamento', 'superior', 'inferior', 'condicionamento'] }
}

/** Quantos exercícios principais cabem no tempo disponível. */
export function quantidadePrincipais(minutos: number, temReab: boolean): number {
  const base = minutos <= 25 ? 3 : minutos <= 35 ? 4 : minutos <= 45 ? 5 : minutos <= 60 ? 6 : 7
  return Math.max(3, base - (temReab ? 1 : 0))
}

/** Ordem de preferência: estação primeiro (dá para progredir carga), depois peso do corpo. */
const preferencia = (ex: Exercicio) => (ex.equipamento === 'estacao' ? 0 : 1)

function escolherExercicio(grupo: Grupo, limites: Limites, usados: Set<string>, variante: number): Exercicio | undefined {
  const candidatos = CATALOGO
    .filter((e) => e.grupo === grupo && e.tipo !== 'bike' && !usados.has(e.id) && permitido(e, limites))
    .sort((a, b) => preferencia(a) - preferencia(b))
  if (candidatos.length === 0) return undefined
  // a variante faz o Treino A e o Treino B escolherem exercícios diferentes quando há opção
  const daMesmaPreferencia = candidatos.filter((c) => preferencia(c) === preferencia(candidatos[0]))
  return daMesmaPreferencia[variante % daMesmaPreferencia.length]
}

function itemDe(ex: Exercicio, base: Prescricao, perfil: Perfil, bloco: ItemPlano['bloco']): ItemPlano {
  const fixa = ex.prescricaoFixa
  const item: ItemPlano = {
    exercicioId: ex.id,
    series: fixa?.series ?? base.series,
    repsMin: fixa?.repsMin ?? base.repsMin,
    repsMax: fixa?.repsMax ?? base.repsMax,
    segundos: fixa?.segundos,
    descanso: fixa?.descanso ?? base.descanso,
    bloco,
  }
  // exige a articulação lesionada? → mais repetições, menos carga, até a fase 4
  const art = ARTICULACOES.find((a) => perfil.lesoes[a] && ex.estresse[a] >= 2)
  if (art && !fixa) {
    const fator = fatorCargaPara(perfil.reab[art])
    if (fator < 1) {
      item.repsMin = Math.max(item.repsMin, 12)
      item.repsMax = Math.max(item.repsMax, 15)
      item.fatorCarga = fator
      item.motivo = `Carga a ${Math.round(fator * 100)}% para proteger o ${art} (fase ${perfil.reab[art]})`
    }
  }
  return item
}

export interface OpcoesPlano { niveisBike: number; agora?: Date }

export function gerarPlano(perfil: Perfil, opcoes: OpcoesPlano): Plano {
  if (!perfil.id) throw new Error('Perfil precisa estar salvo para gerar plano')
  const idade = idadeDe(perfil, opcoes.agora)
  const limites = limitesDoPerfil(perfil)
  const base = prescricaoBase(perfil)
  const lesionadas = ARTICULACOES.filter((a) => perfil.lesoes[a])
  const reabJoelho = perfil.lesoes.joelho && (perfil.reab.joelho ?? 4) < 4
  const tetoBike = reabJoelho ? 0.5 : 1
  const divisao = divisaoSemanal(perfil.diasSemana)
  const modelosUnicos = [...new Set(divisao.modelos)]
  const contagem: Record<string, number> = {}

  const sessoes: SessaoPlano[] = divisao.modelos.map((chave, indice) => {
    const modelo = MODELOS[chave]
    const variante = (contagem[chave] = (contagem[chave] ?? -1) + 1)
    const sufixo = modelosUnicos.length < divisao.modelos.length && divisao.modelos.filter((m) => m === chave).length > 1
      ? ` ${String.fromCharCode(65 + variante)}` : ''
    const usados = new Set<string>()
    const itens: ItemPlano[] = []

    // 1) aquecimento na bike
    itens.push({
      exercicioId: 'bike_aquecimento', series: 1, repsMin: 0, repsMax: 0, descanso: 0, bloco: 'aquecimento',
      bike: montarSessaoBike('aquecimento', { idade, niveis: opcoes.niveisBike, minutos: 5, tetoIntensidade: tetoBike }),
    })

    // 2) bloco de reabilitação (trilha da fase atual de cada articulação lesionada)
    for (const art of lesionadas) {
      const fase = perfil.reab[art] ?? 4
      const daTrilha = CATALOGO.filter((e) => e.reab?.articulacao === art && e.reab.fases.includes(fase) && e.tipo !== 'bike' && permitido(e, limites))
      // com as duas articulações em reabilitação, 2 de cada para o treino não ficar longo demais
      const quantos = lesionadas.length > 1 ? 2 : fase <= 2 ? 3 : 2
      for (let i = 0; i < Math.min(quantos, daTrilha.length); i++) {
        const ex = daTrilha[(i + indice) % daTrilha.length]
        if (usados.has(ex.id)) continue
        usados.add(ex.id)
        itens.push(itemDe(ex, base, perfil, 'reabilitacao'))
      }
    }

    // 3) exercícios principais, vaga por vaga
    const reabFeitos = itens.filter((i) => i.bloco === 'reabilitacao').length
    const alvo = Math.max(3, quantidadePrincipais(perfil.minutosSessao, lesionadas.length > 0) - Math.floor(reabFeitos / 3))
    let principais = 0
    for (const grupo of modelo.vagas) {
      if (principais >= alvo) break
      const ex = escolherExercicio(grupo, limites, usados, variante + indice)
      if (!ex) continue
      usados.add(ex.id)
      itens.push(itemDe(ex, base, perfil, 'principal'))
      principais++
    }

    // 4) cardio final conforme objetivo (ou sessão de condicionamento)
    const querCardio = chave === 'condicionamento' || perfil.objetivo === 'emagrecer' || perfil.objetivo === 'condicionamento'
    if (querCardio) {
      const podeIntervalado = limites.joelho >= 2 && perfil.nivel !== 'iniciante' && idade < 65
      const tipo = chave === 'condicionamento' && podeIntervalado ? 'intervalado' : 'continuo'
      const minutos = chave === 'condicionamento' ? 20 : perfil.minutosSessao >= 45 ? 15 : 10
      itens.push({
        exercicioId: `bike_${tipo}`, series: 1, repsMin: 0, repsMax: 0, descanso: 0, bloco: 'cardio',
        bike: montarSessaoBike(tipo, { idade, niveis: opcoes.niveisBike, minutos, tetoIntensidade: tetoBike }),
      })
    } else if (reabJoelho) {
      itens.push({
        exercicioId: 'bike_recuperacao', series: 1, repsMin: 0, repsMax: 0, descanso: 0, bloco: 'cardio',
        bike: montarSessaoBike('recuperacao', { idade, niveis: opcoes.niveisBike, minutos: 8, tetoIntensidade: tetoBike }),
      })
    }

    return { nome: `Treino ${indice + 1} — ${modelo.nome}${sufixo}`, foco: modelo.foco, itens }
  })

  const observacoes: string[] = []
  if (perfil.lesoes.joelho) observacoes.push('Joelho: dor durante o exercício até 3/10 é aceitável se não piorar no dia seguinte (regra das 24 h).')
  if (perfil.lesoes.ombro) observacoes.push('Ombro: evite levar os braços acima da cabeça com dor; prefira amplitude que não incomode.')
  if (idade >= 60) observacoes.push('Acima de 60 anos: descanso um pouco maior e repetições mais altas para proteger as articulações.')
  observacoes.push('Este plano é educativo e não substitui avaliação médica ou de fisioterapeuta.')

  return {
    perfilId: perfil.id,
    criadoEm: (opcoes.agora ?? new Date()).toISOString(),
    divisao: divisao.nome,
    sessoes,
    observacoes,
  }
}

export const exerciciosDoPlano = (plano: Plano) =>
  [...new Set(plano.sessoes.flatMap((s) => s.itens.map((i) => i.exercicioId)))].map(exercicioPorId)
