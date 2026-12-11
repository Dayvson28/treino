import { ARTICULACOES } from './semaforoDor'
import type { EstadoExercicio, Exercicio, ItemFeito, ItemPlano, Perfil } from './tipos'

export interface ResultadoProgressao {
  estado: EstadoExercicio
  mensagem: string
}

/**
 * Dupla progressão: primeiro sobe as repetições até o topo da faixa;
 * quando todas as séries batem o topo sem esforço "dificil", sobe 1 placa
 * e volta para o início da faixa. Exercícios que exigem uma articulação
 * lesionada precisam de 2 treinos seguidos no topo antes de subir carga.
 * Se doeu, a carga desce na hora.
 */
export function atualizarEstado(
  ex: Exercicio, item: ItemPlano, feito: ItemFeito, atual: EstadoExercicio | undefined,
  perfil: Perfil, maxPlacas: number, agora = new Date(),
): ResultadoProgressao | undefined {
  if (ex.tipo === 'bike' || feito.pulado || feito.series.length === 0 || !perfil.id) return undefined

  const estado: EstadoExercicio = {
    perfilId: perfil.id,
    exercicioId: ex.id,
    placas: feito.series.at(-1)?.placas ?? atual?.placas ?? 1,
    repsAlvo: atual?.repsAlvo ?? item.repsMin,
    segundosAlvo: atual?.segundosAlvo ?? item.segundos,
    sucessosSeguidos: atual?.sucessosSeguidos ?? 0,
    atualizadoEm: agora.toISOString(),
  }
  const doeu = (feito.doeu?.length ?? 0) > 0
  const dificil = feito.esforco === 'dificil'

  // ---------- isometria: progride tempo ----------
  if (ex.tipo === 'isometria') {
    const alvo = estado.segundosAlvo ?? 20
    if (doeu) {
      estado.segundosAlvo = Math.max(10, alvo - 5)
      return { estado, mensagem: `Doeu: tempo reduzido para ${estado.segundosAlvo}s` }
    }
    const cumpriu = feito.series.every((s) => (s.segundos ?? 0) >= alvo)
    if (cumpriu && !dificil && alvo < 60) {
      estado.segundosAlvo = alvo + 5
      return { estado, mensagem: `Próximo treino: ${estado.segundosAlvo}s por série` }
    }
    return { estado, mensagem: `Mantém ${alvo}s` }
  }

  // ---------- repetições ----------
  const naEstacao = ex.equipamento === 'estacao'
  const lesionada = ARTICULACOES.some((a) => perfil.lesoes[a] && ex.estresse[a] >= 2)

  if (doeu) {
    if (naEstacao) estado.placas = Math.max(1, estado.placas - 1)
    estado.repsAlvo = item.repsMin
    estado.sucessosSeguidos = 0
    return { estado, mensagem: naEstacao ? `Doeu: próxima vez ${estado.placas} placa(s)` : 'Doeu: volta ao início da faixa de repetições' }
  }

  const cumpriuAlvo = feito.series.every((s) => (s.reps ?? 0) >= estado.repsAlvo)
  const falhas = feito.series.filter((s) => (s.reps ?? 0) < item.repsMin).length

  if (cumpriuAlvo && !dificil) {
    if (estado.repsAlvo < item.repsMax) {
      estado.repsAlvo = Math.min(item.repsMax, estado.repsAlvo + (feito.esforco === 'facil' ? 2 : 1))
      return { estado, mensagem: `Próximo treino: ${estado.repsAlvo} repetições` }
    }
    estado.sucessosSeguidos += 1
    const precisa = lesionada ? 2 : 1
    if (naEstacao && estado.sucessosSeguidos >= precisa && estado.placas < maxPlacas) {
      estado.placas += 1
      estado.repsAlvo = item.repsMin
      estado.sucessosSeguidos = 0
      return { estado, mensagem: `Subiu para ${estado.placas} placas! 💪` }
    }
    if (naEstacao && estado.placas < maxPlacas) {
      return { estado, mensagem: 'Topo da faixa — mais um treino assim e a carga sobe' }
    }
    return { estado, mensagem: 'Topo da faixa: mantenha e capriche na execução' }
  }

  estado.sucessosSeguidos = 0
  if (falhas >= 2 && naEstacao && estado.placas > 1) {
    estado.placas -= 1
    return { estado, mensagem: `Pesado demais: próxima vez ${estado.placas} placa(s)` }
  }
  return { estado, mensagem: `Mantém ${estado.placas} placa(s) e ${estado.repsAlvo} repetições` }
}
