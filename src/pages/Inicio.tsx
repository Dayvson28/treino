import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../data/db'
import { medalhas, percentualMeta, sequenciaSemanas } from '../domain/constancia'
import { Avatar, Carregando } from '../ui/comum'
import { EMOJI_OBJETIVO, NOME_OBJETIVO } from '../ui/formato'

export function Inicio() {
  const dados = useLiveQuery(async () => {
    const perfis = await db.perfis.toArray()
    const treinos = await db.treinos.toArray()
    const checkins = await db.checkins.toArray()
    return perfis.map((p) => {
      const meus = treinos.filter((t) => t.perfilId === p.id)
      const meusCheckins = checkins.filter((c) => c.perfilId === p.id)
      return {
        perfil: p,
        total: meus.length,
        sequencia: sequenciaSemanas(meus, p.diasSemana),
        percentual: percentualMeta(meus, p.diasSemana),
        medalhas: medalhas(meus, meusCheckins, p.diasSemana).filter((m) => m.conquistada).length,
      }
    })
  })

  if (!dados) return <Carregando />

  const ranking = [...dados].sort((a, b) => b.percentual - a.percentual || b.sequencia - a.sequencia)

  return (
    <>
      <header style={{ padding: '22px 0 10px' }}>
        <h1>🏋️ Treino da Família</h1>
        <p>Estação Gallant Elite X · bicicleta ergométrica · em casa</p>
      </header>

      {dados.length === 0 && (
        <div className="cartao destaque">
          <h2>Bem-vindo!</h2>
          <p>
            Cadastre cada pessoa da família com o objetivo dela. O app monta o plano com os aparelhos que vocês têm,
            mostra como fazer cada exercício e ajusta o treino conforme as dores do dia.
          </p>
          <Link to="/perfil/novo" className="botao primario grande">+ Cadastrar a primeira pessoa</Link>
        </div>
      )}

      <div className="grade">
        {dados.map(({ perfil, sequencia, percentual, total }) => (
          <Link key={perfil.id} to={`/p/${perfil.id}`} className="cartao perfil-card">
            <div className="linha">
              <Avatar emoji={perfil.avatar} cor={perfil.cor} />
              <div>
                <strong>{perfil.nome}</strong>
                <div className="mudo pequeno">{EMOJI_OBJETIVO[perfil.objetivo]} {NOME_OBJETIVO[perfil.objetivo]}</div>
              </div>
            </div>
            <div className="barra" title={`${percentual}% da meta (4 semanas)`}><div style={{ width: `${percentual}%`, background: perfil.cor }} /></div>
            <div className="linha entre mudo pequeno">
              <span>{total} treino{total === 1 ? '' : 's'}</span>
              <span>{sequencia > 0 ? `🔥 ${sequencia} sem.` : ''}</span>
            </div>
          </Link>
        ))}
        {dados.length > 0 && (
          <Link to="/perfil/novo" className="cartao perfil-card centro" style={{ justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed' }}>
            <span style={{ fontSize: '2rem' }}>＋</span>
            <span className="mudo">Adicionar pessoa</span>
          </Link>
        )}
      </div>

      {dados.length > 1 && (
        <div className="cartao" style={{ marginTop: 14 }}>
          <h2>🏅 Ranking de constância</h2>
          <p className="pequeno">Conta a frequência (meta semanal cumprida nas últimas 4 semanas) — nunca a carga. Aqui ganha quem não falta!</p>
          <ol className="ranking">
            {ranking.map((r, i) => (
              <li key={r.perfil.id}>
                <strong style={{ width: 24 }}>{['🥇', '🥈', '🥉'][i] ?? `${i + 1}º`}</strong>
                <Avatar emoji={r.perfil.avatar} cor={r.perfil.cor} tamanho={34} />
                <span style={{ flex: 1 }}>{r.perfil.nome}</span>
                <span className="mudo pequeno">{r.medalhas} 🎖️</span>
                <strong>{r.percentual}%</strong>
              </li>
            ))}
          </ol>
        </div>
      )}

      <p className="pequeno centro" style={{ marginTop: 24 }}>
        Este app é educativo e não substitui avaliação médica ou de fisioterapeuta.
      </p>
    </>
  )
}
