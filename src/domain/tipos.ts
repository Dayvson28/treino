// Tipos centrais do domínio. Nada aqui depende de React ou do banco:
// são só "formatos" de dados, usados pelo motor de regras e pelas telas.

export type Objetivo = 'emagrecer' | 'hipertrofia' | 'forca' | 'condicionamento' | 'saude' | 'reabilitacao'
export type Nivel = 'iniciante' | 'intermediario' | 'avancado'
export type Sexo = 'M' | 'F'
export type Lado = 'direito' | 'esquerdo' | 'ambos'
export type Articulacao = 'ombro' | 'joelho'

/** Fase da trilha de reabilitação: 1 proteção/isometria … 4 integração total. */
export type FaseReab = 1 | 2 | 3 | 4

export type Grupo =
  | 'peito' | 'costas' | 'ombro' | 'manguito' | 'biceps' | 'triceps'
  | 'quadriceps' | 'posterior' | 'gluteo' | 'panturrilha' | 'core' | 'cardio'

export type Equipamento = 'estacao' | 'bike' | 'nenhum'
export type TipoExecucao = 'reps' | 'isometria' | 'bike'

export interface Perfil {
  id?: number
  nome: string
  avatar: string // emoji
  cor: string // cor do perfil (hex)
  anoNascimento: number
  sexo: Sexo
  pesoKg: number
  alturaCm: number
  nivel: Nivel
  objetivo: Objetivo
  diasSemana: number // 2..6
  minutosSessao: number // 20..75
  lesoes: Partial<Record<Articulacao, Lado>>
  reab: Partial<Record<Articulacao, FaseReab>>
  /** Data em que entrou na fase atual de cada articulação. */
  reabDesde: Partial<Record<Articulacao, string>>
  criadoEm: string
}

// ---------- Animação (boneco em SVG, visto de lado, virado para a direita) ----------

/**
 * Ângulos absolutos em graus: 0 = apontando para baixo, 90 = para frente (direita),
 * 180 = para cima, -90 = para trás. O quadril (x, y) é a raiz do esqueleto.
 */
export interface Pose {
  x: number
  y: number
  tronco: number
  braco: number
  antebraco: number
  coxa: number
  canela: number
  // membros do lado de lá (opcionais; se ausentes, repetem o lado de cá)
  braco2?: number
  antebraco2?: number
  coxa2?: number
  canela2?: number
}

export type Cena = 'em_pe' | 'banco' | 'chao' | 'bike' | 'parede' | 'parede_frente' | 'extensora'
export type Cabo = 'alto' | 'baixo' | 'tornozelo' | 'meio'

export interface Animacao {
  cena: Cena
  cabo?: Cabo
  a: Pose
  b: Pose
  /** 'angulo' para movimentos de frente/trás; 'posicao' para movimentos "para dentro da tela" (ex.: voador). */
  interp?: 'angulo' | 'posicao'
  isometria?: boolean
}

// ---------- Catálogo ----------

export interface Exercicio {
  id: string
  nome: string
  equipamento: Equipamento
  grupo: Grupo
  musculos: string[]
  tipo: TipoExecucao
  /** Quanto o exercício exige de cada articulação: 0 nada … 4 muito. */
  estresse: Record<Articulacao, 0 | 1 | 2 | 3 | 4>
  /** Faz parte da trilha de reabilitação desta articulação (e em quais fases). */
  reab?: { articulacao: Articulacao; fases: FaseReab[] }
  /** Carga inicial ≈ coef × peso corporal (kg), só para exercícios da estação. */
  coefCarga?: number
  /** Prescrição fixa (reabilitação/isometria/bike). Se ausente, vem do objetivo. */
  prescricaoFixa?: { series: number; repsMin?: number; repsMax?: number; segundos?: number; descanso: number }
  passos: string[]
  respiracao: string
  erros: string[]
  dica?: string
  animacao: Animacao
}

// ---------- Plano ----------

export interface ItemPlano {
  exercicioId: string
  series: number
  repsMin: number
  repsMax: number
  segundos?: number // isometria / bike (duração total)
  descanso: number // segundos
  bloco: 'aquecimento' | 'reabilitacao' | 'principal' | 'cardio'
  bike?: SessaoBike
  /** Multiplicador de carga aplicado pelo semáforo da dor / fase de reabilitação. */
  fatorCarga?: number
  /** Redução temporária só de hoje (semáforo amarelo/vermelho). Não altera a progressão. */
  fatorSemaforo?: number
  /** Explicação do porquê o item foi ajustado (transparência para o usuário). */
  motivo?: string
}

export interface SessaoPlano {
  nome: string // ex.: "Treino A — Corpo todo"
  foco: string
  itens: ItemPlano[]
}

export interface Plano {
  id?: number
  perfilId: number
  criadoEm: string
  divisao: string
  sessoes: SessaoPlano[]
  observacoes: string[]
}

// ---------- Bike ----------

export interface FaseBike {
  rotulo: string // "Leve", "Forte"…
  segundos: number
  nivel: number // nível de carga do painel
  pse: string // percepção de esforço
}

export interface SessaoBike {
  tipo: 'aquecimento' | 'continuo' | 'intervalado' | 'recuperacao'
  fases: FaseBike[]
  fcAlvo: [number, number] // bpm
}

// ---------- Execução ----------

export interface SerieFeita {
  reps?: number
  segundos?: number
  placas?: number
}

export type Esforco = 'facil' | 'ok' | 'dificil'

export interface ItemFeito {
  exercicioId: string
  series: SerieFeita[]
  esforco?: Esforco
  doeu?: Articulacao[]
  pulado?: boolean
}

export interface Treino {
  id?: number
  perfilId: number
  data: string // ISO
  sessaoNome: string
  itens: ItemFeito[]
  duracaoMin: number
  emDupla: boolean
  semaforo: Partial<Record<Articulacao, Cor>>
}

export type Cor = 'verde' | 'amarelo' | 'vermelho'

export interface Checkin {
  id?: number
  perfilId: number
  data: string
  tipo: 'pre' | '24h'
  dor: Partial<Record<Articulacao, number>> // 0..10
  inchaco: Partial<Record<Articulacao, boolean>>
  piorou?: Partial<Record<Articulacao, boolean>> // só no tipo 24h
  treinoId?: number
}

/** Estado de cada exercício para cada pessoa (carga atual e alvo). */
export interface EstadoExercicio {
  perfilId: number
  exercicioId: string
  placas: number
  repsAlvo: number
  segundosAlvo?: number
  sucessosSeguidos: number
  atualizadoEm: string
}

export interface ConfigEquipamento {
  placasKg: number[] // peso de cada placa da torre, de cima para baixo
  niveisBike: number
  voz: boolean
  velocidadeVoz: number
}

export const CONFIG_PADRAO: ConfigEquipamento = {
  placasKg: Array(13).fill(5),
  niveisBike: 8,
  voz: true,
  velocidadeVoz: 1.05,
}
