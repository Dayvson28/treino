import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db } from '../data/db'
import { lerConfig, planoAtual, proximaSessaoIdx, regenerarPlano } from '../data/repositorio'
import { exercicioPorId } from '../domain/catalogo'
import { duracaoBike } from '../domain/bike'
import type { ItemPlano } from '../domain/tipos'
import { Boneco } from '../ui/Boneco'
import { alvoDoDia, textoCarga } from '../ui/carga'
import { Carregando, Topo } from '../ui/comum'
import { minutos } from '../ui/formato'

const NOME_BLOCO: Record<ItemPlano['bloco'], string> = {
  aquecimento: '🔥 Aquecimento', reabilitacao: '🩹 Reabilitação', principal: '🏋️ Principal', cardio: '🚴 Cardio',
}

export function PlanoView() {
  const id = Number(useParams().id)
  const [aba, setAba] = useState<number | null>(null)

  const dados = useLiveQuery(async () => {
    const perfil = await db.perfis.get(id)
    const plano = await planoAtual(id)
    const estados = await db.estados.where('perfilId').equals(id).toArray()
    const config = await lerConfig()
    const idx = plano ? await proximaSessaoIdx(plano) : 0
    return { perfil, plano, estados, config, idx }
  }, [id])

  if (!dados?.perfil || !dados.plano) return <Carregando />
  const { perfil, plano, estados, config, idx } = dados
  const atual = aba ?? idx
  const sessao = plano.sessoes[atual]

  return (
    <>
      <Topo titulo={`Plano de ${perfil.nome}`} />
      <p>{plano.divisao}</p>
      <div className="chips" style={{ marginBottom: 14 }}>
        {plano.sessoes.map((_, i) => (
          <button key={i} className={`chip ${i === atual ? 'ativo' : ''}`} onClick={() => setAba(i)}>
            {i === idx ? '▶ ' : ''}Treino {i + 1}
          </button>
        ))}
      </div>

      <div className="cartao">
        <h2>{sessao.nome}</h2>
        <p>{sessao.foco}</p>
        {sessao.itens.map((item, i) => {
          const ex = exercicioPorId(item.exercicioId)
          const alvo = alvoDoDia(ex, item, perfil, estados.find((e) => e.exercicioId === ex.id), config.placasKg)
          const novoBloco = i === 0 || sessao.itens[i - 1].bloco !== item.bloco
          return (
            <div key={item.exercicioId}>
              {novoBloco && <div className="bloco-titulo">{NOME_BLOCO[item.bloco]}</div>}
              <Link to={`/exercicio/${ex.id}`} className="item-ex">
                <div className="miniatura"><Boneco animacao={ex.animacao} tamanho={64} animar={false} cor={perfil.cor} /></div>
                <div className="info">
                  <div className="nome">{ex.nome}</div>
                  <div className="mudo pequeno">
                    {item.bike
                      ? `${minutos(duracaoBike(item.bike))} · FC ${item.bike.fcAlvo[0]}–${item.bike.fcAlvo[1]} bpm`
                      : ex.tipo === 'isometria'
                        ? `${item.series} × ${alvo.segundos}s · descanso ${item.descanso}s`
                        : `${item.series} × ${item.repsMin === item.repsMax ? item.repsMin : `${item.repsMin}–${item.repsMax}`} reps · descanso ${item.descanso}s`}
                  </div>
                  {alvo.placas && <div className="pequeno" style={{ color: 'var(--destaque-2)' }}>Carga: {textoCarga(alvo.placas, config.placasKg)}</div>}
                  {item.motivo && <div className="motivo">{item.motivo}</div>}
                </div>
                <span className="mudo">›</span>
              </Link>
            </div>
          )
        })}
      </div>

      <div className="cartao">
        <h3>Observações</h3>
        <ul className="mudo pequeno" style={{ paddingLeft: 18 }}>
          {plano.observacoes.map((o) => <li key={o} style={{ marginBottom: 6 }}>{o}</li>)}
        </ul>
      </div>

      <button className="botao cheio" onClick={async () => { await regenerarPlano(id); setAba(null) }}>🔄 Gerar o plano de novo</button>
      <p className="pequeno centro" style={{ marginTop: 8 }}>As cargas que você já conquistou são mantidas.</p>
    </>
  )
}
