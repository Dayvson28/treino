import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { db } from '../data/db'
import { lerConfig } from '../data/repositorio'
import { exercicioPorId } from '../domain/catalogo'
import { idadeDe } from '../domain/carga'
import { ARTICULACOES, NOME_FASE } from '../domain/semaforoDor'
import { Carregando, Topo } from '../ui/comum'
import { dataCurta, NOME_LADO, NOME_OBJETIVO } from '../ui/formato'
import { evolucaoCarga, GraficoDor } from './graficos'

/** Relatório limpo para levar ao médico/fisioterapeuta (imprimir ou salvar como PDF). */
export function Relatorio() {
  const id = Number(useParams().id)
  const [dias, setDias] = useState(30)
  const [notas, setNotas] = useState('')

  const dados = useLiveQuery(async () => ({
    perfil: await db.perfis.get(id),
    treinos: await db.treinos.where('perfilId').equals(id).toArray(),
    checkins: await db.checkins.where('perfilId').equals(id).toArray(),
    config: await lerConfig(),
  }), [id])

  if (!dados?.perfil) return <Carregando />
  const { perfil, config } = dados
  const desde = new Date(Date.now() - dias * 864e5).toISOString()
  const treinos = dados.treinos.filter((t) => t.data >= desde)
  const checkins = dados.checkins.filter((c) => c.data >= desde)
  const pre = checkins.filter((c) => c.tipo === 'pre')
  const pioras = checkins.filter((c) => c.tipo === '24h' && Object.values(c.piorou ?? {}).some(Boolean))
  const lesionadas = ARTICULACOES.filter((a) => perfil.lesoes[a])
  const media = (art: (typeof ARTICULACOES)[number], lista: typeof pre) => {
    const v = lista.map((c) => c.dor[art]).filter((x): x is number => x !== undefined)
    return v.length ? (v.reduce((s, x) => s + x, 0) / v.length).toFixed(1) : '—'
  }
  const metade = Math.floor(pre.length / 2)
  const ordenadosPre = [...pre].sort((a, b) => a.data.localeCompare(b.data))

  // exercícios mais frequentes no período
  const contagem = new Map<string, number>()
  treinos.forEach((t) => t.itens.forEach((i) => i.series.length && contagem.set(i.exercicioId, (contagem.get(i.exercicioId) ?? 0) + 1)))
  const principais = [...contagem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([e]) => e)
  const doeuEm = new Map<string, number>()
  treinos.forEach((t) => t.itens.forEach((i) => i.doeu?.length && doeuEm.set(i.exercicioId, (doeuEm.get(i.exercicioId) ?? 0) + 1)))

  return (
    <>
      <div className="nao-imprimir">
        <Topo titulo="Relatório" />
        <div className="chips" style={{ marginBottom: 10 }}>
          {[30, 60, 90].map((d) => <button key={d} className={`chip ${dias === d ? 'ativo' : ''}`} onClick={() => setDias(d)}>Últimos {d} dias</button>)}
        </div>
        <label className="campo">Observações para o profissional (sai no relatório)
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ex.: sinto estalo ao subir escada; dor maior à noite…" />
        </label>
        <button className="botao primario grande" onClick={() => window.print()} style={{ marginBottom: 16 }}>🖨️ Imprimir / Salvar PDF</button>
      </div>

      <article className="relatorio">
        <h1>Relatório de treino e reabilitação</h1>
        <p>
          <strong>{perfil.nome}</strong> · {idadeDe(perfil)} anos · {perfil.pesoKg} kg · {perfil.alturaCm} cm<br />
          Objetivo: {NOME_OBJETIVO[perfil.objetivo]} · Período: {dataCurta(desde)} a {dataCurta(new Date().toISOString())} ({dias} dias)<br />
          Equipamento: estação de musculação 65 kg + bicicleta ergométrica (em casa)
        </p>

        <div className="secao">
          <h2>Resumo</h2>
          <table className="tabela">
            <tbody>
              <tr><td>Treinos realizados</td><td><strong>{treinos.length}</strong> (meta: {perfil.diasSemana}/semana)</td></tr>
              <tr><td>Tempo total</td><td>{treinos.reduce((s, t) => s + t.duracaoMin, 0)} min</td></tr>
              <tr><td>Exercícios com relato de dor durante a execução</td><td>{[...doeuEm.entries()].map(([e, n]) => `${exercicioPorId(e).nome} (${n}x)`).join(', ') || 'nenhum'}</td></tr>
              <tr><td>Pioras relatadas 24 h após o treino</td><td>{pioras.length}</td></tr>
            </tbody>
          </table>
        </div>

        {lesionadas.length > 0 && (
          <div className="secao">
            <h2>Articulações acompanhadas</h2>
            <table className="tabela">
              <thead><tr><th>Articulação</th><th>Fase atual</th><th>Dor média (início)</th><th>Dor média (fim)</th><th>Check-ins</th></tr></thead>
              <tbody>
                {lesionadas.map((a) => (
                  <tr key={a}>
                    <td style={{ textTransform: 'capitalize' }}>{a} {NOME_LADO[perfil.lesoes[a]!]}</td>
                    <td>{NOME_FASE[perfil.reab[a] ?? 4]}</td>
                    <td>{media(a, ordenadosPre.slice(0, Math.max(1, metade)))}</td>
                    <td>{media(a, ordenadosPre.slice(metade))}</td>
                    <td>{pre.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="pequeno">Dor relatada pelo próprio usuário antes de cada treino, em repouso, escala 0–10.</p>
            <GraficoDor checkins={pre} claro />
          </div>
        )}

        <div className="secao">
          <h2>Exercícios e evolução de carga</h2>
          <table className="tabela">
            <thead><tr><th>Exercício</th><th>Vezes</th><th>Primeiro registro</th><th>Último registro</th></tr></thead>
            <tbody>
              {principais.map((e) => {
                const ev = evolucaoCarga(treinos, e, config.placasKg)
                const fmt = (x?: { kg: number; reps: number; segundos: number }) => {
                  if (!x) return '—'
                  if (x.kg) return `${x.kg} kg × ${x.reps}`
                  if (x.reps) return `${x.reps} reps`
                  return x.segundos >= 120 ? `${Math.round(x.segundos / 60)} min` : `${x.segundos} s`
                }
                return <tr key={e}><td>{exercicioPorId(e).nome}</td><td>{contagem.get(e)}</td><td>{fmt(ev[0])}</td><td>{fmt(ev.at(-1))}</td></tr>
              })}
              {principais.length === 0 && <tr><td colSpan={4}>Sem treinos no período.</td></tr>}
            </tbody>
          </table>
        </div>

        {notas.trim() && (
          <div className="secao">
            <h2>Observações do paciente</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{notas}</p>
          </div>
        )}

        <div className="secao">
          <h2>Critérios usados pelo app</h2>
          <p className="pequeno">
            Semáforo da dor: 0–2 treino normal; 3–4 carga reduzida (70%) e exercícios de baixa exigência articular; ≥5 ou inchaço apenas isometria e bike leve.
            Regra das 24 h: se a dor piorar no dia seguinte, os exercícios que exigem a articulação recuam um nível de carga.
            Avanço de fase sugerido após ≥6 treinos na fase, 3 check-ins seguidos com dor ≤2 sem inchaço e nenhuma piora em 14 dias.
          </p>
          <p className="pequeno">Registro gerado pelo usuário em aplicativo educativo; não constitui prescrição. Ajustes devem seguir a orientação do profissional responsável.</p>
        </div>
      </article>
    </>
  )
}
