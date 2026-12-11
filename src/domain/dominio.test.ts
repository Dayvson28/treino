import { describe, expect, it } from 'vitest'
import { CATALOGO, exercicioPorId } from './catalogo'
import { kgDePlacas, placasParaKg } from './carga'
import { fcMaxima, montarSessaoBike, duracaoBike } from './bike'
import { ajustarSessao, avaliarFase, corDaDor, limiteEstresse, treinoPendenteDe24h } from './semaforoDor'
import { gerarPlano, divisaoSemanal } from './motorPlano'
import { atualizarEstado } from './progressao'
import { medalhas, percentualMeta, sequenciaSemanas } from './constancia'
import { montarFila } from './fila'
import type { Checkin, ItemPlano, Perfil, Treino } from './tipos'

const AGORA = new Date('2026-12-11T10:00:00')

const perfil = (mudancas: Partial<Perfil> = {}): Perfil => ({
  id: 1, nome: 'Teste', avatar: '🙂', cor: '#f60', anoNascimento: 1986, sexo: 'M', pesoKg: 80, alturaCm: 175,
  nivel: 'intermediario', objetivo: 'hipertrofia', diasSemana: 3, minutosSessao: 45,
  lesoes: {}, reab: {}, reabDesde: {}, criadoEm: '2026-11-01T00:00:00.000Z', ...mudancas,
})

const comLesao = perfil({ lesoes: { ombro: 'direito', joelho: 'direito' }, reab: { ombro: 1, joelho: 1 } })

const todosIds = (p: ReturnType<typeof gerarPlano>) => p.sessoes.flatMap((s) => s.itens.map((i) => i.exercicioId))

describe('catálogo', () => {
  it('tem ids únicos e animação válida', () => {
    const ids = CATALOGO.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const ex of CATALOGO) {
      expect(ex.passos.length).toBeGreaterThan(1)
      expect(ex.animacao.a).toBeDefined()
    }
  })
  it('todo exercício da estação tem coeficiente de carga', () => {
    CATALOGO.filter((e) => e.equipamento === 'estacao').forEach((e) => expect(e.coefCarga).toBeGreaterThan(0))
  })
})

describe('carga em placas', () => {
  const torre = Array(13).fill(5)
  it('converte placas ↔ kg', () => {
    expect(kgDePlacas(torre, 4)).toBe(20)
    expect(placasParaKg(torre, 22)).toBe(4)
    expect(placasParaKg(torre, 0)).toBe(1)
    expect(placasParaKg(torre, 999)).toBe(13)
  })
})

describe('bike', () => {
  it('FC máxima pela fórmula de Tanaka', () => expect(fcMaxima(40)).toBe(180))
  it('intervalado alterna tiros e recuperação e respeita o teto', () => {
    const s = montarSessaoBike('intervalado', { idade: 40, niveis: 8, minutos: 20, tetoIntensidade: 0.5 })
    expect(s.fases.some((f) => f.rotulo.startsWith('Tiro'))).toBe(true)
    expect(Math.max(...s.fases.map((f) => f.nivel))).toBeLessThanOrEqual(4)
    expect(duracaoBike(s)).toBeGreaterThan(10 * 60)
  })
})

describe('semáforo da dor', () => {
  it('classifica a dor', () => {
    expect(corDaDor(2)).toBe('verde')
    expect(corDaDor(3)).toBe('amarelo')
    expect(corDaDor(5)).toBe('vermelho')
    expect(corDaDor(0, true)).toBe('vermelho')
  })
  it('vermelho limita a isometria; amarelo no máximo 2', () => {
    expect(limiteEstresse(4, 'vermelho')).toBe(1)
    expect(limiteEstresse(4, 'amarelo')).toBe(2)
    expect(limiteEstresse(1, 'verde')).toBe(1)
    expect(limiteEstresse(undefined)).toBe(4)
  })
  it('joelho no vermelho tira tudo que exige o joelho e troca a bike forte por giro leve', () => {
    const p = perfil({ lesoes: { joelho: 'direito' }, reab: { joelho: 4 }, objetivo: 'condicionamento', diasSemana: 5 })
    const plano = gerarPlano(p, { niveisBike: 8, agora: AGORA })
    for (const sessao of plano.sessoes) {
      const ajustada = ajustarSessao(sessao, p, { joelho: 'vermelho' }, { idade: 40, niveis: 8 })
      for (const item of ajustada.itens) {
        expect(exercicioPorId(item.exercicioId).estresse.joelho).toBeLessThanOrEqual(1)
      }
      expect(ajustada.itens.some((i) => i.exercicioId === 'bike_intervalado')).toBe(false)
    }
  })
  it('amarelo reduz a carga e explica o motivo', () => {
    const p = perfil({ lesoes: { ombro: 'direito' }, reab: { ombro: 4 } })
    const plano = gerarPlano(p, { niveisBike: 8, agora: AGORA })
    const ajustada = ajustarSessao(plano.sessoes[0], p, { ombro: 'amarelo' })
    const reduzidos = ajustada.itens.filter((i) => i.fatorSemaforo === 0.7)
    expect(reduzidos.length).toBeGreaterThan(0)
    expect(reduzidos.every((i) => i.motivo)).toBe(true)
  })
})

