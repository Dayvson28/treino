import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CATALOGO, NOME_GRUPO } from '../domain/catalogo'
import type { Equipamento } from '../domain/tipos'
import { Boneco } from '../ui/Boneco'
import { Topo } from '../ui/comum'

const FILTROS: { id: Equipamento | 'reab' | 'todos'; nome: string }[] = [
  { id: 'todos', nome: 'Todos' },
  { id: 'estacao', nome: '🏋️ Estação' },
  { id: 'nenhum', nome: '🤸 Peso do corpo' },
  { id: 'bike', nome: '🚴 Bike' },
  { id: 'reab', nome: '🩹 Reabilitação' },
]

export function Catalogo() {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('todos')
  const [busca, setBusca] = useState('')

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return CATALOGO.filter((e) =>
      (filtro === 'todos' || (filtro === 'reab' ? !!e.reab : e.equipamento === filtro)) &&
      (!termo || e.nome.toLowerCase().includes(termo) || e.musculos.some((m) => m.toLowerCase().includes(termo))))
  }, [filtro, busca])

  return (
    <>
      <Topo titulo="Exercícios" voltar={false} />
      <input placeholder="Buscar exercício ou músculo…" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ marginBottom: 12 }} />
      <div className="chips" style={{ marginBottom: 14 }}>
        {FILTROS.map((f) => (
          <button key={f.id} className={`chip ${filtro === f.id ? 'ativo' : ''}`} onClick={() => setFiltro(f.id)}>{f.nome}</button>
        ))}
      </div>
      <p className="pequeno">{lista.length} exercício(s)</p>
      <div className="grade">
        {lista.map((e) => (
          <Link key={e.id} to={`/exercicio/${e.id}`} className="cartao" style={{ padding: 10, marginBottom: 0 }}>
            <div className="palco"><Boneco animacao={e.animacao} tamanho={120} animar={false} /></div>
            <div style={{ fontWeight: 600, marginTop: 8, fontSize: '.92rem' }}>{e.nome}</div>
            <div className="mudo pequeno">{NOME_GRUPO[e.grupo]}</div>
          </Link>
        ))}
      </div>
    </>
  )
}
