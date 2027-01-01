# Credits and licences

Add a row in the same pull request that adds the data or asset. No row, no merge.

| What | Source | Licence | Credit shown in the game | Added by |
|---|---|---|---|---|
| Streets (`public/data/roads.json`) | OpenStreetMap, downloaded 2027-01-01 | ODbL | © OpenStreetMap contributors | A1.1 |
| Position and width of the streets (`data/road-corrections.json`, `public/data/roads.json`) | The DGT LiDAR files below, and the aerial photos. Changed: measured the centre line and the width of each street | CC BY 4.0. Name the source and say what was changed. The street data stays under the ODbL | Fonte: Direção-Geral do Território (DGT), CC BY 4.0, adaptado | A2.4 |
| Building outlines (`data/outlines.json`, `public/data/buildings.json`) | Microsoft Global ML Building Footprints, release 2026-02-03 | CDLA Permissive 2.0 | Microsoft Building Footprints | A1.1 |
| Ground heights (`public/data/terrain.bin`) | DGT LiDAR, MDT 50 cm, sheets 154259 and 154260, June 2024, downloaded 2027-01-01. Changed: joined, reduced to one height every 2 m, rounded to 1 cm. [Licence](https://snig.dgterritorio.gov.pt/rndg/srv/api/records/077a8c94-8b46-4a8a-8796-0d7fc4662f0c/formatters/xml) | CC BY 4.0. Name the source and say what was changed | Fonte: Direção-Geral do Território (DGT), CC BY 4.0, adaptado | A2.1 |
| Building heights and roofs (`public/data/buildings.json`, `tests/world/roof-heights.json`) | DGT LiDAR, MDS and MDT 50 cm, sheets 154259 and 154260, June 2024, downloaded 2027-01-01. Changed: reduced to one simple roof for each building. Same licence page as the ground heights | CC BY 4.0. Name the source and say what was changed | Fonte: Direção-Geral do Território (DGT), CC BY 4.0, adaptado | A2.2 |
| Missing buildings (`data/missing.json`, `public/data/buildings.json`) | The same DGT LiDAR files. Changed: outlines drawn from the roofs. Checked against the aerial photos below | CC BY 4.0. Name the source and say what was changed | Fonte: Direção-Geral do Território (DGT), CC BY 4.0, adaptado | A2.3 |
| Aerial photos (used for checking, not in the game) | DGT, Ortofotos 25 cm 2025, downloaded 2027-01-01. [Licence](https://snig.dgterritorio.gov.pt/rndg/srv/api/records/96d83932-f957-40d6-a2ea-3a25751c4b2d) | CC BY 4.0. Name the source and say what was changed | | |