describe('motor do plano', () => {
  it('divisão conforme dias', () => {
    expect(divisaoSemanal(3).modelos).toEqual(['fullA', 'fullB'])
    expect(divisaoSemanal(4).modelos).toHaveLength(4)
  })
  it('é determinístico', () => {
    expect(gerarPlano(perfil(), { niveisBike: 8, agora: AGORA })).toEqual(gerarPlano(perfil(), { niveisBike: 8, agora: AGORA }))
  })
  it('sem lesão usa a estação e não repete exercício na mesma sessão', () => {
    const plano = gerarPlano(perfil(), { niveisBike: 8, agora: AGORA })
    for (const s of plano.sessoes) {
      const ids = s.itens.map((i) => i.exercicioId)
      expect(new Set(ids).size).toBe(ids.length)
      expect(ids.some((id) => exercicioPorId(id).equipamento === 'estacao')).toBe(true)
    }
  })
  it('fase 1 no ombro e joelho: só exercícios seguros + bloco de reabilitação', () => {
    const plano = gerarPlano(comLesao, { niveisBike: 8, agora: AGORA })
    for (const id of todosIds(plano)) {
      const ex = exercicioPorId(id)
      expect(ex.estresse.ombro).toBeLessThanOrEqual(1)
      expect(ex.estresse.joelho).toBeLessThanOrEqual(1)
    }
    expect(plano.sessoes.every((s) => s.itens.some((i) => i.bloco === 'reabilitacao'))).toBe(true)
  })
  it('fase 3 libera fortalecimento com carga reduzida', () => {
    const p = perfil({ lesoes: { ombro: 'direito' }, reab: { ombro: 3 } })
    const plano = gerarPlano(p, { niveisBike: 8, agora: AGORA })
    const itensOmbro = plano.sessoes.flatMap((s) => s.itens).filter((i) => exercicioPorId(i.exercicioId).estresse.ombro >= 2)
    expect(itensOmbro.length).toBeGreaterThan(0)
    expect(itensOmbro.filter((i) => i.bloco === 'principal').every((i) => i.fatorCarga === 0.75)).toBe(true)
  })
  it('emagrecer inclui cardio na bike no final', () => {
    const plano = gerarPlano(perfil({ objetivo: 'emagrecer' }), { niveisBike: 8, agora: AGORA })
    expect(plano.sessoes.every((s) => s.itens.at(-1)?.bloco === 'cardio')).toBe(true)
  })
})

describe('progressão (dupla progressão)', () => {
  const ex = exercicioPorId('supino_maquina')
  const item: ItemPlano = { exercicioId: ex.id, series: 3, repsMin: 8, repsMax: 12, descanso: 90, bloco: 'principal' }
  const p = perfil()
  const base = { perfilId: 1, exercicioId: ex.id, placas: 5, repsAlvo: 12, sucessosSeguidos: 0, atualizadoEm: '' }

  it('sobe repetições antes de subir carga', () => {
    const r = atualizarEstado(ex, item, { exercicioId: ex.id, series: Array(3).fill({ reps: 8, placas: 5 }), esforco: 'ok' }, { ...base, repsAlvo: 8 }, p, 13)
    expect(r?.estado.repsAlvo).toBe(9)
    expect(r?.estado.placas).toBe(5)
  })
  it('no topo da faixa sobe 1 placa e volta ao início', () => {
    const r = atualizarEstado(ex, item, { exercicioId: ex.id, series: Array(3).fill({ reps: 12, placas: 5 }), esforco: 'ok' }, base, p, 13)
    expect(r?.estado.placas).toBe(6)
    expect(r?.estado.repsAlvo).toBe(8)
  })
  it('com articulação lesionada precisa de 2 treinos no topo', () => {
    const pl = perfil({ lesoes: { ombro: 'direito' }, reab: { ombro: 4 } })
    const feito = { exercicioId: ex.id, series: Array(3).fill({ reps: 12, placas: 5 }), esforco: 'ok' as const }
    const r1 = atualizarEstado(ex, item, feito, base, pl, 13)!
    expect(r1.estado.placas).toBe(5)
    const r2 = atualizarEstado(ex, item, feito, r1.estado, pl, 13)!
    expect(r2.estado.placas).toBe(6)
  })
  it('se doeu, desce 1 placa na hora', () => {
    const r = atualizarEstado(ex, item, { exercicioId: ex.id, series: Array(3).fill({ reps: 12, placas: 5 }), doeu: ['ombro'] }, base, p, 13)
    expect(r?.estado.placas).toBe(4)
  })
  it('isometria progride tempo', () => {
    const iso = exercicioPorId('prancha')
    const it2: ItemPlano = { exercicioId: iso.id, series: 3, repsMin: 0, repsMax: 0, segundos: 25, descanso: 45, bloco: 'principal' }
    const r = atualizarEstado(iso, it2, { exercicioId: iso.id, series: Array(3).fill({ segundos: 25 }), esforco: 'ok' }, undefined, p, 13)
    expect(r?.estado.segundosAlvo).toBe(30)
  })
})

