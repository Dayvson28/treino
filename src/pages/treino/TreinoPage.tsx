import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { db } from '../../data/db'
import { lerConfig, planoAtual, proximaSessaoIdx, salvarCheckin, salvarTreino } from '../../data/repositorio'
import { exercicioPorId } from '../../domain/catalogo'
import { idadeDe } from '../../domain/carga'
import { medalhas } from '../../domain/constancia'
import { ajustarSessao, ARTICULACOES, corDaDor } from '../../domain/semaforoDor'
import type { Articulacao, ConfigEquipamento, Cor, ItemFeito, Perfil, SessaoPlano } from '../../domain/tipos'
import { alvoDoDia, textoCarga } from '../../ui/carga'
import { Avatar, Carregando, Semaforo, Topo } from '../../ui/comum'
import { falar, manterTelaLigada } from '../../ui/voz'
import { Checkin, type RespostaCheckin } from './Checkin'
import { Execucao } from './Execucao'
import type { Participante } from './tipos'

type Etapa = 'carregando' | 'checkin' | 'previa' | 'execucao' | 'resumo' | 'erro'

interface Base { perfil: Perfil; sessao: SessaoPlano }
interface Resumo { perfil: Perfil; minutos: number; series: number; mensagens: { exercicio: string; texto: string }[]; novasMedalhas: string[] }

