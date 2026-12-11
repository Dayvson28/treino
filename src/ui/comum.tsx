import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Cor } from '../domain/tipos'

export function Topo({ titulo, voltar = true, acao }: { titulo: string; voltar?: boolean | string; acao?: ReactNode }) {
  const navegar = useNavigate()
  return (
    <header className="topo">
      {voltar && (
        <button className="voltar botao fantasma" aria-label="Voltar"
          onClick={() => (typeof voltar === 'string' ? navegar(voltar) : navegar(-1))}>‹</button>
      )}
      <div className="titulo">{titulo}</div>
      {acao}
    </header>
  )
}

export function Semaforo({ cor, rotulo }: { cor: Cor; rotulo?: string }) {
  const texto = { verde: 'Verde', amarelo: 'Amarelo', vermelho: 'Vermelho' }[cor]
  return <span className="semaforo"><i className={`bola ${cor}`} /> {rotulo ?? texto}</span>
}

export function Estresse({ nivel }: { nivel: number }) {
  return (
    <span className="estresse" aria-label={`Exigência ${nivel} de 4`}>
      {[1, 2, 3, 4].map((n) => <i key={n} className={n <= nivel ? 'on' : ''} />)}
    </span>
  )
}

export function Avatar({ emoji, cor, tamanho = 52 }: { emoji: string; cor: string; tamanho?: number }) {
  return (
    <div className="avatar" style={{ background: `${cor}33`, border: `2px solid ${cor}`, width: tamanho, height: tamanho, fontSize: tamanho * 0.55 }}>
      {emoji}
    </div>
  )
}

export function Carregando() {
  return <p className="centro mudo" style={{ marginTop: 40 }}>Carregando…</p>
}
