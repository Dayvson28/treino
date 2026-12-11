import { useEffect, useRef, useState } from 'react'
import { mmss } from '../../ui/formato'
import { bipe, falar } from '../../ui/voz'
import { useRelogio } from './useRelogio'

/** Tela cheia de descanso: contagem regressiva com voz e bipes. */
export function Descanso({ segundos, proximo, onFim }: { segundos: number; proximo: string; onFim: () => void }) {
  const [fim, setFim] = useState(() => Date.now() + segundos * 1000)
  const agora = useRelogio(true)
  const restante = Math.ceil((fim - agora) / 1000)
  const ultimoAviso = useRef<number | null>(null)
  const terminou = useRef(false)
  const encerrar = () => {
    if (terminou.current) return // evita avançar duas vezes
    terminou.current = true
    onFim()
  }

  useEffect(() => { falar(`Descanse ${segundos} segundos`) }, [segundos])

  useEffect(() => {
    if (restante === ultimoAviso.current) return
    ultimoAviso.current = restante
    if (restante === 10 && segundos > 20) falar('Dez segundos')
    if (restante > 0 && restante <= 3) bipe(660)
    if (restante <= 0) { bipe(990, 300); encerrar() }
  })

  return (
    <div className="descanso" role="dialog" aria-label="Descanso">
      <div className="mudo">DESCANSO</div>
      <div className="contador">{mmss(restante)}</div>
      <div className="mudo centro">A seguir: <strong style={{ color: 'var(--texto)' }}>{proximo}</strong></div>
      <div className="linha">
        <button className="botao" onClick={() => setFim((f) => f + 15000)}>+15 s</button>
        <button className="botao primario" onClick={encerrar}>Pular descanso</button>
      </div>
    </div>
  )
}
