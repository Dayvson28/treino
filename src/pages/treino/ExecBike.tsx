import { useEffect, useRef, useState } from 'react'
import { duracaoBike } from '../../domain/bike'
import type { SessaoBike } from '../../domain/tipos'
import { mmss } from '../../ui/formato'
import { bipe, falar } from '../../ui/voz'
import { useRelogio } from './useRelogio'

/** Bike guiada: fases com nível do painel, tempo e esforço, anunciadas por voz. */
export function ExecBike({ sessao, onConcluir }: { sessao: SessaoBike; onConcluir: (segundos: number) => void }) {
  const total = duracaoBike(sessao)
  const [inicio, setInicio] = useState<number | null>(null)
  const [acumulado, setAcumulado] = useState(0) // tempo já pedalado antes de uma pausa
  const agora = useRelogio(inicio !== null)
  const decorrido = acumulado + (inicio !== null ? (agora - inicio) / 1000 : 0)
  const faseAnunciada = useRef(-1)
  const concluiu = useRef(false)

  // descobre em qual fase estamos somando as durações
  let soma = 0
  let faseIdx = sessao.fases.length - 1
  for (let i = 0; i < sessao.fases.length; i++) {
    if (decorrido < soma + sessao.fases[i].segundos) { faseIdx = i; break }
    soma += sessao.fases[i].segundos
  }
  const fase = sessao.fases[faseIdx]
  const restanteFase = soma + fase.segundos - decorrido

  useEffect(() => {
    if (inicio === null || faseIdx === faseAnunciada.current) return
    faseAnunciada.current = faseIdx
    bipe(faseIdx === 0 ? 880 : 1040)
    falar(`${fase.rotulo}. Nível ${fase.nivel}. ${fase.pse}`)
  }, [faseIdx, inicio, fase])

  useEffect(() => {
    if (decorrido >= total && !concluiu.current) {
      concluiu.current = true
      falar('Bike concluída. Muito bem!')
      onConcluir(Math.round(total))
    }
  }, [decorrido, total, onConcluir])

  const pausar = () => {
    if (inicio === null) return setInicio(Date.now())
    setAcumulado(decorrido)
    setInicio(null)
  }

  return (
    <div className="cartao">
      <div className="linha entre">
        <div>
          <div className="mudo pequeno">FASE ATUAL</div>
          <h2 style={{ margin: 0 }}>{fase.rotulo}</h2>
        </div>
        <div className="centro">
          <div className="mudo pequeno">NÍVEL DO PAINEL</div>
          <div style={{ fontSize: '2.6rem', fontWeight: 800, color: 'var(--destaque)' }}>{fase.nivel}</div>
        </div>
      </div>
      <div className="contador" style={{ margin: '10px 0' }}>{mmss(restanteFase)}</div>
      <p className="centro">{fase.pse}</p>
      <div className="fases-bike" aria-hidden>
        {sessao.fases.map((f, i) => (
          <div key={i} className={i === faseIdx ? 'atual' : i < faseIdx ? 'feita' : ''}
            style={{ flex: f.segundos, height: `${30 + f.nivel * 8}%` }} />
        ))}
      </div>
      <div className="linha entre mudo pequeno">
        <span>Frequência cardíaca alvo: {sessao.fcAlvo[0]}–{sessao.fcAlvo[1]} bpm</span>
        <span>Total restante {mmss(total - decorrido)}</span>
      </div>
      <div className="linha" style={{ marginTop: 14 }}>
        <button className="botao primario" style={{ flex: 1 }} onClick={pausar}>
          {inicio === null ? (decorrido > 0 ? '▶ Continuar' : '▶ Começar a pedalar') : '⏸ Pausar'}
        </button>
        {decorrido > 0 && <button className="botao" onClick={() => { concluiu.current = true; onConcluir(Math.round(decorrido)) }}>Concluir</button>}
      </div>
    </div>
  )
}
