import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from '../data/db'
import { excluirPerfil, salvarPerfil } from '../data/repositorio'
import { NOME_FASE } from '../domain/semaforoDor'
import type { Articulacao, FaseReab, Lado, Nivel, Objetivo, Perfil } from '../domain/tipos'
import { Topo } from '../ui/comum'
import { AVATARES, CORES, DESCRICAO_OBJETIVO, EMOJI_OBJETIVO, NOME_NIVEL, NOME_OBJETIVO } from '../ui/formato'

const NOVO: Perfil = {
  nome: '', avatar: AVATARES[0], cor: CORES[0], anoNascimento: 1990, sexo: 'M', pesoKg: 75, alturaCm: 170,
  nivel: 'iniciante', objetivo: 'saude', diasSemana: 3, minutosSessao: 45,
  lesoes: {}, reab: {}, reabDesde: {}, criadoEm: '',
}

export function PerfilForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [perfil, setPerfil] = useState<Perfil>(NOVO)
  const [erro, setErro] = useState('')
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const anoAtual = new Date().getFullYear()

  useEffect(() => {
    if (id) db.perfis.get(Number(id)).then((p) => p && setPerfil({ ...NOVO, ...p }))
  }, [id])

  const mudar = <K extends keyof Perfil>(campo: K, valor: Perfil[K]) => setPerfil((p) => ({ ...p, [campo]: valor }))

  const mudarLesao = (art: Articulacao, lado: Lado | '') => {
    setPerfil((p) => {
      const lesoes = { ...p.lesoes }
      const reab = { ...p.reab }
      const reabDesde = { ...p.reabDesde }
      if (lado) {
        lesoes[art] = lado
        reab[art] ??= 1
        reabDesde[art] ??= new Date().toISOString()
      } else {
        delete lesoes[art]; delete reab[art]; delete reabDesde[art]
      }
      return { ...p, lesoes, reab, reabDesde }
    })
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    // validações básicas: evitam planos absurdos por erro de digitação
    if (perfil.nome.trim().length < 2) return setErro('Digite um nome (pelo menos 2 letras).')
    if (perfil.anoNascimento < anoAtual - 100 || perfil.anoNascimento > anoAtual - 8) return setErro('Ano de nascimento inválido (idade entre 8 e 100 anos).')
    if (perfil.pesoKg < 20 || perfil.pesoKg > 250) return setErro('Peso deve estar entre 20 e 250 kg.')
    if (perfil.alturaCm < 100 || perfil.alturaCm > 230) return setErro('Altura deve estar entre 100 e 230 cm.')
    if (perfil.pesoKg > 120) setErro('Atenção: a estação suporta usuários de até 120 kg.')
    const salvo = { ...perfil, nome: perfil.nome.trim(), criadoEm: perfil.criadoEm || new Date().toISOString() }
    const novoId = await salvarPerfil(salvo)
    navegar(`/p/${novoId}`, { replace: true })
  }

  async function excluir() {
    if (!perfil.id) return
    await excluirPerfil(perfil.id)
    navegar('/', { replace: true })
  }

  return (
    <>
      <Topo titulo={id ? 'Editar pessoa' : 'Nova pessoa'} />
      <form onSubmit={enviar}>
        <div className="cartao">
          <label className="campo">Nome ou apelido
            <input value={perfil.nome} onChange={(e) => mudar('nome', e.target.value)} placeholder="Ex.: Pai, Ana, Vô" maxLength={30} required />
          </label>
          <div className="campo">Avatar
            <div className="chips">
              {AVATARES.map((a) => (
                <button type="button" key={a} className={`chip ${perfil.avatar === a ? 'ativo' : ''}`} onClick={() => mudar('avatar', a)} style={{ fontSize: '1.3rem' }}>{a}</button>
              ))}
            </div>
          </div>
          <div className="campo">Cor
            <div className="chips">
              {CORES.map((c) => (
                <button type="button" key={c} aria-label={`Cor ${c}`} onClick={() => mudar('cor', c)}
                  style={{ width: 36, height: 36, borderRadius: '50%', background: c, border: perfil.cor === c ? '3px solid #fff' : '3px solid transparent', cursor: 'pointer' }} />
              ))}
            </div>
          </div>
        </div>

        <div className="cartao">
          <h2>Sobre o corpo</h2>
          <div className="linha" style={{ alignItems: 'flex-start' }}>
            <label className="campo" style={{ flex: 1 }}>Ano de nascimento
              <input type="number" inputMode="numeric" value={perfil.anoNascimento} onChange={(e) => mudar('anoNascimento', Number(e.target.value))} />
            </label>
            <label className="campo" style={{ flex: 1 }}>Sexo
              <select value={perfil.sexo} onChange={(e) => mudar('sexo', e.target.value as Perfil['sexo'])}>
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </label>
          </div>
          <div className="linha" style={{ alignItems: 'flex-start' }}>
            <label className="campo" style={{ flex: 1 }}>Peso (kg)
              <input type="number" inputMode="decimal" value={perfil.pesoKg} onChange={(e) => mudar('pesoKg', Number(e.target.value))} />
            </label>
            <label className="campo" style={{ flex: 1 }}>Altura (cm)
              <input type="number" inputMode="numeric" value={perfil.alturaCm} onChange={(e) => mudar('alturaCm', Number(e.target.value))} />
            </label>
          </div>
          <div className="campo">Experiência com musculação
            <div className="chips">
              {(Object.keys(NOME_NIVEL) as Nivel[]).map((n) => (
                <button type="button" key={n} className={`chip ${perfil.nivel === n ? 'ativo' : ''}`} onClick={() => mudar('nivel', n)}>{NOME_NIVEL[n]}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="cartao">
          <h2>Objetivo</h2>
          <div className="opcoes">
            {(Object.keys(NOME_OBJETIVO) as Objetivo[]).map((o) => (
              <button type="button" key={o} className={`opcao ${perfil.objetivo === o ? 'ativo' : ''}`} onClick={() => mudar('objetivo', o)}>
                <strong>{EMOJI_OBJETIVO[o]} {NOME_OBJETIVO[o]}</strong>
                <span>{DESCRICAO_OBJETIVO[o]}</span>
              </button>
            ))}
          </div>
          <div className="campo" style={{ marginTop: 16 }}>Dias de treino por semana
            <div className="chips">
              {[2, 3, 4, 5, 6].map((d) => (
                <button type="button" key={d} className={`chip ${perfil.diasSemana === d ? 'ativo' : ''}`} onClick={() => mudar('diasSemana', d)}>{d} dias</button>
              ))}
            </div>
          </div>
          <div className="campo">Tempo por treino
            <div className="chips">
              {[20, 30, 45, 60, 75].map((m) => (
                <button type="button" key={m} className={`chip ${perfil.minutosSessao === m ? 'ativo' : ''}`} onClick={() => mudar('minutosSessao', m)}>{m} min</button>
              ))}
            </div>
          </div>
        </div>

        <div className="cartao">
          <h2>🩹 Lesões e dores</h2>
          <p className="pequeno">Ao marcar, o app cria uma trilha de reabilitação e o semáforo da dor passa a ajustar cada treino.</p>
          {(['ombro', 'joelho'] as Articulacao[]).map((art) => (
            <div key={art} style={{ marginBottom: 16 }}>
              <div className="campo" style={{ marginBottom: 8 }}>{art === 'ombro' ? 'Ombro' : 'Joelho'}
                <div className="chips">
                  {(['', 'direito', 'esquerdo', 'ambos'] as const).map((lado) => (
                    <button type="button" key={lado || 'nao'} className={`chip ${(perfil.lesoes[art] ?? '') === lado ? 'ativo' : ''}`} onClick={() => mudarLesao(art, lado)}>
                      {lado === '' ? 'Sem problema' : lado === 'ambos' ? 'Os dois' : lado[0].toUpperCase() + lado.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              {perfil.lesoes[art] && (
                <label className="campo">Começar em qual fase?
                  <select value={perfil.reab[art] ?? 1} onChange={(e) => setPerfil((p) => ({ ...p, reab: { ...p.reab, [art]: Number(e.target.value) as FaseReab }, reabDesde: { ...p.reabDesde, [art]: new Date().toISOString() } }))}>
                    {([1, 2, 3, 4] as FaseReab[]).map((f) => <option key={f} value={f}>{NOME_FASE[f]}</option>)}
                  </select>
                  <span className="pequeno">Ainda tem dor ou inchaço? Comece na fase 1 — o app avisa quando estiver pronto para avançar.</span>
                </label>
              )}
            </div>
          ))}
        </div>

        {erro && <div className="aviso">{erro}</div>}
        <button className="botao primario grande" type="submit">{id ? 'Salvar e refazer o plano' : 'Criar plano de treino'}</button>
      </form>

      {id && (
        <div style={{ marginTop: 24 }}>
          {!confirmarExclusao
            ? <button className="botao perigo cheio" onClick={() => setConfirmarExclusao(true)}>Excluir esta pessoa</button>
            : (
              <div className="cartao">
                <p>Isso apaga a pessoa e todo o histórico de treinos dela. Não dá para desfazer.</p>
                <div className="linha">
                  <button className="botao perigo" onClick={excluir}>Sim, excluir</button>
                  <button className="botao" onClick={() => setConfirmarExclusao(false)}>Cancelar</button>
                </div>
              </div>
            )}
        </div>
      )}
    </>
  )
}
