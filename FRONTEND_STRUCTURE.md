# Frontend Structure

## Objetivo

Padronizar o frontend desktop em uma estrutura previsivel, com separacao clara entre:

- features do produto
- UI compartilhada
- hooks compartilhados
- integracoes com Tauri
- estado global

## Estrutura

```text
src/
  components/
    ui/
      actions/         # botoes e acionadores compartilhados
      display/         # card, badge, skeleton, empty state, progress
      feedback/        # toast, modal de update e outros feedbacks globais
      forms/           # input, select, toggle e controles de formulario
      layout/          # layout estrutural compartilhado
  features/
    downloads/
    extensions/
    home/
    library/
    search/
    settings/
  hooks/               # hooks compartilhados da aplicacao
  i18n/                # traducao
  lib/                 # adaptadores e integracoes
  stores/              # estado global persistente e helpers de store
  types/               # tipos compartilhados
  App.tsx              # roteamento e bootstrap da UI
  main.tsx             # entrada do app
```

## Regras

- `src/components/ui` deve conter apenas componentes reutilizaveis e sem regra de negocio de feature.
- Dentro de `src/components/ui`, separar por responsabilidade (`actions`, `display`, `feedback`, `forms`, `layout`).
- Tudo que for especifico de uma tela ou dominio deve viver em `src/features/<feature>`.
- Cada feature pode ter `pages`, `components` e `hooks`.
- `src/hooks` deve conter apenas hooks compartilhados por varias features.
- `src/lib/tauri/*` concentra chamadas para o backend.
- `src/stores` concentra estado global, persistencia e helpers de migracao.
- Rotas em `App.tsx` devem importar paginas direto de `src/features/*/pages`.
- Evitar criar wrappers em `src/pages`. Se uma rota existe, ela pertence a uma feature.
- `src/components/ui/index.ts` deve continuar sendo a fachada publica da UI compartilhada.

## Mapeamento atual

- `home`: landing page da biblioteca
- `library`: pagina por fonte e detalhe de manga/capitulos
- `search`: fluxo de busca por URL
- `downloads`: fila e retry de downloads
- `extensions`: catalogo, instaladas e repositorios customizados
- `settings`: configuracoes desktop

## Convenções de crescimento

- Se um componente for usado por apenas uma feature, ele nao deve ir para `src/components`.
- Se um hook consultar apenas dados de uma feature, ele nao deve ficar em `src/hooks`.
- Se uma feature crescer muito, prefira subdividir internamente antes de promover codigo para pastas globais.
