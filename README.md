# Treino da Família

App (PWA, funciona offline) que gera planos de treino para cada pessoa da família usando o equipamento de casa:
estação de musculação Gallant Elite X 65 kg, bicicleta ergométrica e peso do corpo.

## Rodar
```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes do motor de regras (Vitest)
npm run build      # gera dist/ (PWA)
npm run preview    # serve a build
```

## Estrutura
- `src/domain/` — regras puras e testadas: catálogo, motor do plano, semáforo da dor, regra 24 h, progressão, bike, constância, fila de dupla.
- `src/data/` — banco local (Dexie/IndexedDB) e repositório (único ponto de acesso aos dados).
- `src/ui/` — boneco animado (SVG), voz, formatação.
- `src/pages/` — telas.

O app é educativo e não substitui médico ou fisioterapeuta.
