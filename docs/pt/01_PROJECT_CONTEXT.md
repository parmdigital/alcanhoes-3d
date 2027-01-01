# 01. Contexto do projeto

## Objetivo
Uma versão 3D realista e interativa de Alcanhões que abre a partir de um link, no computador ou no telemóvel. O jogador anda a pé e de carro na terceira pessoa, explora e faz missões pacíficas.

**Sucesso:** um vizinho reconhece a vila sem ninguém lhe dizer, e o jogo corre de forma fluida num telemóvel de gama média.

## Âmbito
- Primeira versão: cerca de 500 × 500 m do centro da vila. Só se alarga depois da Fase 5.
- Andar a pé e conduzir. O carro é simples.
- 10 a 15 marcos modelados à mão. As outras casas são geradas.
- Fora do âmbito: multijogador, contas de utilizador, interiores, violência, armas, crime.

## Dados
| Dados | Fonte | Para quê |
|---|---|---|
| Ruas | Exportação do OpenStreetMap | Traçado da vila |
| Contornos dos edifícios | Microsoft Global ML Building Footprints, bloco `033110033` (CDLA Permissive 2.0) | Traçado da vila |
| Terreno (MDT) e superfície (MDS), 50 cm | LiDAR da DGT, cdd.dgterritorio.gov.pt (registo gratuito) | Solo e altura dos edifícios |
| Fotografias aéreas | DGT | Cores do solo |
| Fotos tiradas pelo dono do projeto | Originais em `data/private/`, cópias limpas em `data/reference/` (nenhuma vai para o repositório) | Fachadas e marcos |

Não é permitido: imagens do Google Street View, Google 3D Tiles, modelos copiados de jogos.

Verificado em 2027-01-01, em 500 × 500 m à volta do ponto da vila no OpenStreetMap: o OpenStreetMap tem as ruas, mas só 5 edifícios. Os dados da Microsoft têm 275 contornos. Foram detetados automaticamente e aqui não trazem alturas, por isso casas encostadas podem aparecer num só contorno. A tarefa A2.3 compara-os com o LiDAR.

## Coordenadas
- Referência: ETRS89 / PT-TM06 (EPSG:3763), o sistema do LiDAR da DGT.
- O OpenStreetMap usa latitude e longitude (EPSG:4326). Converte-se na importação.
- Referência da vila: 39,297° N, 8,660° O. O OpenStreetMap põe o ponto da vila a 196 m daí, em 39,2958° N, 8,6583° O, junto a um local de culto. O humano confirma o centro antes da A0.2. A origem do jogo fixa-se na tarefa A0.2 e nunca mais muda.
- No jogo: 1 unidade = 1 metro, x = este, y = cima, z = sul.

## Arquitetura
```
tools/          Scripts Node: dados brutos -> ficheiros pequenos   (A)
src/world/      terreno, ruas, edifícios, plantas                  (A)
src/contracts/  tipos partilhados pelos dois lados                 (partilhado)
src/play/       personagem, carro, câmara, missões, pessoas        (B)
src/ui/         minimapa, menus, controlos táteis                  (B)
src/main.ts     liga o mundo ao jogo                               (partilhado)
```

## O contrato
Permite que as duas contas trabalhem ao mesmo tempo: a B constrói sobre um mundo falso enquanto a A constrói o verdadeiro. Ponto de partida, a fechar na A0.2:

```ts
export interface World {
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): "road" | "calcada" | "grass" | "dirt";
  colliders: readonly Collider[];
  spawnPoints: readonly SpawnPoint[];
  landmarks: readonly Landmark[];
  roads: readonly RoadSegment[];
  object: THREE.Object3D;
}
export type LoadWorld = (onProgress?: (done: number) => void) => Promise<World>;
```

## Metas de desempenho
São metas iniciais. Só se alteram numa porta.

| Medida | Meta |
|---|---|
| Telemóvel de gama média | 30 imagens por segundo ou mais |
| Computador | 60 imagens por segundo |
| Primeiro download | 15 MB ou menos |
| Chamadas de desenho (draw calls) visíveis | 200 ou menos |
| Triângulos visíveis | 500 000 ou menos |
| Um marco | 2 MB ou menos |

## Palavras que usamos
- **Porta (gate):** ponto de controlo em série. Ninguém começa a fase seguinte antes de ela passar.
- **Mundo falso (mock):** uma vila simples inventada que cumpre o contrato.
- **Marco (landmark):** edifício que as pessoas da terra reconhecem, modelado à mão.
