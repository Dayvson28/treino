import { useState } from 'react'
import { ARTICULACOES, corDaDor } from '../../domain/semaforoDor'
import type { Articulacao, Cor, Perfil } from '../../domain/tipos'
import { Avatar, Semaforo } from '../../ui/comum'

export interface RespostaCheckin {
  dor: Partial<Record<Articulacao, number>>
  inchaco: Partial<Record<Articulacao, boolean>>
}

const TEXTO_COR: Record<Cor, string> = {
  verde: 'Treino normal.',
  amarelo: 'Treino com carga reduzida e sem exercícios que forcem essa articulação.',
  vermelho: 'Hoje só isometria e bike leve para essa articulação.',
}

/** Slider não mexido = dor 0 (registra explicitamente, para o gráfico e o relatório). */
function comZeros(r: RespostaCheckin, perfil: Perfil): RespostaCheckin {
  const dor = { ...r.dor }
  for (const a of ARTICULACOES) if (perfil.lesoes[a]) dor[a] ??= 0
  return { ...r, dor }
}

/** Semáforo da dor: 10 segundos antes de treinar, para cada pessoa com lesão. */
export function Checkin({ perfis, onConfirmar }: { perfis: Perfil[]; onConfirmar: (r: RespostaCheckin[]) => void }) {
  const [respostas, setRespostas] = useState<RespostaCheckin[]>(perfis.map(() => ({ dor: {}, inchaco: {} })))

  const mudar = (i: number, art: Articulacao, campo: 'dor' | 'inchaco', valor: number | boolean) =>
    setRespostas((rs) => rs.map((r, j) => (j === i ? { ...r, [campo]: { ...r[campo], [art]: valor } } : r)))

  return (
    <>
      <h1>🚦 Como estão as articulações hoje?</h1>
      <p>Dor de 0 (nenhuma) a 10 (insuportável), agora, em repouso. O treino se ajusta à resposta.</p>
      {perfis.map((perfil, i) => {
        const lesoes = ARTICULACOES.filter((a) => perfil.lesoes[a])
        if (lesoes.length === 0) return null
        return (
          <div className="cartao" key={perfil.id}>
            <div className="linha" style={{ marginBottom: 10 }}>
              <Avatar emoji={perfil.avatar} cor={perfil.cor} tamanho={40} />
              <strong>{perfil.nome}</strong>
            </div>
            {lesoes.map((art) => {
              const dor = respostas[i].dor[art] ?? 0
              const inchado = respostas[i].inchaco[art] ?? false
              const cor = corDaDor(dor, inchado)
              return (
                <div key={art} style={{ marginBottom: 18 }}>
                  <div className="linha entre">
                    <strong style={{ textTransform: 'capitalize' }}>{art} {perfil.lesoes[art]}</strong>
                    <Semaforo cor={cor} rotulo={`${dor}/10`} />
                  </div>
                  <input type="range" min={0} max={10} step={1} value={dor} aria-label={`Dor no ${art}`}
                    onChange={(e) => mudar(i, art, 'dor', Number(e.target.value))} style={{ margin: '10px 0' }} />
                  <label className="linha mudo" style={{ cursor: 'pointer' }}>
                    <input type="checkbox" checked={inchado} onChange={(e) => mudar(i, art, 'inchaco', e.target.checked)} style={{ width: 22, minHeight: 22 }} />
                    Está inchado ou mais quente que o normal
                  </label>
                  <p className="pequeno" style={{ marginTop: 6 }}>{TEXTO_COR[cor]}</p>
                </div>
              )
            })}
          </div>
        )
      })}
      <button className="botao primario grande" onClick={() => onConfirmar(respostas.map((r, i) => comZeros(r, perfis[i])))}>Montar o treino de hoje</button>
      <p className="pequeno centro" style={{ marginTop: 10 }}>Dor forte, inchaço grande ou febre? Não treine e procure o médico.</p>
    </>
  )
}
