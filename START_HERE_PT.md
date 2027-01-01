# Começa aqui

Uma conta Claude, o **Mestre** (A), coordena e constrói. A segunda, o **Servente** (B), é opcional e só faz tarefas pequenas que a A escreve em `tasks/B.md`.

## Já está feito
- Repositório público no GitHub, com o `main` protegido: cada alteração precisa de um pull request.

## 1. Mestre (Conta A, coordenador)
1. Trabalha no Claude Code local, na pasta deste repositório.
2. Cria `CLAUDE.local.md` com uma linha. O Git ignora-o:
   ```
   I am Mestre, Account A (coordinator).
   ```
3. Diz que tarefa fazer, por exemplo: `Faz a tarefa A0.2. Mostra-me primeiro o plano.`

Cria a pasta `data/raw` antes da A1.1 e da A2.1 e guarda lá os ficheiros do mapa e das alturas (tarefas H1 e H2 em `docs/pt/02_PLAN.md`).

## 2. Servente (Conta B, ajudante), só quando `tasks/B.md` tiver uma tarefa
1. Se usar outro utilizador GitHub, convida-o para o repositório com permissão de escrita.
2. **Neste computador:** cria um segundo clone, com uma pasta de login separada:
   ```
   cd D:\3D-ALC
   git clone https://github.com/parmdigital/alcanhoes-3d.git alcanhoes-3d-b
   cd alcanhoes-3d-b
   $env:CLAUDE_CONFIG_DIR="$HOME\.claude-b"
   claude
   ```
   Cria lá `CLAUDE.local.md` com `I am Servente, Account B (helper).`
3. **Na nuvem:** cria um Projeto em claude.ai/code/projects/browse, junta este repositório em **Context** e cola `project-instructions/HELPER_PT.md` em **Project settings > General > Project instructions**. No mesmo sítio, **desliga** "Continue threads automatically when usage limits reset".
4. Diz-lhe: `Faz a tarefa <ID> de tasks/B.md.`

## 3. Todos os dias
- Início: `/usage`, depois `Lê os ficheiros de tarefas e diz-me qual é a próxima.`
- Entre tarefas: `/clear`.
- Fim: `Termina a sessão como o CLAUDE.md manda.`
- Tu: integra os pull requests e joga o resultado.

## Sobre as duas contas
Cada conta deve ser usada só pelo seu dono: os termos da Anthropic proíbem partilhar o login. Não uses a segunda conta para contornar limites. Em caso de dúvida, consulta os termos atuais da Anthropic.
