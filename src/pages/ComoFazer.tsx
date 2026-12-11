import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useParams } from 'react-router-dom'
import { db } from '../data/db'
import { CATALOGO, NOME_GRUPO } from '../domain/catalogo'
import { Boneco } from '../ui/Boneco'
import { Estresse, Topo } from '../ui/comum'
import { falar } from '../ui/voz'

const LIMITE_VIDEO_MB = 80

export function ComoFazer() {
  const { id } = useParams()
  const ex = CATALOGO.find((e) => e.id === id)
  if (!ex) return <><Topo titulo="Exercício não encontrado" /></>

  const ouvir = () => falar(`${ex.nome}. ${ex.passos.join(' ')} Respiração: ${ex.respiracao}`)

  return (
    <>
      <Topo titulo={ex.nome} />
      <div className="palco" style={{ marginBottom: 14 }}>
        <Boneco animacao={ex.animacao} tamanho={260} />
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        <span className="tag">{NOME_GRUPO[ex.grupo]}</span>
        {ex.musculos.map((m) => <span className="tag" key={m}>{m}</span>)}
      </div>

      <div className="cartao">
        <div className="linha entre"><h2 style={{ margin: 0 }}>Como fazer</h2><button className="botao fantasma" onClick={ouvir}>🔊 Ouvir</button></div>
        <ol className="passos" style={{ marginTop: 10 }}>{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
        <p style={{ marginTop: 12 }}>🫁 <strong style={{ color: 'var(--texto)' }}>Respiração:</strong> {ex.respiracao}</p>
        {ex.dica && <div className="aviso info" style={{ marginBottom: 0 }}>💡 {ex.dica}</div>}
      </div>

      <div className="cartao">
        <h2>Erros comuns</h2>
        <ul className="erros">{ex.erros.map((e) => <li key={e}>{e}</li>)}</ul>
      </div>

      <div className="cartao">
        <h2>Exigência das articulações</h2>
        <div className="linha entre" style={{ marginBottom: 6 }}><span>Ombro</span><Estresse nivel={ex.estresse.ombro} /></div>
        <div className="linha entre"><span>Joelho</span><Estresse nivel={ex.estresse.joelho} /></div>
        {ex.reab && <p className="pequeno" style={{ marginTop: 10 }}>Faz parte da trilha de reabilitação do {ex.reab.articulacao} (fases {ex.reab.fases.join(', ')}).</p>}
      </div>

      <VideoDaFamilia exercicioId={ex.id} />
    </>
  )
}

function VideoDaFamilia({ exercicioId }: { exercicioId: string }) {
  const video = useLiveQuery(() => db.videos.get(exercicioId), [exercicioId])
  const [url, setUrl] = useState<string>()
  const [erro, setErro] = useState('')

  // Cria uma URL temporária para o vídeo salvo e a libera ao sair (evita vazar memória)
  useEffect(() => {
    if (!video) { setUrl(undefined); return }
    const u = URL.createObjectURL(video.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [video])

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (!arquivo.type.startsWith('video/')) return setErro('Escolha um arquivo de vídeo.')
    if (arquivo.size > LIMITE_VIDEO_MB * 1024 * 1024) return setErro(`Vídeo muito grande (máx. ${LIMITE_VIDEO_MB} MB). Grave um trecho mais curto.`)
    setErro('')
    await db.videos.put({ exercicioId, blob: arquivo, tipo: arquivo.type, salvoEm: new Date().toISOString() })
  }

  return (
    <div className="cartao">
      <h2>🎥 Vídeo da família</h2>
      <p className="pequeno">Grave alguém da casa fazendo o exercício na <strong>sua</strong> estação. Fica só neste aparelho.</p>
      {url && <video src={url} controls playsInline style={{ width: '100%', borderRadius: 12, marginBottom: 10 }} />}
      <div className="linha">
        <label className="botao">
          {video ? 'Trocar vídeo' : 'Gravar / escolher vídeo'}
          <input type="file" accept="video/*" capture="environment" onChange={escolher} hidden />
        </label>
        {video && <button className="botao perigo" onClick={() => db.videos.delete(exercicioId)}>Remover</button>}
      </div>
      {erro && <div className="aviso" style={{ marginTop: 10 }}>{erro}</div>}
    </div>
  )
}
