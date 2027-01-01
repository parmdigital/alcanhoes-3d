# 03. Regras de trabalho

## 1. Um coordenador, um ajudante
1. A Conta A coordena: planeia, constrói, escreve as tarefas do ajudante e revê-as.
2. A Conta B faz só as tarefas de `tasks/B.md` e edita só os ficheiros que cada uma indica. Se não houver tarefa, para.
3. Uma tarefa do ajudante é pequena e fechada: objetivo, ficheiros exatos, uma verificação que a prova. Nada em `tasks/A.md` pode ficar à espera dela.
4. A Conta A não consegue falar com a Conta B. É o humano que diz à B que tarefa fazer. O resto passa pelo repositório.
5. A tarefa fica a `done` dentro do próprio pull request: integrado quer dizer feito. O humano atualiza `tasks/GATES.md`, também com um pull request pequeno, porque o `main` está protegido.
6. Depois da G0, `src/contracts/` só muda com um pull request `[CONTRACT]` pequeno, um aberto de cada vez, verificado com o agente `reviewer`.
7. Os documentos em inglês são a referência. Em cada porta, a Conta A atualiza em `docs/pt/` o que mudou.
8. O trabalho vai para o ajudante por ser secundário, não por uma conta ainda ter utilização.

## 2. Ramos e pull requests
1. Uma tarefa, um ramo, um pull request. Nome: `a/A1.1-osm-converter`.
2. Menos de cerca de 400 linhas alteradas, sem contar ficheiros gerados. Se for maior, divide-se.
3. Antes de abrir: juntar o `main` mais recente ao ramo e passar `npm run check`.
4. A descrição diz: tarefa, o que mudou, como testar, o que ficou por fazer.
5. Só o humano integra (merge).

## 3. Série ou paralelo
Em paralelo só se **tudo** for verdade:
- as peças tocam em ficheiros diferentes;
- nenhuma precisa do resultado da outra;
- cada uma tem a sua verificação;
- ambas estão bem definidas, sem perguntas em aberto.

Caso contrário, em série. Sempre em série: contratos, `main.ts`, dependências, portas, correção de erros.

## 4. Subagentes
1. Primeiro a sessão principal. Um subagente gasta os seus próprios tokens.
2. No máximo 2 ao mesmo tempo por conta. Nunca lançam outros.
3. Dar a cada um: objetivo, ficheiros exatos, verificação, tamanho da resposta.
4. Devolvem um resumo, nunca registos (logs) nem ficheiros inteiros.
5. Sem equipas de agentes (agent teams) neste projeto.

## 5. Orçamento
As percentagens são um ponto de partida. Ajusta-as depois da primeira semana.

| Quando | Fazer |
|---|---|
| Início da sessão | Correr `/usage`. Acima de 70% do limite da sessão: só acabar ou rever |
| Tarefa nova | `/clear`. Uma tarefa, uma sessão |
| Sessão longa, mesma tarefa | `/compact` numa pausa natural |
| 80% do limite da sessão | Não começar nada novo. Commit, push e nota de passagem |
| 60% do limite semanal a meio da semana | Só tarefas de que a próxima porta precisa |
| O mesmo erro duas vezes | Parar e perguntar |

Modelo por trabalho:
- **Haiku:** procurar, correr testes.
- **Sonnet:** construção normal. É o modelo por omissão.
- **Opus:** contratos, terreno, física do carro, sistema de missões, revisões nas portas.

Poupar tokens:
- Indicar o ficheiro e a função em vez de "vê o projeto".
- Nunca ler `data/` (exceto as fotos em `data/reference/` de que a tarefa precisa), `public/data/`, `dist/` ou `docs/pt/`.
- Tratar dados com scripts. Não colar dados no chat.
- Modo de plano primeiro nas tarefas marcadas Opus.
- Captura de ecrã só para verificar algo visual, uma de cada vez.

## 6. Quando está pronto
- [ ] O "Pronto quando" do plano é verdade
- [ ] `npm run check` passa
- [ ] Só mudaram ficheiros próprios
- [ ] `CREDITS.md` atualizado se entraram dados ou recursos
- [ ] Ficheiro de tarefas e nota de passagem atualizados

## 7. Explicar
O dono do projeto já programou um pouco. Em cada pull request, explicar em duas ou três frases simples o que o código faz e porquê.
