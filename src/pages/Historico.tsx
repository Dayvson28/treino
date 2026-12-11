import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { db } from '../data/db'
import { lerConfig } from '../data/repositorio'
import { exercicioPorId } from '../domain/catalogo'
import { ARTICULACOES } from '../domain/semaforoDor'
import { Carregando, Semaforo, Topo } from '../ui/comum'
import { dataLonga } from '../ui/formato'
import { GraficoCarga, GraficoDor, GraficoVolume } from './graficos'

export function Historico() {
  const id = Number(useParams().id)
  const [exercicio, setExercicio] = useState<string>()
  const [aberto, setAberto] = useState<number>()

  const dados = useLiveQuery(async () => ({
    perfil: await db.perfis.get(id),
    treinos: await db.treinos.where('perfilId').equals(id).toArray(),
    checkins: await db.checkins.where('perfilId').equals(id).toArray(),
    config: await lerConfig(),
  }), [id])

  if (!dados?.perfil) return <Carregando />
  const { perfil, treinos, checkins, config } = dados
  const exerciciosFeitos = [...new Set(treinos.flatMap((t) => t.itens.filter((i) => i.series.length && !i.exercicioId.startsWith('bike')).map((i) => i.exercicioId)))]
  const selecionado = exercicio ?? exerciciosFeitos[0]
  const ordenados = [...treinos].sort((a, b) => b.data.localeCompare(a.data))
  const temLesao = ARTICULACOES.some((a) => perfil.lesoes[a])

  return (
    <>
      <Topo titulo={`Histórico — ${perfil.nome}`} />

      {temLesao && (
        <div className="cartao">
          <h2>🚦 Dor antes dos treinos</h2>
          <GraficoDor checkins={checkins} />
        </div>
      )}

      <div className="cartao">
        <h2>📈 Evolução por exercício</h2>
        {exerciciosFeitos.length === 0 ? <p className="pequeno">Faça o primeiro treino para ver a evolução.</p> : (
          <>
            <select value={selecionado} onChange={(e) => setExercicio(e.target.value)} style={{ marginBottom: 10 }}>
              {exerciciosFeitos.map((e) => <option key={e} value={e}>{exercicioPorId(e).nome}</option>)}
            </select>
            <GraficoCarga treinos={treinos} exercicioId={selecionado} placasKg={config.placasKg} />
          </>
        )}
      </div>

      <div className="cartao">
        <h2>🏋️ Volume semanal (kg × repetições)</h2>
        <GraficoVolume treinos={treinos} placasKg={config.placasKg} />
      </div>

      <div className="cartao">
        <h2>🗓️ Treinos ({treinos.length})</h2>
        {ordenados.length === 0 && <p className="pequeno">Nenhum treino ainda.</p>}
        {ordenados.map((t) => (
          <div key={t.id} style={{ borderBottom: '1px solid var(--borda)', padding: '10px 0' }}>
            <button className="linha entre" onClick={() => setAberto(aberto === t.id ? undefined : t.id)}
              style={{ width: '100%', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
              <div>
                <strong style={{ textTransform: 'capitalize' }}>{dataLonga(t.data)}</strong>
                <div className="mudo pequeno">{t.sessaoNome} · {t.duracaoMin} min{t.emDupla ? ' · 👥 dupla' : ''}</div>
              </div>
              <div className="linha">{Object.entries(t.semaforo).map(([a, c]) => <Semaforo key={a} cor={c!} rotulo="" />)}<span>{aberto === t.id ? '▾' : '▸'}</span></div>
            </button>
            {aberto === t.id && (
              <table className="tabela" style={{ marginTop: 8 }}>
                <tbody>
                  {t.itens.map((i) => (
                    <tr key={i.exercicioId}>
                      <td>{exercicioPorId(i.exercicioId).nome}{i.doeu?.length ? ' ⚠️' : ''}</td>
                      <td className="mudo">
                        {i.pulado ? 'pulado' : i.series.map((s) => s.reps !== undefined ? `${s.reps}${s.placas ? `×${s.placas}p` : ''}` : `${s.segundos}s`).join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
