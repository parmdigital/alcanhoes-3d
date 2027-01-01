# 05. Ferramentas

## Programas
| Ferramenta | Para quê | Quem |
|---|---|---|
| Git e GitHub | Repositório comum, pull requests, CI | A, B, H |
| Node 24, npm | Correr tudo. O suporte do Node 22 acaba a 2027-04-30 | A, B |
| Vite, TypeScript, three.js | O jogo | A |
| Vitest | Testes | A, B |
| `proj4`, `geotiff` | Converter coordenadas, ler ficheiros LiDAR | A |
| glTF Transform | Comprimir modelos | A |
| Blender (gratuito) | Marcos | H, A |
| Sem biblioteca de física | Andar e conduzir usam `heightAt` e os contornos dos edifícios. Só se volta a pensar nisto se o carro da B2.1 ficar mau | A |

Só se acrescenta uma biblioteca quando a tarefa precisa. Perguntar primeiro.

## Agentes em `.claude/agents/`
| Agente | Modelo | Pode editar | Uso |
|---|---|---|---|
| `Explore` | Haiku | Não | Procurar. Substitui o agente incluído por um mais barato |
| `builder` | Sonnet | Só os ficheiros indicados | Uma peça pequena |
| `tester` | Haiku | Não | Correr verificações, comunicar falhas |
| `reviewer` | Opus | Não | Pull requests de contrato e de porta |

Exemplo de um bom pedido:

> Usa dois agentes builder em paralelo. Builder 1: minimapa, só `src/ui/minimap.ts` e `tests/play/minimap.test.ts`. Builder 2: medidor de desempenho, só `src/ui/perf.ts` e `tests/play/perf.test.ts`. Cada um corre o seu ficheiro de testes e responde em 15 linhas.

## Comandos do Claude Code
| Comando | Para quê |
|---|---|
| `/usage` | Limites e o que os está a gastar |
| `/context` | O que enche o contexto |
| `/clear` | Começar limpo a tarefa seguinte |
| `/compact` | Resumir uma sessão longa |
| `/model`, `/effort` | Mudar o modelo ou a profundidade de raciocínio |
| `/rewind` | Voltar a um ponto anterior |
| `/mcp` | Desligar conectores que não usas |

## Local ou nuvem
| Usar | Quando |
|---|---|
| **Claude Code local** | Por omissão. Mais barato, aplica `.claude/settings.json`, vê `data/raw/` e o teu browser |
| **Thread do Projeto na nuvem** | Estás longe do computador, ou a tarefa não precisa de ficheiros locais. Uma thread de cada vez |

Um Projeto gasta mais do teu plano do que uma sessão única, porque o coordenador e cada thread gastam tokens.
