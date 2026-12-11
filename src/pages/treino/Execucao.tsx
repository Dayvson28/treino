import { useCallback, useEffect, useMemo, useState } from 'react'
import { exercicioPorId } from '../../domain/catalogo'
import { kgDePlacas } from '../../domain/carga'
import { montarFila, type Passo } from '../../domain/fila'
import { ARTICULACOES } from '../../domain/semaforoDor'
import type { Articulacao, Esforco, ItemFeito, SerieFeita } from '../../domain/tipos'
import { Boneco } from '../../ui/Boneco'
import { mmss } from '../../ui/formato'
import { bipe, falar } from '../../ui/voz'
import { Descanso } from './Descanso'
import { ExecBike } from './ExecBike'
import type { Participante } from './tipos'
import { useRelogio } from './useRelogio'

interface Props {
  participantes: Participante[]
  placasKg: number[]
  onFim: (registros: ItemFeito[][]) => void
}

/** Conduz o treino série a série. Em dupla, intercala as séries das pessoas. */
export function Execucao({ participantes, placasKg, onFim }: Props) {
  const dupla = participantes.length > 1
  const fila = useMemo(() => montarFila(participantes.map((p) => p.sessao.itens)), [participantes])

  const [passoIdx, setPassoIdx] = useState(0)
  const [registros, setRegistros] = useState<ItemFeito[][]>(() =>
    participantes.map((p) => p.sessao.itens.map((i) => ({ exercicioId: i.exercicioId, series: [] }))))
  const [placas, setPlacas] = useState<(number | undefined)[][]>(() => participantes.map((p) => p.alvos.map((a) => a.placas)))
  const [repsFeitas, setRepsFeitas] = useState(0)
  const [avaliando, setAvaliando] = useState<{ participante: number; itemIdx: number } | null>(null)
  const [descanso, setDescanso] = useState<{ segundos: number; proximo: string } | null>(null)
  const [mostrarPassos, setMostrarPassos] = useState(false)
  const [confirmarSaida, setConfirmarSaida] = useState(false)
  const [pulados, setPulados] = useState<Set<string>>(new Set()) // "participante-item"

  const passo: Passo | undefined = fila[passoIdx]
  const part = passo ? participantes[passo.participante] : undefined
  const item = passo && part ? part.sessao.itens[passo.itemIdx] : undefined
  const ex = item ? exercicioPorId(item.exercicioId) : undefined
  const alvo = passo && part ? part.alvos[passo.itemIdx] : undefined
  const placaAtual = passo ? placas[passo.participante][passo.itemIdx] : undefined

  /** Próximo passo válido (pula exercícios que a pessoa decidiu pular). */
  const proximoIdx = useCallback((de: number, puladosAgora: Set<string>) => {
    let i = de + 1
    while (i < fila.length && puladosAgora.has(`${fila[i].participante}-${fila[i].itemIdx}`)) i++
    return i
  }, [fila])

  const descricao = useCallback((p: Passo) => {
    const pa = participantes[p.participante]
    const it = pa.sessao.itens[p.itemIdx]
    const e = exercicioPorId(it.exercicioId)
    return `${dupla ? `${pa.perfil.nome}: ` : ''}${e.nome}${it.bike ? '' : ` — série ${p.serie} de ${p.totalSeries}`}`
  }, [participantes, dupla])

  // prepara cada novo passo
  useEffect(() => {
    if (alvo) setRepsFeitas(alvo.reps)
    setMostrarPassos(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passoIdx])

  // anuncia o passo por voz — só depois que o descanso acabar
  const emDescanso = descanso !== null
  useEffect(() => {
    if (!passo || !ex || !alvo || emDescanso) return
    const quem = dupla ? `${part!.perfil.nome}, sua vez. ` : ''
    if (item?.bike) { falar(`${quem}${ex.nome}. Toque em começar quando estiver na bike.`); return }
    const carga = placaAtual ? `, ${placaAtual} placas` : ''
    const meta = ex.tipo === 'isometria' ? `segure ${alvo.segundos} segundos` : `${alvo.reps} repetições${carga}`
    falar(`${quem}${ex.nome}. Série ${passo.serie} de ${passo.totalSeries}. ${meta}.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passoIdx, emDescanso])

  function avancar(regs = registros, comDescanso = 0) {
    const prox = proximoIdx(passoIdx, pulados)
    if (prox >= fila.length) { onFim(regs); return }
    if (comDescanso > 0 && !dupla) setDescanso({ segundos: comDescanso, proximo: descricao(fila[prox]) })
    setPassoIdx(prox)
  }

  function registrarSerie(serie: SerieFeita) {
    if (!passo || !item) return
    const regs = registros.map((r, i) => i !== passo.participante ? r : r.map((it, j) => j !== passo.itemIdx ? it : { ...it, series: [...it.series, serie] }))
    setRegistros(regs)
    const ultima = passo.serie === passo.totalSeries
    if (ultima && !item.bike) { setAvaliando({ participante: passo.participante, itemIdx: passo.itemIdx }); return }
    avancar(regs, ultima ? 0 : item.descanso)
  }

  function concluirAvaliacao(esforco: Esforco, doeu: Articulacao[]) {
    if (!avaliando || !item) return
    const regs = registros.map((r, i) => i !== avaliando.participante ? r : r.map((it, j) => j !== avaliando.itemIdx ? it : { ...it, esforco, doeu }))
    setRegistros(regs)
    setAvaliando(null)
    if (doeu.length) falar('Anotado. A carga desse exercício vai baixar no próximo treino.')
    avancar(regs, Math.min(item.descanso, 90))
  }

  function pularExercicio() {
    if (!passo) return
    // no histórico só conta como "pulado" se nenhuma série foi feita
    const regs = registros.map((r, i) => i !== passo.participante ? r : r.map((it, j) => j !== passo.itemIdx ? it : { ...it, pulado: it.series.length === 0 }))
    // na fila, as séries restantes deste exercício somem
    const novosPulados = new Set(pulados).add(`${passo.participante}-${passo.itemIdx}`)
    setRegistros(regs)
    setPulados(novosPulados)
    const prox = proximoIdx(passoIdx, novosPulados)
    if (prox >= fila.length) onFim(regs)
    else setPassoIdx(prox)
  }

  function mudarPlacas(delta: number) {
    if (!passo || placaAtual === undefined) return
    const nova = Math.min(placasKg.length, Math.max(1, placaAtual + delta))
    setPlacas((ps) => ps.map((p, i) => i !== passo.participante ? p : p.map((v, j) => (j === passo.itemIdx ? nova : v))))
  }

  if (!passo || !part || !item || !ex || !alvo) return null
  const corPessoa = part.perfil.cor

  if (avaliando) {
    const pa = participantes[avaliando.participante]
    const lesoes = ARTICULACOES.filter((a) => pa.perfil.lesoes[a])
    return <Avaliacao nome={dupla ? pa.perfil.nome : undefined} exercicio={ex.nome} lesoes={lesoes} onConfirmar={concluirAvaliacao} />
  }

  return (
    <>
      <div className="progresso-treino"><div style={{ width: `${(passoIdx / fila.length) * 100}%` }} /></div>
      {dupla && <div className="vez" style={{ background: corPessoa }}>{part.perfil.avatar} Vez de {part.perfil.nome}</div>}

      <div className="linha entre">
        <div>
          <h1 style={{ marginBottom: 2 }}>{ex.nome}</h1>
          {!item.bike && <div className="mudo">Série {passo.serie} de {passo.totalSeries}</div>}
        </div>
        <button className="botao fantasma" onClick={() => setMostrarPassos((m) => !m)}>❔ Como fazer</button>
      </div>
      {item.motivo && <div className="motivo" style={{ marginTop: 6 }}>⚠️ {item.motivo}</div>}

      {mostrarPassos && (
        <div className="cartao" style={{ marginTop: 10 }}>
          <ol className="passos">{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
          <p className="pequeno">🫁 {ex.respiracao}</p>
        </div>
      )}

      <div className="palco" style={{ margin: '10px 0' }}>
        <Boneco animacao={ex.animacao} tamanho={item.bike ? 170 : 210} cor={corPessoa} />
      </div>

      {item.bike ? (
        <ExecBike key={passoIdx} sessao={item.bike} onConcluir={(segundos) => registrarSerie({ segundos })} />
      ) : ex.tipo === 'isometria' ? (
        <Isometria key={passoIdx} segundos={alvo.segundos ?? 20} onConcluir={(segundos) => registrarSerie({ segundos })} />
      ) : (
        <>
          <div className="alvo">
            <div><div className="valor">{alvo.reps}</div><div className="rotulo">repetições alvo</div></div>
            {placaAtual !== undefined && (
              <div>
                <div className="stepper">
                  <button onClick={() => mudarPlacas(-1)} aria-label="Menos uma placa">−</button>
                  <div className="valor" style={{ fontSize: '1.6rem' }}>{placaAtual}</div>
                  <button onClick={() => mudarPlacas(1)} aria-label="Mais uma placa">+</button>
                </div>
                <div className="rotulo">placas · {kgDePlacas(placasKg, placaAtual)} kg</div>
              </div>
            )}
          </div>
          <div className="cartao centro">
            <div className="mudo pequeno" style={{ marginBottom: 8 }}>QUANTAS VOCÊ FEZ?</div>
            <div className="stepper" style={{ marginBottom: 14 }}>
              <button onClick={() => setRepsFeitas((r) => Math.max(0, r - 1))} aria-label="Menos uma repetição">−</button>
              <div className="valor">{repsFeitas}</div>
              <button onClick={() => setRepsFeitas((r) => r + 1)} aria-label="Mais uma repetição">+</button>
            </div>
            <button className="botao primario grande" onClick={() => registrarSerie({ reps: repsFeitas, placas: placaAtual })}>✔ Série feita</button>
          </div>
        </>
      )}

      <div className="linha entre" style={{ marginTop: 16 }}>
        <button className="botao fantasma" onClick={pularExercicio}>⏭ Pular exercício</button>
        {!confirmarSaida
          ? <button className="botao fantasma" onClick={() => setConfirmarSaida(true)}>⏹ Encerrar</button>
          : <button className="botao perigo" onClick={() => onFim(registros)}>Encerrar e salvar o que fiz</button>}
      </div>

      {descanso && <Descanso segundos={descanso.segundos} proximo={descanso.proximo} onFim={() => setDescanso(null)} />}
    </>
  )
}

function Isometria({ segundos, onConcluir }: { segundos: number; onConcluir: (s: number) => void }) {
  const [inicio, setInicio] = useState<number | null>(null)
  const agora = useRelogio(inicio !== null, 200)
  const decorrido = inicio ? (agora - inicio) / 1000 : 0
  const restante = Math.ceil(segundos - decorrido)
  const [fim, setFim] = useState(false)

  useEffect(() => {
    if (inicio === null || fim) return
    if (restante <= 3 && restante > 0) bipe(660)
    if (restante <= 0) {
      setFim(true)
      bipe(990, 300)
      falar('Pode soltar.')
      onConcluir(segundos)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante])

  return (
    <div className="cartao centro">
      <div className="mudo pequeno">SEGURE</div>
      <div className="contador" style={{ margin: '8px 0 14px' }}>{mmss(inicio ? restante : segundos)}</div>
      {inicio === null
        ? <button className="botao primario grande" onClick={() => { setInicio(Date.now()); falar(`Segure ${segundos} segundos. Respire.`) }}>⏱ Iniciar</button>
        : <button className="botao grande" onClick={() => { setFim(true); onConcluir(Math.round(decorrido)) }}>Soltei antes ({Math.round(decorrido)}s)</button>}
    </div>
  )
}

function Avaliacao({ nome, exercicio, lesoes, onConfirmar }: {
  nome?: string; exercicio: string; lesoes: Articulacao[]; onConfirmar: (e: Esforco, doeu: Articulacao[]) => void
}) {
  const [doeu, setDoeu] = useState<Articulacao[]>([])
  useEffect(() => { falar(`${nome ? nome + ', ' : ''}como foi esse exercício?`) }, [nome, exercicio])
  const alternar = (a: Articulacao) => setDoeu((d) => (d.includes(a) ? d.filter((x) => x !== a) : [...d, a]))

  return (
    <div className="coluna" style={{ paddingTop: 20 }}>
      <div>
        <h1>{nome ? `${nome}, como foi?` : 'Como foi?'}</h1>
        <p>{exercicio}</p>
      </div>
      {lesoes.length > 0 && (
        <div className="cartao">
          <strong>Doeu mais que 3/10 durante o exercício?</strong>
          <div className="chips" style={{ marginTop: 10 }}>
            {lesoes.map((a) => (
              <button key={a} className={`chip ${doeu.includes(a) ? 'ativo' : ''}`} onClick={() => alternar(a)}>
                {doeu.includes(a) ? '✔ ' : ''}Doeu o {a}
              </button>
            ))}
          </div>
        </div>
      )}
      <button className="botao grande" onClick={() => onConfirmar('facil', doeu)}>😎 Fácil — sobrou fôlego</button>
      <button className="botao grande" onClick={() => onConfirmar('ok', doeu)}>🙂 Na medida</button>
      <button className="botao grande" onClick={() => onConfirmar('dificil', doeu)}>🥵 Difícil — quase não terminei</button>
    </div>
  )
}
