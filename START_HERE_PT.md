# Começa aqui

Esta pasta já é o repositório, com o kit corrigido. Falta ligá-la ao GitHub e criar dois Projetos Claude, um por conta.
As instruções para colar em cada Projeto estão em `D:\3D-ALC\alcanhoes-3d-kit\alcanhoes-3d-kit\project-instructions`. Escolhe uma língua.

A Conta A constrói a vila. A Conta B constrói o jogo. Partilham ficheiros e pull requests, nunca chats.

## 1. Criar o repositório
1. Em github.com, cria um repositório vazio chamado `alcanhoes-3d`, sem README. Os Projetos precisam do github.com, não funcionam com GitLab ou Bitbucket.
2. Na PowerShell:
   ```
   cd D:\3D-ALC\alcanhoes-3d
   git add -A
   git status
   git commit -m "Add project kit"
   git remote add origin https://github.com/O-TEU-UTILIZADOR/alcanhoes-3d.git
   git push -u origin main
   ```
   O `git status` tem de mostrar `.claude/settings.json` e `.gitignore`.
3. Se a Conta B usar outro utilizador GitHub, convida-o para o repositório com permissão de escrita.

## 2. Proteger o `main` antes de começar
No repositório: **Settings > Rules > Rulesets** (ou **Branches**). Exige pull request e bloqueia force-push e eliminação. Depois da tarefa A0.1, exige também a verificação da CI. No GitHub Free, isto precisa de um repositório público.

## 3. Criar os dois Projetos
Faz isto uma vez em **cada** conta Claude. Um Projeto pertence a um só utilizador e não se partilha entre duas contas pessoais, por isso cada conta tem o seu.

1. Liga o GitHub e instala a Claude GitHub App só neste repositório.
2. Abre claude.ai/code/projects/browse e escolhe **New project**.
3. Nome: `Alcanhões 3D - A Mundo` ou `Alcanhões 3D - B Jogo`. Em **Context**, junta o repositório.
4. **Create project**. No primeiro, o Claude pode começar a trabalhar sozinho. Ignora as sugestões de configuração, sobretudo as tarefas agendadas.
5. **Project settings > General > Project instructions**: cola `INSTRUCTIONS_A` ou `INSTRUCTIONS_B`.
6. No mesmo sítio, **desliga** "Continue threads automatically when usage limits reset". Vem ligado e gastaria a tua janela seguinte sem perguntar.

Não precisas de carregar os ficheiros de `docs/`: as threads já os leem no repositório.

**Não aparece New project?** Os novos Projetos podem ainda não estar ativos na tua conta. Cria um projeto normal em claude.ai/projects, cola as mesmas instruções, junta `docs/en` ou `docs/pt` como conhecimento e programa no Claude Code local.

## 4. Preparar o Claude Code local (a forma mais barata de trabalhar)
1. Em cada clone, cria `CLAUDE.local.md` com uma linha:
   ```
   I am Account A (World).
   ```
   ou `I am Account B (Play).` O Git ignora este ficheiro.
2. As duas contas no mesmo computador? Usa um segundo clone, `D:\3D-ALC\alcanhoes-3d-b`, e uma pasta de login separada para a B:
   ```
   cd D:\3D-ALC\alcanhoes-3d-b
   $env:CLAUDE_CONFIG_DIR="$HOME\.claude-b"
   claude
   ```

## 5. Primeiras mensagens
Envia por esta ordem. Integra cada pull request antes de avançar, exceto o da A0.2: a B revê-o ainda aberto.

1. À **A**: `Faz a tarefa A0.1. Mostra-me primeiro o plano.`
2. À **A**: `Faz a tarefa A0.2. Mostra-me primeiro o plano.`
3. À **B**: `Faz a tarefa B0.1. Só revisão, não alteres código.`
4. Tu: integra o pull request da A0.2 quando os comentários estiverem resolvidos e põe G0 a `done` em `tasks/GATES.md`, com um pull request pequeno.
5. Daqui em diante, em paralelo. À **A**: `Faz a tarefa A1.1.` À **B**: `Faz a tarefa B1.1.`

Antes da A1.1, cria a pasta `data/raw` no clone da Conta A e guarda lá a exportação do mapa como `alcanhoes.osm`, junto com os contornos dos edifícios (tarefa H1).

## 6. Todos os dias
- Início: `/usage`, depois `Lê os ficheiros de tarefas e diz-me qual é a próxima.`
- Entre tarefas: `/clear`.
- Fim: `Termina a sessão como o CLAUDE.md manda.`
- Tu: integra os pull requests e joga o resultado.

## Sobre as duas contas
Cada conta deve ser usada só pelo seu dono: os termos da Anthropic proíbem partilhar o login. O kit divide o trabalho por função, não para contornar limites. Se as duas contas forem tuas, um único plano maior faz o mesmo com menos coordenação. Em caso de dúvida, consulta os termos atuais da Anthropic.
