import {equipmentArtPaths,type EquipmentCategory,type EquipmentProduct} from '../game-core/equipment';

const categoryShapes={
 all:'M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h6v6h-6z',
 mouse:'M12 2a6 6 0 0 1 6 6v8a6 6 0 0 1-12 0V8a6 6 0 0 1 6-6zm0 3v4',
 keyboard:'M3 6h18v12H3zM6 10h2m3 0h2m3 0h2M6 14h2m3 0h7',
 headset:'M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v8H5l-2-2zm14 0h4v6l-2 2h-2z',
 monitor:'M3 4h18v12H3zm9 12v4m-5 0h10',
 computer:'M7 3h10v18H7zm3 4h4m-4 3h4m-2 6v1',
 chair:'M8 4h8v8H8zm-3 7v5h14v-5m-7 5v4m-5 1 5-1 5 1',
};

const photographedCollections=new Set(['copper','crimson','lan','titan']);

export function EquipmentCategoryIcon({category}:{category:EquipmentCategory|'all'}){
 return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d={categoryShapes[category]}/>
 </svg>;
}

export function EquipmentArt({item,priority=false}:{item:EquipmentProduct;priority?:boolean}){
 const collection=item.id.split('-').at(-1)??'';
 const standard=/^(moba|fps)-(?:[1-5]|(?:mouse|keyboard|headset|monitor|computer|chair)-[1-4])$/.test(item.id);
 const photo=standard?item.id:photographedCollections.has(collection)?item.slots[0]+'-'+collection:null;
 if(photo){
   return <img className="equipment-product-art" src={import.meta.env.BASE_URL+'assets/equipment/photography/'+photo+'.webp'}
     width={512} height={384} alt="" loading={priority?'eager':'lazy'} decoding="async"/>;
 }
 const paths=equipmentArtPaths(item);
 return <span className={'equipment-packshot'+(paths.length>1?' kit-packshot':'')}>
   {paths.map(path=><img key={path} src={import.meta.env.BASE_URL+path} alt="" loading={priority?'eager':'lazy'} decoding="async"/>)}
 </span>;
}
