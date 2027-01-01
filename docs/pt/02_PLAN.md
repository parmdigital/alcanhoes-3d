# 02. Plano por fases

**IDs:** A = mundo, B = jogo, H = tu, o humano. A letra é a área, não a conta: o coordenador faz as duas e passa peças pequenas e fechadas ao ajudante em `tasks/B.md`.
**Série** = uma de cada vez. **Paralelo** = as tarefas do mundo e do jogo não esperam umas pelas outras, por isso fazem-se por qualquer ordem.

| Fase | Resultado | Mundo e jogo | Termina com |
|---|---|---|---|
| 0. Fundação | Jogo vazio, contrato, mundo falso | Série | G0 |
| 1. Vila cinzenta | Andar entre blocos simples | Paralelo | G1 |
| 2. Terreno real e carro | Conduzir em declives reais | Paralelo | G2 |
| 3. Aspeto da vila | Ruas e luz reconhecíveis | Paralelo | G3 |
| 4. Marcos e vida | Igreja, missões, pessoas | Paralelo | G4 |
| 5. Publicar | Link público | Série | G5 |

## As tuas tarefas (H)
| ID | Tarefa | Necessária para |
|---|---|---|
| H1 | Exportar o centro da vila em openstreetmap.org e guardar como `data/raw/alcanhoes.osm`. Descarregar os contornos de edifícios da Microsoft para Portugal, para `data/raw/`: abrir https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv e usar a ligação da linha Portugal com QuadKey `033110033` (24 MB) | A1.1 |
| H2 | Registar em cdd.dgterritorio.gov.pt e descarregar para `data/raw/`: `MDT-50cm-154259-06-2024`, `MDT-50cm-154260-06-2024`, `MDS-50cm-154259-06-2024`, `MDS-50cm-154260-06-2024` e a fotografia aérea `ORTOS-2025-cog-25cm-353-1` | A2.1 |
| H3 | Fotografar 20 a 30 fachadas, portas, muros e pavimentos comuns. Os originais ficam em `data/private/`; as cópias sem GPS, caras nem matrículas ficam em `data/reference/` | A3.1 |
| H4 | Listar os marcos e fotografar cada um de todos os lados, num dia nublado. As mesmas duas pastas da H3 | A4.1 |
| H5 | Integrar os pull requests e jogar em cada porta | G0 a G5 |

`data/raw/` não está no repositório. Uma thread na nuvem não vê o teu computador: faz essas tarefas localmente.

## Fase 0: Fundação (série)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A0.1 | Vite, TypeScript, three.js, testes, `npm run check` e CI que o corre em cada pull request | `npm run check` passa na CI |
| A0.2 | `src/contracts/`, a origem e um mundo falso com uma encosta, duas ruas e dez caixas | O mundo falso aparece no browser |
| B0.1 | Rever o pull request da A0.2 ainda aberto, antes de ser integrado, com o agente `reviewer`: tem tudo o que andar, conduzir, minimapa e missões precisam? | Comentários resolvidos |

**G0:** contrato integrado. A partir daqui, só se altera com um pull request `[CONTRACT]`.

## Fase 1: Vila cinzenta (paralelo)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A1.1 | Script em `tools/`: das ruas do OpenStreetMap e dos contornos da Microsoft para um ficheiro pequeno do jogo | Os testes cobrem a conversão e dados errados, e todos os contornos de origem dentro da área escolhida estão no resultado |
| A1.2 | Ruas e edifícios em blocos simples | O traçado coincide com o mapa |
| A1.3 | Formas de colisão | Um teste automático move um ponto contra um edifício e ele para na parede |
| B1.1 | Personagem que anda e corre no mundo falso | Segue os declives e para nas paredes |
| B1.2 | Câmara que segue e evita paredes | Nunca mostra o interior de uma parede |
| B1.3 | Controlos táteis | Joga-se com dois polegares |