export function TreinoPage() {
  const [params] = useSearchParams()
  const ids = (params.get('p') ?? '').split(',').map(Number).filter((n) => n > 0).slice(0, 3)

  const [etapa, setEtapa] = useState<Etapa>('carregando')
  const [bases, setBases] = useState<Base[]>([])
  const [config, setConfig] = useState<ConfigEquipamento>()
  const [participantes, setParticipantes] = useState<Participante[]>([])
  const [resumos, setResumos] = useState<Resumo[]>([])
  const inicio = useRef(Date.now())

  // carrega perfis e a próxima sessão de cada um
  useEffect(() => {
    (async () => {
      const cfg = await lerConfig()
      const lista: Base[] = []
      for (const id of ids) {
        const perfil = await db.perfis.get(id)
        const plano = await planoAtual(id)
        if (!perfil || !plano) continue
        lista.push({ perfil, sessao: plano.sessoes[await proximaSessaoIdx(plano)] })
      }
      if (lista.length === 0) return setEtapa('erro')
      setConfig(cfg)
      setBases(lista)
      const alguemComLesao = lista.some((b) => ARTICULACOES.some((a) => b.perfil.lesoes[a]))
      if (alguemComLesao) setEtapa('checkin')
      else { await montar(lista, cfg, lista.map(() => ({ dor: {}, inchaco: {} }))); setEtapa('previa') }
    })()
    return () => { manterTelaLigada(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function montar(lista: Base[], cfg: ConfigEquipamento, respostas: RespostaCheckin[]) {
    const parts: Participante[] = []
    for (const [i, { perfil, sessao }] of lista.entries()) {
      const r = respostas[i]
      const cores: Partial<Record<Articulacao, Cor>> = {}
      for (const a of ARTICULACOES) if (perfil.lesoes[a]) cores[a] = corDaDor(r.dor[a] ?? 0, r.inchaco[a] ?? false)
      const ajustada = ajustarSessao(sessao, perfil, cores, { idade: idadeDe(perfil), niveis: cfg.niveisBike })
      const estados = await db.estados.where('perfilId').equals(perfil.id!).toArray()
      const alvos = ajustada.itens.map((it) =>
        alvoDoDia(exercicioPorId(it.exercicioId), it, perfil, estados.find((e) => e.exercicioId === it.exercicioId), cfg.placasKg))
      parts.push({ perfil, sessao: ajustada, alvos, cores })
    }
    setParticipantes(parts)
  }

  async function confirmarCheckin(respostas: RespostaCheckin[]) {
    for (const [i, b] of bases.entries()) {
      if (ARTICULACOES.some((a) => b.perfil.lesoes[a])) {
        await salvarCheckin({ perfilId: b.perfil.id!, data: new Date().toISOString(), tipo: 'pre', dor: respostas[i].dor, inchaco: respostas[i].inchaco })
      }
    }
    await montar(bases, config!, respostas)
    setEtapa('previa')
  }

  function comecar() {
    inicio.current = Date.now()
    manterTelaLigada(true)
    setEtapa('execucao')
  }

  async function finalizar(registros: ItemFeito[][]) {
    manterTelaLigada(false)
    const minutos = Math.max(1, Math.round((Date.now() - inicio.current) / 60000))
    const lista: Resumo[] = []
    for (const [i, p] of participantes.entries()) {
      const itens = registros[i].filter((r) => r.series.length > 0 || r.pulado)
      if (!itens.some((r) => r.series.length > 0)) continue // não fez nada: não conta treino
      const antes = await contarMedalhas(p.perfil)
      const { mensagens } = await salvarTreino({
        perfilId: p.perfil.id!, data: new Date().toISOString(), sessaoNome: p.sessao.nome, itens,
        duracaoMin: minutos, emDupla: participantes.length > 1, semaforo: p.cores,
      }, p.sessao.itens)
      const depois = await contarMedalhas(p.perfil)
      lista.push({
        perfil: p.perfil, minutos, mensagens,
        series: itens.reduce((t, r) => t + r.series.length, 0),
        novasMedalhas: depois.filter((m) => !antes.includes(m)),
      })
    }
    setResumos(lista)
    setEtapa('resumo')
    falar(lista.length ? 'Treino concluído! Parabéns!' : 'Treino encerrado.')
  }

  if (etapa === 'carregando') return <Carregando />
  if (etapa === 'erro') return <><Topo titulo="Treino" voltar="/" /><p>Não encontrei o plano dessa pessoa.</p><Link to="/" className="botao">Início</Link></>
  if (etapa === 'checkin') return <><Topo titulo="Antes de começar" /><Checkin perfis={bases.map((b) => b.perfil)} onConfirmar={confirmarCheckin} /></>
  if (etapa === 'execucao') return <Execucao participantes={participantes} placasKg={config!.placasKg} onFim={finalizar} />

  if (etapa === 'resumo') {
    return (
      <>
        <Topo titulo="Treino concluído" voltar={false} />
        {resumos.length === 0 && <p>Nenhuma série registrada — o treino não foi salvo.</p>}
        {resumos.map((r) => (
          <div className="cartao" key={r.perfil.id}>
            <div className="linha" style={{ marginBottom: 10 }}>
              <Avatar emoji={r.perfil.avatar} cor={r.perfil.cor} />
              <div><h2 style={{ margin: 0 }}>{r.perfil.nome} 🎉</h2><div className="mudo pequeno">{r.minutos} min · {r.series} séries</div></div>
            </div>
            {r.novasMedalhas.length > 0 && <div className="aviso info">🎖️ Nova medalha: <strong>{r.novasMedalhas.join(', ')}</strong></div>}
            <div className="bloco-titulo">Próximo treino</div>
            {r.mensagens.map((m) => (
              <div key={m.exercicio} className="linha entre pequeno" style={{ padding: '6px 0', borderBottom: '1px solid var(--borda)' }}>
                <span>{m.exercicio}</span><span style={{ color: 'var(--destaque-2)', textAlign: 'right' }}>{m.texto}</span>
              </div>
            ))}
          </div>
        ))}
        {resumos.some((r) => ARTICULACOES.some((a) => r.perfil.lesoes[a])) && (
          <div className="aviso">Amanhã o app vai perguntar como ficaram as articulações (regra das 24 h). Responda para ajustar a carga.</div>
        )}
        <Link to={resumos.length === 1 ? `/p/${resumos[0].perfil.id}` : '/'} className="botao primario grande">Concluir</Link>
      </>
    )
  }

  // ---------- prévia ----------
  return (
    <>
      <Topo titulo="Treino de hoje" />
      {participantes.map((p) => (
        <div className="cartao" key={p.perfil.id}>
          <div className="linha entre" style={{ marginBottom: 8 }}>
            <div className="linha"><Avatar emoji={p.perfil.avatar} cor={p.perfil.cor} tamanho={40} /><strong>{p.perfil.nome}</strong></div>
            <div className="linha">{(Object.entries(p.cores) as [Articulacao, Cor][]).map(([a, c]) => <Semaforo key={a} cor={c} rotulo={a} />)}</div>
          </div>
          <h2>{p.sessao.nome}</h2>
          {p.sessao.itens.map((it, i) => {
            const ex = exercicioPorId(it.exercicioId)
            const alvo = p.alvos[i]
            return (
              <div key={it.exercicioId} style={{ padding: '8px 0', borderBottom: '1px solid var(--borda)' }}>
                <div className="linha entre">
                  <span>{ex.nome}</span>
                  <span className="mudo pequeno">
                    {it.bike ? `${Math.round(it.bike.fases.reduce((t, f) => t + f.segundos, 0) / 60)} min`
                      : ex.tipo === 'isometria' ? `${it.series}×${alvo.segundos}s` : `${it.series}×${alvo.reps}`}
                  </span>
                </div>
                {alvo.placas && <div className="pequeno" style={{ color: 'var(--destaque-2)' }}>{textoCarga(alvo.placas, config!.placasKg)}</div>}
                {it.motivo && <div className="motivo">{it.motivo}</div>}
              </div>
            )
          })}
        </div>
      ))}
      {participantes.length > 1 && <div className="aviso info">👥 Modo dupla: o app chama um de cada vez. Enquanto um faz a série, o outro descansa.</div>}
      <button className="botao primario grande" onClick={comecar}>▶ Começar</button>
      <p className="pequeno centro" style={{ marginTop: 8 }}>Dica: aumente o volume — o app fala cada série e o descanso. A tela fica ligada durante o treino.</p>
    </>
  )
}

async function contarMedalhas(perfil: Perfil): Promise<string[]> {
  const treinos = await db.treinos.where('perfilId').equals(perfil.id!).toArray()
  const checkins = await db.checkins.where('perfilId').equals(perfil.id!).toArray()
  return medalhas(treinos, checkins, perfil.diasSemana).filter((m) => m.conquistada).map((m) => `${m.emoji} ${m.nome}`)
}
