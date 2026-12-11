import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../data/db'
import { aplicarPiora24h, mudarFase, planoAtual, proximaSessaoIdx, salvarCheckin } from '../data/repositorio'
import { exercicioPorId } from '../domain/catalogo'
import { medalhas, percentualMeta, sequenciaSemanas } from '../domain/constancia'
import { ARTICULACOES, avaliarFase, NOME_FASE, treinoPendenteDe24h } from '../domain/semaforoDor'
import type { Articulacao, FaseReab } from '../domain/tipos'
import { Avatar, Carregando, Topo } from '../ui/comum'
import { dataLonga, EMOJI_OBJETIVO, NOME_LADO, NOME_OBJETIVO } from '../ui/formato'

export function Painel() {
  const id = Number(useParams().id)
  const navegar = useNavigate()
  const [escolhendoDupla, setEscolhendoDupla] = useState(false)

  const dados = useLiveQuery(async () => {
    const perfil = await db.perfis.get(id)
    if (!perfil) return null
    const plano = await planoAtual(id)
    const treinos = await db.treinos.where('perfilId').equals(id).toArray()
    const checkins = await db.checkins.where('perfilId').equals(id).toArray()
    const outros = (await db.perfis.toArray()).filter((p) => p.id !== id)
    const idx = plano ? await proximaSessaoIdx(plano) : 0
    return { perfil, plano, treinos, checkins, outros, idx }
  }, [id])

  if (dados === undefined) return <Carregando />
  if (dados === null) return <><Topo titulo="Pessoa não encontrada" voltar="/" /><Link to="/" className="botao">Voltar</Link></>

  const { perfil, plano, treinos, checkins, outros, idx } = dados
  const sessao = plano?.sessoes[idx]
  const pendente = treinoPendenteDe24h(treinos, checkins, perfil)
  const lesionadas = ARTICULACOES.filter((a) => perfil.lesoes[a])
  const minhasMedalhas = medalhas(treinos, checkins, perfil.diasSemana)

  return (
    <>
      <Topo titulo={perfil.nome} voltar="/" acao={<Link to={`/perfil/${id}/editar`} className="botao fantasma">✏️</Link>} />

      <div className="linha" style={{ marginBottom: 14 }}>
        <Avatar emoji={perfil.avatar} cor={perfil.cor} tamanho={64} />
        <div>
          <h2 style={{ margin: 0 }}>{EMOJI_OBJETIVO[perfil.objetivo]} {NOME_OBJETIVO[perfil.objetivo]}</h2>
          <div className="mudo pequeno">{perfil.diasSemana}x por semana · {perfil.minutosSessao} min · {plano?.divisao}</div>
        </div>
      </div>

      {pendente && <Pergunta24h perfilId={id} treinoId={pendente.id!} dataTreino={pendente.data} articulacoes={lesionadas} />}

      {sessao && (
        <div className="cartao destaque">
          <div className="mudo pequeno">PRÓXIMO TREINO</div>
          <h2>{sessao.nome}</h2>
          <p>{sessao.foco} · {sessao.itens.length} exercícios</p>
          <div className="chips" style={{ marginBottom: 14 }}>
            {sessao.itens.map((i) => <span className="tag" key={i.exercicioId}>{exercicioPorId(i.exercicioId).nome}</span>)}
          </div>
          <button className="botao primario grande" onClick={() => navegar(`/treino?p=${id}`)}>▶ Começar treino</button>
          {outros.length > 0 && !escolhendoDupla && (
            <button className="botao cheio" style={{ marginTop: 10 }} onClick={() => setEscolhendoDupla(true)}>👥 Treinar em dupla</button>
          )}
          {escolhendoDupla && (
            <div style={{ marginTop: 12 }}>
              <p className="pequeno">Com quem? Vocês revezam a estação: enquanto um faz a série, o outro descansa.</p>
              <div className="chips">
                {outros.map((o) => (
                  <button key={o.id} className="chip" onClick={() => navegar(`/treino?p=${id},${o.id}`)}>{o.avatar} {o.nome}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {lesionadas.map((art) => (
        <CartaoReab key={art} perfilId={id} art={art} lado={NOME_LADO[perfil.lesoes[art]!]} fase={perfil.reab[art] ?? 1}
          avaliacao={avaliarFase(perfil, art, treinos, checkins)}
          treinosNaFase={treinos.filter((t) => t.data >= (perfil.reabDesde?.[art] ?? perfil.criadoEm)).length} />
      ))}

      <div className="cartao">
        <div className="alvo" style={{ margin: 0 }}>
          <div><div className="valor">{treinos.length}</div><div className="rotulo">treinos</div></div>
          <div><div className="valor">{sequenciaSemanas(treinos, perfil.diasSemana)}</div><div className="rotulo">semanas seguidas</div></div>
          <div><div className="valor">{percentualMeta(treinos, perfil.diasSemana)}%</div><div className="rotulo">da meta (4 sem.)</div></div>
        </div>
      </div>

      <div className="coluna" style={{ marginBottom: 14 }}>
        <Link className="botao cheio" to={`/p/${id}/plano`}>📋 Plano completo da semana</Link>
        <Link className="botao cheio" to={`/p/${id}/historico`}>📈 Histórico e gráficos</Link>
        <Link className="botao cheio" to={`/p/${id}/relatorio`}>🩺 Relatório para o médico / fisio</Link>
      </div>

      <div className="cartao">
        <h2>🎖️ Medalhas</h2>
        <div className="medalhas">
          {minhasMedalhas.map((m) => (
            <div key={m.id} className={`medalha ${m.conquistada ? '' : 'bloqueada'}`} title={m.descricao}>
              <span className="emoji">{m.emoji}</span>{m.nome}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Pergunta24h({ perfilId, treinoId, dataTreino, articulacoes }: { perfilId: number; treinoId: number; dataTreino: string; articulacoes: Articulacao[] }) {
  const [respostas, setRespostas] = useState<Partial<Record<Articulacao, boolean>>>({})
  const [avisos, setAvisos] = useState<string[] | null>(null)
  const completo = articulacoes.every((a) => respostas[a] !== undefined)

  async function enviar() {
    await salvarCheckin({ perfilId, data: new Date().toISOString(), tipo: '24h', dor: {}, inchaco: {}, piorou: respostas, treinoId })
    setAvisos(await aplicarPiora24h(perfilId, treinoId, respostas))
  }

  if (avisos) {
    return (
      <div className="aviso info">
        {avisos.length > 0
          ? <>Anotado. Para proteger a articulação, a carga destes exercícios voltou um nível: <strong>{avisos.join(', ')}</strong>.</>
          : 'Anotado, obrigado! Nenhum ajuste necessário.'}
      </div>
    )
  }

  return (
    <div className="aviso">
      <strong>Regra das 24 h</strong>
      <p style={{ color: 'inherit' }}>Depois do treino de {dataLonga(dataTreino)}, a dor ou o inchaço <strong>piorou</strong> em relação a antes do treino?</p>
      {articulacoes.map((a) => (
        <div key={a} className="linha" style={{ marginBottom: 8 }}>
          <span style={{ width: 70, textTransform: 'capitalize' }}>{a}</span>
          <button className={`chip ${respostas[a] === true ? 'ativo' : ''}`} onClick={() => setRespostas((r) => ({ ...r, [a]: true }))}>Piorou</button>
          <button className={`chip ${respostas[a] === false ? 'ativo' : ''}`} onClick={() => setRespostas((r) => ({ ...r, [a]: false }))}>Igual ou melhor</button>
        </div>
      ))}
      <button className="botao primario" disabled={!completo} onClick={enviar}>Responder</button>
    </div>
  )
}

function CartaoReab({ perfilId, art, lado, fase, avaliacao, treinosNaFase }: {
  perfilId: number; art: Articulacao; lado: string; fase: FaseReab; avaliacao: ReturnType<typeof avaliarFase>; treinosNaFase: number
}) {
  const [confirmar, setConfirmar] = useState<FaseReab | null>(null)
  return (
    <div className="cartao">
      <div className="linha entre">
        <h2 style={{ margin: 0 }}>🩹 {art === 'ombro' ? 'Ombro' : 'Joelho'} {lado}</h2>
        <span className="tag">{treinosNaFase} treino(s) nesta fase</span>
      </div>
      <p style={{ marginTop: 8 }}><strong style={{ color: 'var(--texto)' }}>{NOME_FASE[fase]}</strong></p>
      <div className="barra" style={{ marginBottom: 10 }}><div style={{ width: `${fase * 25}%` }} /></div>
      <p className="pequeno">{avaliacao.motivo}</p>
      {avaliacao.acao === 'avancar' && fase < 4 && <button className="botao primario" onClick={() => setConfirmar((fase + 1) as FaseReab)}>Avançar para a fase {fase + 1}</button>}
      {avaliacao.acao === 'recuar' && fase > 1 && <button className="botao" onClick={() => setConfirmar((fase - 1) as FaseReab)}>Voltar para a fase {fase - 1}</button>}
      {confirmar && (
        <div style={{ marginTop: 10 }}>
          <p className="pequeno">O plano será refeito com os exercícios da {NOME_FASE[confirmar].toLowerCase()}. Confirma?</p>
          <div className="linha">
            <button className="botao primario" onClick={() => mudarFase(perfilId, art, confirmar).then(() => setConfirmar(null))}>Confirmar</button>
            <button className="botao" onClick={() => setConfirmar(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}
