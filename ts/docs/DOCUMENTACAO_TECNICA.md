# Documentação Técnica — ArenaPro Aluno (`v2.3.0`)

**Projeto:** ArenaPro Aluno (Portal do Atleta & Responsável)  
**Repositório:** `CelsoAlmeidaLF/arenapro-aluno`  
**URL de Homologação:** https://celsoalmeidalf.github.io/arenapro-aluno/  
**Arquitetura:** Hexagonal (Ports & Adapters) · PWA Local-First  
**Data:** 2026-12-10  

---

## 1. Índice

1. [Índice](#1-índice)
2. [Apresentação](#2-apresentação)
3. [Arquitetura](#3-arquitetura)
4. [Regras de Negócio](#4-regras-de-negócio)
5. [Regras Técnicas](#5-regras-técnicas)
6. [Requisitos Funcionais](#6-requisitos-funcionais)
7. [Requisitos Não Funcionais](#7-requisitos-não-funcionais)
8. [Critérios de Aceite](#8-critérios-de-aceite)
9. [Critérios de Teste](#9-critérios-de-teste)
10. [Glossário](#10-glossário)
11. [Referências](#11-referências)

---

## 2. Apresentação

O **ArenaPro Aluno** é um aplicativo Web Progressivo (PWA) voltado para atletas e responsáveis de escolinhas de futebol. Ele conecta-se em tempo real ao ecossistema **ArenaPro Gestão** (via Firestore ou modo demonstração local) para entregar:

- **Carteirinha Digital do Atleta** com frente/verso (dados de emergência) e **QR Code dinâmico** rotativo a cada 30 segundos para registro de presença na portaria.
- **Painel Inicial** com saudação contextual, resumo de frequência, posição, camisa, próximo treino (com justificativa de falta em 1 toque), próxima mensalidade e agenda de eventos/jogos.
- **Histórico de Frequência** dos últimos 60 dias com cálculo percentual e detalhamento por treino.
- **Módulo Financeiro** com acompanhamento de mensalidades abertas/atrasadas, código Pix copia e cola, envio de comprovante e recibo digital.
- **Mural de Avisos** com indicador de mensagens não lidas.
- **Tela de Configurações (`#configuracoes`)** com personalização white-label (4 temas de clube + Campo Claro / Tático Escuro), preferências do atleta, conexão Firebase e gestão de cache/sessão.

---

## 3. Arquitetura

O aplicativo segue estritamente **Arquitetura Hexagonal (Ports & Adapters)** sem dependências de build ou frameworks pesados (Vanilla JS ES6+ + CSS Tokens), garantindo carregamento instantâneo em dispositivos móveis de entrada.

```mermaid
flowchart TD
    UI["UI Layer (index.html, AppShell.js, Icons.js, ThemeSwitcher.js, CSS)"]
    APP["Application Layer (ThemeService.js)"]
    DOM["Domain Layer (FormatUtils.js, AttendancePolicy.js, BillingPolicy.js)"]
    INFRA["Infrastructure Layer (DataLayerAdapter.js, QrVendorAdapter.js, sw.js)"]
    EXT["External (Firebase Firestore / LocalStorage / Cache API)"]

    UI --> APP
    UI --> DOM
    UI --> INFRA
    APP --> DOM
    INFRA --> EXT
```

### Mapa de Diretórios

| Camada | Arquivo | Responsabilidade |
| :--- | :--- | :--- |
| **Entrada** | `index.html` | Estrutura semântica limpa (0 `<style>` inline, 0 `<script>` inline). |
| **Domain** | `src/domain/FormatUtils.js` | Escape HTML (anti-XSS), formatação BRL/datas e normalização de código `AP-XXXX`. |
| **Domain** | `src/domain/AttendancePolicy.js` | Cálculo de frequência %, janela de 1h para justificativa e validade de 10 min do QR. |
| **Domain** | `src/domain/BillingPolicy.js` | Classificação de cobranças (`paga`, `aberta`, `atrasada`, `cancelada`) e totais. |
| **Application** | `src/application/ThemeService.js` | Normalização dos 4 temas white-label (`gramado`, `volt`, `royal`, `crimson`) e resolução claro/escuro. |
| **Infrastructure** | `src/infrastructure/DataLayerAdapter.js` | Sincronização em tempo real com Firestore, fallback local (`seed`) e geração de assinatura FNV do QR. |
| **Infrastructure** | `src/infrastructure/QrVendorAdapter.js` | Geração vetorial (SVG) de QR Code offline. |
| **Infrastructure** | `sw.js` | Service Worker (`arenapro-aluno-v5`), estratégia *network-first* com fallback offline em cache. |
| **UI** | `src/ui/Icons.js` | Catálogo centralizado de ícones Lucide SVG 24×24 (`stroke-width="2"`, `currentColor`). |
| **UI** | `src/ui/ThemeSwitcher.js` | Controlador `window.APTheme` integrado à tela de Configurações. |
| **UI** | `src/ui/AppShell.js` | Roteador hash (`#inicio`, `#carteirinha`, `#frequencia`, `#financeiro`, `#avisos`, `#configuracoes`) e renderização de views. |
| **UI / Styles** | `src/ui/styles/design-system.css` & `app.css` | Tokens canônicos ArenaPro v2.0, temas white-label e componentes mobile-native. |

---

## 4. Regras de Negócio

| ID | Regra | Detalhamento |
| :--- | :--- | :--- |
| **RN-01** | Autenticação do Atleta | O acesso exige código de matrícula (normalizado para `AP-XXXX`) e data de nascimento correspondente ao cadastro. |
| **RN-02** | QR Code Dinâmico | O payload `AP1\|<ID>\|<TS>\|<SIG>` renova automaticamente a cada **30 segundos** e possui validade operacional de **10 minutos**. |
| **RN-03** | Bloqueio de Carteirinha Inativa | Alunos com `status !== 'ativo'` exibem selo `INATIVA`, sem exibição de QR Code nem modo tela cheia. |
| **RN-04** | Prazo de Justificativa de Falta | O aluno/responsável pode avisar falta ou reverter para "Vou comparecer" até **1 hora antes** do horário de início do treino, desde que o treino não esteja cancelado. |
| **RN-05** | Cálculo de Frequência | Faltas justificadas (`J`) **não penalizam** o percentual de presença: `Presenças / (Presenças + Faltas) * 100`. |
| **RN-06** | Classificação Financeira | Cobranças com `status !== 'paga'` e `venc < hoje` são classificadas como `atrasada`; demais pendentes como `aberta`. |
| **RN-07** | Fluxo de Comprovante | Ao anexar comprovante, o status passa para `analise`; se recusado pela gestão, exibe o motivo e libera reenvio. |
| **RN-08** | Modo Demonstração | Na ausência de configuração Firebase, o app carrega dados de demonstração (`AP-1042` / `11/02/2016`) localmente sem bloquear o uso. |

---

## 5. Regras Técnicas

- **RT-01 — Zero Inline Code:** `index.html` não deve conter blocos `<style>` nem `<script>` inline (validado por teste unitário).
- **RT-02 — Prevenção contra XSS:** Toda string dinâmica interpolada no DOM deve passar por `esc()` (`&`, `<`, `>`, `"`, `'`).
- **RT-03 — Iconografia Padronizada:** Proibição absoluta de emojis como ícones de UI; uso obrigatório de SVGs Lucide 24×24 (`stroke-width: 2`, `currentColor`) via `src/ui/Icons.js`.
- **RT-04 — Design System & Temas:** Uso exclusivo de CSS Custom Properties (`--bg`, `--surface`, `--brand`, `--text`, `--border`) com suporte a `data-theme="light|dark"` e `data-club="gramado|volt|royal|crimson"`.
- **RT-05 — Versionamento Semântico (SemVer):** Incremento obrigatório em `package.json`, `sw.js` (nome do cache) e tela *Sobre* a cada `fix` (PATCH) ou `feat` (MINOR).
- **RT-06 — Persistência Local-First:** Cache de estado em `arenapro_aluno_cache`, sessão em `arenapro_aluno_id`, avisos lidos em `arenapro_lidos_<id>` e preferências em `arenapro_aluno_prefs`.

---

## 6. Requisitos Funcionais

| ID | Requisito | View / Módulo |
| :--- | :--- | :--- |
| **RF-01** | Login por matrícula (`AP-XXXX`) e data de nascimento, com opção de conectar JSON do Firebase. | `#login` |
| **RF-02** | Dashboard inicial com saudação, métricas (frequência, posição, camisa), próximo treino, mensalidade e agenda de 21 dias. | `#inicio` |
| **RF-03** | Aviso de falta com seleção de motivo e observação (até 200 caracteres) e opção de desfazer dentro do prazo. | `#inicio` |
| **RF-04** | Carteirinha digital interativa (flip 3D frente/verso), QR Code dinâmico com barra de contagem regressiva e modo tela cheia. | `#carteirinha` |
| **RF-05** | Relatório de frequência dos últimos 60 dias com contadores (`P`, `F`, `J`), mapa visual de pontos e lista dos últimos treinos. | `#frequencia` |
| **RF-06** | Gestão financeira com saldo em aberto, total pago no ano, cópia de Pix, upload de comprovante (`image/*`, `application/pdf`) e recibo copiável. | `#financeiro` |
| **RF-07** | Mural de avisos com marcação automática de leitura e badge no sino do cabeçalho. | `#avisos` |
| **RF-08** | Tela de Configurações com 4 temas de clube, modo claro/escuro, toggles de preferências, gestão de servidor Firebase, limpeza de cache e logout. | `#configuracoes` |

---

## 7. Requisitos Não Funcionais

| ID | Categoria | Requisito |
| :--- | :--- | :--- |
| **RNF-01** | Performance | Carregamento inicial sem bundle pesado (zero frameworks externos); animações aceleradas por GPU (`transform`, `opacity`). |
| **RNF-02** | Offline / PWA | Instalável na tela inicial (*Add to Home Screen*) com `manifest.webmanifest` e Service Worker `v5` para operação offline após primeira visita. |
| **RNF-03** | Responsividade | Layout *mobile-first* com suporte a *safe-area* (`viewport-fit=cover`) e navegação inferior tátil de 5 abas. |
| **RNF-04** | Acessibilidade | Uso de `aria-label`, `aria-current`, `aria-pressed`, `role="dialog"`, suporte a tecla `Escape` e contraste adequado nos modos claro e escuro. |
| **RNF-05** | Segurança | Sanitização de saída HTML (`esc`), permissões restritas de escrita no Firestore (`writable: ['just', 'comp']`) e zero vazamento de credenciais. |
| **RNF-06** | Manutenibilidade | Separação hexagonal clara em `domain`, `application`, `infrastructure` e `ui`, com suíte de testes automatizados em `node --test`. |

---

## 8. Critérios de Aceite

- **CA-01:** Usuário consegue autenticar em modo demonstração com `AP-1042` / `11/02/2016` e navegar pelas 5 abas inferiores sem erros de console.
- **CA-02:** O QR Code da carteirinha atualiza a barra de progresso a cada segundo e regenera o código a cada 30 segundos.
- **CA-03:** Ao trocar o tema do clube (`Gramado`, `Estádio Volt`, `Royal Match`, `Arena Crimson`) ou o modo (`Campo Claro` / `Tático Escuro`) em **Ajustes**, toda a interface atualiza imediatamente e persiste após recarregar a página.
- **CA-04:** Todos os ícones exibidos na interface pertencem ao catálogo Lucide SVG 24×24, sem nenhum emoji como ícone.
- **CA-05:** Nenhum recurso retorna HTTP `404` e o Service Worker instala e ativa sem erros.

---

## 9. Critérios de Teste

| Camada | Ferramenta | Escopo & Critério de Aprovação |
| :--- | :--- | :--- |
| **Sintaxe** | `node --check` | 0 erros de sintaxe em `Icons.js`, `ThemeSwitcher.js`, `AppShell.js`, `DataLayerAdapter.js`. |
| **Unitários (Domínio)** | `npm test` (`node --test test/`) | 100% PASS (`5/5`): `FormatUtils`, `AttendancePolicy`, `BillingPolicy`, `ThemeService` e invariante hexagonal do `index.html`. |
| **Runtime / E2E** | Chrome Headless CDP | 0 erros de runtime (`console.error` / `pageerror`) e 0 requisições HTTP `>= 400`. |
| **Mobile / PWA** | Navegador Mobile (GitHub Pages) | Validação visual em tela de smartphone: bottom nav, flip da carteirinha, QR tela cheia e tela **Ajustes**. |

---

## 10. Glossário

- **Arquitetura Hexagonal:** Padrão arquitetural que isola regras de negócio (`Domain`) de detalhes externos (`Infrastructure` e `UI`) por meio de portas e adaptadores.
- **FNV (Fowler–Noll–Vo):** Função de hash leve utilizada para assinatura do payload do QR Code e geração determinística de cores de avatar.
- **PWA (Progressive Web App):** Aplicação web instalável com suporte offline via Service Worker e Web App Manifest.
- **SemVer (Semantic Versioning):** Convenção `MAJOR.MINOR.PATCH` para controle de versões.
- **White-Label:** Capacidade de adaptar identidade visual (cores/temas) do aplicativo para diferentes clubes/escolinhas sem alterar código-fonte.

---

## 11. Referências

- **Repositório GitHub:** https://github.com/CelsoAlmeidaLF/arenapro-aluno
- **Homologação (GitHub Pages):** https://celsoalmeidalf.github.io/arenapro-aluno/
- **Ecossistema Integrado:** `ArenaPro Gestão` (`CelsoAlmeidaLF/arenapro-gestao`)
- **Padrão de Ícones:** Lucide Icons (`24×24`, `stroke-width="2"`)
- **Tipografia:** Space Grotesk & IBM Plex Mono (Google Fonts)
- **Diretrizes Globais Systekna:** `GEMINI.md` (Arquitetura Hexagonal, Zero-Emoji, SemVer e Design System Canônico)
