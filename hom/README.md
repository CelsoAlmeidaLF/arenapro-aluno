# ArenaPro • App do Aluno

Projeto separado do App de Gestão. Os dois conversam pelo mesmo banco Firebase (Firestore).

## O que o aluno faz
- Entra com o código da carteirinha (ex.: AP-1042) e a data de nascimento
- Carteirinha digital com QR Code que muda a cada 30 s (vale 10 min) para a chamada
- Próximo treino, aviso de falta (até 1h antes), agenda de eventos e jogos
- Frequência, mensalidades, envio de comprovante e recibos
- Mural de avisos enviados pela escolinha

## Arquivos
- `index.html`: o app inteiro (HTML/CSS/JS, bibliotecas de QR embutidas)
- `config.js`: configuração do Firebase (a mesma do projeto de Gestão)
- `manifest.webmanifest`, `sw.js`, `icon-*.png`: PWA (instalar na tela inicial e abrir offline)

## Como rodar
1. Preencha `config.js` com a config do seu projeto Firebase (a mesma da Gestão).
2. Sirva a pasta por HTTPS (ex.: no SHTTPS do celular) e abra `index.html`.
3. Sem config, o app abre em **modo demonstração** com dados de exemplo (AP-1042 / 11/02/2016).

## O que vai e volta pela Gestão
| Gestão → Aluno | Aluno → Gestão |
|---|---|
| cadastro, turma, horários, professor | aviso de falta (ap_just) |
| cobranças e baixas (recibo) | comprovante de pagamento (ap_comp) |
| avisos, eventos, jogos, treino cancelado | presença pelo QR (lido pela Gestão) |

## Design system
`design-system.css` é o design system Gramado (template Fit Systekna nas cores de campo: verde-gramado, creme, carvão e amarelo de destaque), organizado em 3 camadas como o Adobe Spectrum: primitivos (paleta), semânticos (accent, informative, positive, negative, notice, neutral; presença e resultado de jogo) e de componente (botão, barra, folha). Claro e escuro, com botão de tema. O mesmo arquivo vale para os dois apps e já está embutido no `index.html`.
