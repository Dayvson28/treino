import type { AlvoDoDia } from '../../ui/carga'
import type { Articulacao, Cor, Perfil, SessaoPlano } from '../../domain/tipos'

/** Uma pessoa dentro do treino de hoje (sozinha ou em dupla). */
export interface Participante {
  perfil: Perfil
  sessao: SessaoPlano // já ajustada pelo semáforo
  alvos: AlvoDoDia[] // um por item da sessão
  cores: Partial<Record<Articulacao, Cor>>
}
