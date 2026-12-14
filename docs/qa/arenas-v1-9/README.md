# Arenas de Ultimate eSports Manager

[Visão das seis arenas](arenas.png) · [Mapa ampliado](ampliado.png) · [Rotas](inferno-rotas.png) · [Escolha no amistoso](preparo-1366.png)

O jogo carrega uma ilustração WebP por arena. As camadas SVG mostram as posições e a vida do MOBA, os marcos registrados, os pontos A e B e o estado do round no FPS. A iluminação ambiente de Eternity respeita a preferência de movimento reduzido. Nenhuma posição de atleta foi criada para o FPS.

O botão **Rotas** destaca a planta. O ícone ao lado amplia a arena, preservando placar, tempo e controles da transmissão. Esc fecha a ampliação. Uma partida com geometria diferente da arte usa a planta gravada. O modo esquemático também entra em ação se a imagem estiver indisponível.

## Verificação

Em partidas simuladas com equipes de teste, as seis arenas foram abertas no Edge em 1366×768 e 1920×1080. O teste conferiu carregamento, navegação por teclado, redução de movimento, rotas, ampliação, avanço do replay, fechamento com Esc e seleção de mapa no amistoso. A montagem de seis capturas oculta os botões flutuantes para exibir toda a arte.

Passaram 34 testes de partidas e transmissão, o build e a verificação de 585 arquivos offline. O pacote offline tem 80,87 MiB, dos quais 3,86 MiB são as novas artes. O Vite ainda sinaliza pacotes JavaScript acima de 500 kB.

## Criação das artes

As referências foram plantas originais desenhadas com os vértices do simulador. A ferramenta integrada de geração de imagens criou as seis ilustrações, depois codificadas em WebP. Os arquivos estão em [public/arenas/atlas](../../../public/arenas/atlas/).

Cada solicitação usou a instrução comum, seguida pela instrução de FPS quando aplicável e pela direção de arte da arena.

### Instrução comum

Create a single finished playable full-bleed environment background for a premium original PC esports management game. Wide landscape 16:10. Use the supplied image ONLY as a strict spatial blockout, fill the entire canvas. Match its exact overhead composition, no tilt of the floor plane, no horizon, no rotation, no crop, no border. This must look like a lush high production 3D game environment seen from directly overhead with a subtle view of the sides of structures for depth, art directed hand-painted stylized realism, physically coherent, beautiful bounced light, cast shadows, deep ambient occlusion and very clear silhouettes. A few LARGE iconic landmarks, distinctive materials, strong designed lighting, coherent complex, rich lived-in environmental storytelling, no repetitive stamps, no flat color fields, no map outlines, no schematic, no road graphics. Crisp, designed and legible at game scale. No typography or numbers, HUD, text, labels, markers, outlines, watermarks, signs, symbols, characters or vehicles.

### Instrução de FPS

Translate the cream network exactly into the open traversable ground of a dense arena between buildings and walls. Wide empty pedestrian alleys, steps and sunken walks with natural slight variation, keep the CENTERLINES, all path intersections and two pale squares exactly where they are. Replace the two pale squares with beautiful open paved plazas of the same size, flush with alley surface, dressed edges and empty centers. Absolutely no letters, geometric site marks, artificial bright strips, lines or black outlines remain. Replace all the colored space inside and around paths with contiguous architecture, walled rooms, dramatic landscaping or drop-offs, filling right out to image edges. NO little individual houses scattered on flat ground, no street map. The varied walls define the edges of walkable areas, the lighter play space is always easy to read against shade.

### [Arena de Eternity](../../../public/arenas/atlas/eternity.webp)

