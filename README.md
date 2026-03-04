# MindEase (Mobile) --- Acessibilidade Cognitiva

Aplicativo mobile do **MindEase**, desenvolvido para complementar a
versão web e oferecer ferramentas de organização e foco com
**acessibilidade cognitiva**.

------------------------------------------------------------------------

# ✨ Funcionalidades

## Painel Cognitivo Personalizável

Permite adaptar a interface conforme as necessidades cognitivas do
usuário.

Inclui:

-   complexidade da interface (simple, medium, detailed)
-   modo foco
-   resumo ou detalhamento de informações
-   ajustes de contraste
-   ajustes de espaçamento
-   ajustes de tamanho de fonte

Preferências são persistidas para manter consistência de uso.

------------------------------------------------------------------------

## Organizador de Tarefas

Sistema baseado em **Kanban simplificado** para organização de
atividades.

Inclui:

-   criação de tarefas
-   checklist
-   movimentação entre etapas
-   organização visual clara

------------------------------------------------------------------------

## Timer Pomodoro

Ferramenta de foco baseada em ciclos de trabalho.

Características:

-   iniciar timer
-   pausar timer
-   retomar timer
-   interface calma e sem urgência visual

------------------------------------------------------------------------

## Perfil e Configurações

O usuário pode gerenciar:

-   dados de perfil
-   preferências cognitivas
-   ajustes de interface
-   rotinas

------------------------------------------------------------------------

# 🧱 Arquitetura

Stack principal:

-   React Native
-   TypeScript
-   Firebase
-   Hooks customizados
-   Componentização reutilizável

------------------------------------------------------------------------

# 📁 Estrutura do Projeto

    src

    hooks/
    lib/
    navigation/
    screens/
    services/
    ui/

### Descrição das pastas

**hooks**\
Hooks reutilizáveis da aplicação.

**lib**\
Funções utilitárias e helpers.

**navigation**\
Configuração de rotas e navegação.

**screens**\
Telas principais da aplicação.

**services**\
Integração com APIs e Firebase.

**ui**\
Componentes visuais reutilizáveis.

------------------------------------------------------------------------

# 🚀 Como rodar o projeto

## Pré-requisitos

-   Node.js 18+
-   Ambiente React Native configurado (Expo ou CLI)

------------------------------------------------------------------------

## Instalar dependências

``` bash
npm install
```

ou

``` bash
yarn
```

------------------------------------------------------------------------

## Variáveis de ambiente

Crie um arquivo:

    .env

Adicione:

``` env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

------------------------------------------------------------------------

## Rodar o projeto

Se estiver usando **Expo**:

``` bash
npm run start
```

Se estiver usando **React Native CLI**:

``` bash
npm run android
```

ou

``` bash
npm run ios
```

------------------------------------------------------------------------

# 🧪 Testes

Testes recomendados:

-   Unit tests com Jest
-   Testes de componentes
-   Testes de acessibilidade

Executar:

``` bash
npm test
```

------------------------------------------------------------------------

# 🔗 Consistência Web e Mobile

As duas aplicações seguem os mesmos princípios:

-   interface previsível
-   redução de estímulos
-   controle de complexidade
-   persistência de preferências
-   foco em organização de tarefas