describe('regra das 24 h e fases', () => {
  const treino = (dias: number, id = dias): Treino => ({
    id, perfilId: 1, data: new Date(AGORA.getTime() - dias * 864e5).toISOString(), sessaoNome: 'x', itens: [], duracaoMin: 40, emDupla: false, semaforo: {},
  })
  it('pergunta como ficou entre 12 h e 72 h depois', () => {
    expect(treinoPendenteDe24h([treino(1)], [], comLesao, AGORA)?.id).toBe(1)
    expect(treinoPendenteDe24h([treino(0.2)], [], comLesao, AGORA)).toBeUndefined()
    expect(treinoPendenteDe24h([treino(1)], [{ perfilId: 1, data: '', tipo: '24h', dor: {}, inchaco: {}, treinoId: 1 }], comLesao, AGORA)).toBeUndefined()
    expect(treinoPendenteDe24h([treino(1)], [], perfil(), AGORA)).toBeUndefined()
  })
  it('sugere avançar com 6 treinos e dor baixa; recuar com 2 pioras', () => {
    const treinos = [1, 2, 4, 6, 8, 9].map((d) => treino(d))
    const pre = (d: number, dor: number): Checkin => ({ perfilId: 1, data: new Date(AGORA.getTime() - d * 864e5).toISOString(), tipo: 'pre', dor: { joelho: dor }, inchaco: {} })
    expect(avaliarFase(comLesao, 'joelho', treinos, [pre(1, 1), pre(2, 2), pre(4, 0)], AGORA).acao).toBe('avancar')
    expect(avaliarFase(comLesao, 'joelho', treinos, [pre(1, 4), pre(2, 2), pre(4, 0)], AGORA).acao).toBe('manter')
    const piora = (d: number): Checkin => ({ perfilId: 1, data: new Date(AGORA.getTime() - d * 864e5).toISOString(), tipo: '24h', dor: {}, inchaco: {}, piorou: { joelho: true } })
    const fase2 = { ...comLesao, reab: { joelho: 2 as const } }
    expect(avaliarFase(fase2, 'joelho', treinos, [piora(1), piora(3)], AGORA).acao).toBe('recuar')
  })
})

describe('constância e dupla', () => {
  const t = (iso: string, emDupla = false): Treino => ({ perfilId: 1, data: iso, sessaoNome: '', itens: [], duracaoMin: 30, emDupla, semaforo: {} })
  const treinos = [
    t('2026-12-08T10:00:00'), t('2026-12-09T10:00:00'), t('2026-12-10T10:00:00'), // semana atual (seg 07/12)
    t('2026-12-01T10:00:00'), t('2026-12-02T10:00:00'), t('2026-12-04T10:00:00'),
    t('2026-11-24T10:00:00'),
  ]
  it('sequência de semanas e % da meta', () => {
    expect(sequenciaSemanas(treinos, 3, AGORA)).toBe(2)
    expect(percentualMeta(treinos, 3, 4, AGORA)).toBe(58) // (3+3+1+0)/12
  })
  it('medalhas', () => {
    const m = medalhas(treinos, [], 3, AGORA)
    expect(m.find((x) => x.id === 'primeiro')?.conquistada).toBe(true)
    expect(m.find((x) => x.id === 't10')?.conquistada).toBe(false)
  })
  it('fila em dupla intercala as séries', () => {
    const item = (series: number): ItemPlano => ({ exercicioId: 'x', series, repsMin: 8, repsMax: 12, descanso: 60, bloco: 'principal' })
    const fila = montarFila([[item(2)], [item(2)]])
    expect(fila.map((p) => p.participante)).toEqual([0, 1, 0, 1])
  })
})