Build an enchanted high fantasy MOBA valley with an intricate ancient forest, bioluminescent turquoise river and impressive blue and red magical citadels. Directly follow the attached color key layout. The THREE connected khaki lanes become mossy warm pale ruined stone paths, exactly matching these lane positions, with small defensive spires on their edges. Cyan becomes glittering water with rocks, falls at edges, carved bridges at all three crossings. The huge pale blue disk at lower left becomes a circular majestic silver ivory fortress with brilliant azure glowing crystal core and waterfalls. The upper right coral disk becomes an equally magnificent dark volcanic citadel with blazing crimson crystal core, lava and spires. Both must be rendered in the world. Purple and orange spots become much smaller recessed, unoccupied stone-ringed clearings among cliffs by the water with faint violet and amber magic respectively, no discs or symbols. All dark green becomes layered dense forested highlands, varied dark jade and indigo conifers and rocks, scattered pink trees and blue fireflies, connecting jungle paths, distinct raised cliffs, dappled pools of golden late afternoon light through the tree canopy. Atmospheric, cinematic saturated teal against gold, cool blue lower left and warm red upper right. Match all positions precisely. This is a new world and new architecture. No graphic shapes left.

### [Inferno](../../../public/arenas/atlas/inferno.webp)

A dusky Italian cliffside town festival, ancient stone and warm amber lights at blue hour, chunky deep Tuscan terracotta tiled roofs and plaster facades honey, ochre and faded rose with shutters, old church bell tower, vines, old olive trees, cypresses in garden cloisters, a large lavish moonlit tiered fountain tucked in the central garden, strings of tiny golden lights, little covered market stalls and striped awnings. The alleys are cool slate-blue flagstones in pools of warm lantern light. A sliver of deep cobalt sea over a stone sea wall on the bottom left edge. Magical blue and orange color contrast, romantic, strong depth, tactile details.

### [Mirage](../../../public/arenas/atlas/mirage.webp)

Brilliant afternoon in a North African kasbah palace complex. Walnut lattice, sun bleached peach and blush plaster, a magnificent large jewel-like cobalt-tiled dome over central-left palace surrounded by palm fronds, walled courtyards with turquoise mosaic pools, small vivid magenta bougainvillea and scarlet silk awnings at street edges. Strong amber sunlight across pale gold stone floors, deep violet-blue cast shadows and steps. Cool cyan and saffron color story. Stacked rooftops continue all the way out of frame, intimate courtyard scale.

### [Nuke](../../../public/arenas/atlas/nuke.webp)

High-tech subarctic geothermal power station at polar dusk. Layered massive brutalist blue-grey metal factory roofs, one dominant pair of huge cylindrical silver cooling towers left of center with vents and subtle steam coming out, cyan LED strips around metal gantries, exposed amber pipes, rust-orange container clusters, steel trusses and service hatches. Icy cold desaturated steel concrete and dark grating flooring catches pools of cool worklight. Thin yellow hazard edge paint in places, small snow drifts on roofs, red and amber work lights beautifully reflecting off wet concrete. Visually stunning hard surface sci-fi game art, strong graphic shapes, restrained saturated orange accents.

### [Ancient](../../../public/arenas/atlas/ancient.webp)

Forgotten jungle citadel secluded high in the cloud forest. Dominant grand stepped basalt pyramid in the upper middle framed by sacred gold carvings, lesser stone gates and overgrown crumbling walls, mossy cracked flagstone floor and large stairs, hanging roots, huge trees and ferns, blood-orange bromeliads. Hidden luminous jade pools in the lower enclosed courts, thin falls over cliffs at edges. Emerald and golden sunbeams illuminate the light walkways against beautiful dark teal-green jungle canopy, strong lush magical lost city feel. Keep the pathways open with organic environmental edges.

### [Anubis](../../../public/arenas/atlas/anubis.webp)

Gigantic riverside sandstone temple district in a sun-baked ancient desert empire at golden hour. The teal strip is a sparkling turquoise river with small ripples and reeds, stone bridges at crossings. Imposing monumental sculpted animal statues, enormous colonnades with deep directional shadows, sandstone pylons, stairs, broken obelisks, deep lapis and burnished gold beam details, cerulean hanging banners and a few date palms. Coral sand wind drifting around temple walls. Amber glowing floor with aged ochre variation, beautiful contrast of turquoise water and orange sandstone. Buildings fill all the way out to the edges.
