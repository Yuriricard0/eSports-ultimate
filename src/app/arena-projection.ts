import {tacticalMaps,type TacticalMap} from '../game-core/match-tactics.ts';
import {mobaLanes} from '../game-core/moba-tracking.ts';

type Point=[number,number];
// Cada chave identifica um vértice da planta em porcentagem. O valor é a posição
// do mesmo cruzamento na ilustração de 640 × 400, compartilhada por rotas e pontos.
const anchors:Record<string,Record<string,Point>>={
 mirage:{'9,76':[43,286],'35,76':[203,286],'53,57':[336,194],'75,72':[472,263],
   '91,57':[583,195],'20,44':[107,148],'25,24':[151,59],'65,23':[417,63]},
 inferno:{'10,52':[48,179],'34,67':[194,241],'50,65':[285,235],'75,71':[477,260],
   '92,39':[585,125],'30,35':[170,100],'45,37':[277,116],'66,21':[421,48],'73,43':[456,130]},
 nuke:{'10,25':[66,60],'34,25':[217,60],'45,45':[286,135],'62,32':[391,87],
   '88,29':[569,77],'20,69':[122,245],'48,74':[307,261],'68,77':[432,273]},
 ancient:{'50,91':[320,358],'22,67':[125,249],'29,30':[182,96],'51,10':[320,20],
   '78,65':[514,250],'72,27':[458,95],'49,51':[319,184]},
 anubis:{'12,28':[78,87],'34,31':[218,100],'51,47':[318,167],'75,26':[467,96],
   '88,56':[560,202],'15,59':[93,217],'28,69':[177,259],'65,79':[411,296],'45,68':[280,266]},
};

// Projeção da câmera de Eternity. Trilhas, acontecimentos e atletas usam o mesmo deslocamento.
export const valleyTransform='translate(0 -29)';

export function projectArena(map?:TacticalMap){
 if(!map)return {illustrated:true,paths:mobaLanes,sites:[]};
 const original=tacticalMaps.find(item=>item.id===map.id);
 const points=anchors[map.id];
 const illustrated=!!original&&!!points&&(original===map||(
   JSON.stringify(original.paths)===JSON.stringify(map.paths)&&JSON.stringify(original.sites)===JSON.stringify(map.sites)))
   &&[...map.sites,...map.paths.flat()].every(vertex=>points[vertex.join(',')]);
 const project=([x,y]:Point):Point=>illustrated?points[x+','+y]:[x*6.4,y*4];
 return {illustrated,paths:map.paths.map(path=>path.map(project)),sites:map.sites.map(project)};
}
