const giftThemes=[
  {category:'Luxury',name:'Velvet Rose',icon:'🌹',cost:199},
  {category:'Luxury',name:'Golden Phoenix',icon:'🦅',cost:999},
  {category:'Royal',name:'Celestial Crown',icon:'👑',cost:2999},
  {category:'Vehicles',name:'Aurora Supercar',icon:'🏎️',cost:4999},
  {category:'Cosmic',name:'Moonlight Comet',icon:'☄️',cost:1599},
  {category:'Floral',name:'Crystal Peony',icon:'💐',cost:499},
  {category:'Hearts',name:'Infinite Love',icon:'💖',cost:699},
  {category:'Celebration',name:'Starlit Champagne',icon:'🍾',cost:1299},
  {category:'Fantasy',name:'Dragon’s Blessing',icon:'🐉',cost:3999},
  {category:'Treasures',name:'Ocean Diamond',icon:'💎',cost:1899},
];
const giftAnimations=['/animations/gift-bloom.json','/animations/dragon-burst.json'];
export const extraLuxuryGifts=Array.from({length:1000},(_,index)=>{
  const theme=giftThemes[index%giftThemes.length];
  const collection=Math.floor(index/giftThemes.length)+1;
  const edition=String(index+1).padStart(4,'0');
  return {id:`lux-gift-${edition}`,name:`${theme.name} · ${String(collection).padStart(3,'0')}`,icon:theme.icon,category:theme.category,coinCost:theme.cost+(Math.floor(index/100)*25),animationUrl:giftAnimations[index%giftAnimations.length],animationType:'LOTTIE',isLuxury:true};
});

const colorways=[
  ['#8d6bdd','#d6b7ff'],['#f1be68','#fff0b8'],['#6ccbc2','#c4fff0'],['#f17fa2','#ffd0df'],['#79a8ff','#cfe0ff'],['#a9825f','#f0d0a2'],['#b78ade','#f2d4ff'],['#72c98c','#d0ffd9'],['#ff8a63','#ffd4b9'],['#4fbbbd','#c0ffff'],['#db78b1','#ffd0eb'],['#9b9f48','#e8edaa']
];
const item=(id,name,category,icon,price,accent,description)=>({id,name,category,icon,price,accent,tier:category.toUpperCase(),effect:category==='Entry'?'/animations/dragon-burst.json':'/animations/frame-loop.json',type:'LOTTIE',description});
export const extraStoreDrops=[
  ...Array.from({length:36},(_,i)=>{const c=colorways[i%colorways.length];return item(`frame-drop-${i+1}`,`${['Aurora','Velvet','Starlight','Opal','Moonlit','Rosegold'][i%6]} Frame · ${String(i+1).padStart(2,'0')}`,'Frames','✨',450+i*85,c[0],'A looping colorway frame with a soft animated halo.')}),
  ...Array.from({length:36},(_,i)=>{const c=colorways[(i+4)%colorways.length];return item(`entry-drop-${i+1}`,`${['Celestial Ride','Golden Arrival','Velvet Motor','Moonbeam Coupe','Royal Drift','Aurora Cruiser'][i%6]} · ${String(i+1).padStart(2,'0')}`,'Entry','🚘',1200+i*190,c[0],'A room entrance effect with a matching animated colorway.')}),
  ...Array.from({length:36},(_,i)=>{const c=colorways[(i+7)%colorways.length];return item(`tag-drop-${i+1}`,`${['Prism','Satin','Aurora','Candy','Ocean','Sunset'][i%6]} Name Tag · ${String(i+1).padStart(2,'0')}`,'Name tags','🏷️',300+i*45,c[0],`Animated lettering with ${c[0]} color glow and shimmer.`)}),
  ...Array.from({length:7},(_,i)=>item(`vip-tier-${i+1}`,`VIP ${i+1} · ${['First Light','Golden Hour','Velvet Night','Royal Bloom','Sapphire','Celestial','Eternal'][i]}`,'VIP','👑',1200+(i+1)*1800,colorways[i%colorways.length][0],'VIP profile, chat and room-entry privileges.')),
  ...Array.from({length:5},(_,i)=>item(`svip-tier-${i+1}`,`SVIP ${i+1} · ${['Pearl','Eclipse','Empress','Galaxy','Eternal'][i]}`,'SVIP','💎',9500+(i+1)*8500,colorways[(i+3)%colorways.length][0],'Premium status, animated entrance and exclusive badge.')),
  ...Array.from({length:24},(_,i)=>item(`badge-drop-${i+1}`,`${['Diamond','Comet','Orchid','Phoenix','Pearl','Starlight'][i%6]} Badge · ${String(i+1).padStart(2,'0')}`,'Badges','🏅',550+i*130,colorways[(i+1)%colorways.length][0],'A prestige badge with a matching frame color effect.')),
];