**G1 (série):** o mundo verdadeiro substitui o falso num pull request `[CONTRACT]` e depois corrige-se o movimento. O jogador não entra nos edifícios. *Consegues andar até à tua casa.*

## Fase 2: Terreno real e carro (paralelo)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A2.1 | Terreno a partir do modelo do solo do LiDAR | Alturas com erro até 0,5 m em 10 pontos de teste |
| A2.2 | Altura dos edifícios (superfície menos solo) e telhados simples | Nenhuma casa a flutuar ou enterrada |
| A2.3 | Comparar os contornos do mapa com o LiDAR e listar edifícios em falta | Lista entregue a ti |
| A2.4 | Corrigir as ruas com o LiDAR e a fotografia aérea | Nenhuma casa em cima de uma rua, e um carro cabe em todas menos nos becos verdadeiros |
| B2.1 | Um carro: entrar, conduzir, travar, sair | Sobe a encosta do mundo falso |
| B2.2 | Minimapa com norte e marcos | A posição está certa |
| B2.3 | Medidor no ecrã: imagens por segundo, chamadas de desenho, triângulos | Funciona no telemóvel |

**G2 (série):** o carro sobe a rua real mais íngreme e as metas de desempenho são cumpridas no teu telemóvel.

## Fase 3: Aspeto da vila (paralelo)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A3.1 | Gerador de casas: paredes brancas, barras de cor, portas, janelas | Não há duas casas vizinhas iguais |
| A3.2 | Telhados de telha, calçada, muros | Corresponde às tuas fotos |
| A3.3 | Oliveiras e vinhas, desenhadas como instâncias | As metas continuam cumpridas |
| B3.1 | Sol, sombras, céu, dia e noite | O pôr do sol fica bem visto do largo principal |
| B3.2 | Passos, carro, pássaros, sinos | O botão de silêncio funciona |
| B3.3 | Qualidade baixa, média e alta, escolhida automaticamente | Um telemóvel antigo começa na baixa |

**G3 (série):** mostra a um vizinho sem dizer que terra é. Ele reconhece-a.

## Fase 4: Marcos e vida (paralelo)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A4.1 | Um marco, das fotos ao jogo, com a receita escrita | 2 MB ou menos, bom aspeto a 5 m |
| A4.2 | Os restantes, com essa receita, um pull request cada | Todos os marcos da tua lista |
| B4.1 | Sistema de missões definido num ficheiro de dados | Uma missão nova não precisa de código novo |
| B4.2 | Entrega de pão, caça às fotos antigas, visita histórica, contrarrelógio de trator | Todas se conseguem acabar |
| B4.3 | Algumas pessoas a andar e carros a circular | Ninguém atravessa paredes |

A história e os nomes nas missões vêm de ti ou de uma fonte citada. Nunca são inventados.

**G4 (série):** jogas 20 minutos e listas os problemas. Corrigem-se só esses.

## Fase 5: Publicar (série)
| ID | Tarefa | Pronto quando |
|---|---|---|
| A5.1 | Comprimir modelos e texturas, carregar mais tarde o que está longe | Primeiro download de 15 MB ou menos |
| B5.1 | Testar em dois telemóveis e três browsers | Nenhum problema que impeça jogar |
| B5.2 | Verificar créditos, licenças, caras e matrículas | Todos os pontos de `04_SAFEGUARDS.md` marcados |

**G5:** aprovas e publicas.

## Onde os subagentes ajudam
| Situação | Usar |
|---|---|
| Procurar algo em muitos ficheiros | `Explore`, um |
| Duas peças com ficheiros separados (B2.2 e B2.3) | `builder`, dois em paralelo |
| Marcos depois do primeiro (A4.2) | `builder`, no máximo dois em paralelo |
| Antes de qualquer pull request | `tester`, um |
| Pull request de contrato ou de porta | `reviewer`, um |
| Tudo o resto | Nenhum. Faz a sessão principal |
