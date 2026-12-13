import React,{useEffect,useRef,useState}from'react';
import{DotLottieReact}from'@lottiefiles/dotlottie-react';
import{extraLuxuryGifts,extraStoreDrops}from'./catalog-data.js';
import{ArrowUpRight,Check,FileJson,Flag,Image,Link2,LoaderCircle,Play,Plus,ShieldCheck,Sparkles,Trash2,Upload,X}from'lucide-react';

export function detectAnimationType(url='',explicit='AUTO'){
  if(explicit&&explicit!=='AUTO')return explicit;
  const clean=String(url).split('#')[0].split('?')[0].toLowerCase();
  if(clean.endsWith('.svga'))return'SVGA';
  if(clean.endsWith('.json')||clean.endsWith('.lottie'))return'LOTTIE';
  if(clean.endsWith('.gif'))return'GIF';
  if(clean.endsWith('.mp4'))return'VIDEO';
  if(clean.endsWith('.png')||clean.endsWith('.webp'))return'IMAGE';
  return'AUTO';
}

export function AnimationRenderer({url,animationType='AUTO',loop=true,onComplete,className=''}){
  const canvasRef=useRef(null),[error,setError]=useState('');
  const type=detectAnimationType(url,animationType);
  useEffect(()=>{
    if(type!=='SVGA'||!url)return;
    let disposed=false,player=null;
    setError('');
    (async()=>{
      try{
        const {Downloader,Parser,Player}=await import('svga-web');
        const downloader=new Downloader();
        const parser=new Parser();
        player=new Player(canvasRef.current);
        player.set({loop:loop?0:1,cacheFrames:true});
        if(onComplete)player.$on('end',onComplete);
        const fileData=await downloader.get(url);
        const svgaData=await parser.do(fileData);
        if(disposed)return;
        await player.mount(svgaData);
        if(!disposed)player.start();
      }catch(e){if(!disposed)setError(e?.message||'Could not load this SVGA asset. Check the file and its cross-origin access.')}
    })();
    return()=>{disposed=true;try{player?.stop();player?.clear()}catch{}}
  },[url,type,loop,onComplete]);
  if(!url)return <div className={`animation-placeholder ${className}`}><Sparkles size={22}/><span>Choose an animation to preview</span></div>;
  if(type==='LOTTIE')return <div className={`animation-renderer ${className}`}><DotLottieReact key={url} src={url} autoplay loop={loop} renderConfig={{autoResize:true}}/></div>;
  if(type==='IMAGE'||type==='GIF')return <div className={`animation-renderer ${className}`}><img className="animation-image" src={url} alt="Animation preview asset"/></div>;
  if(type==='VIDEO')return <div className={`animation-renderer ${className}`}><video className="animation-video" src={url} autoPlay muted playsInline loop={loop} onEnded={!loop?onComplete:undefined}/></div>;
  if(type==='SVGA')return <div className={`animation-renderer ${className}`}>{error?<div className="animation-error"><CircleAlertIcon/><span>{error}</span></div>:<canvas ref={canvasRef} className="svga-canvas"/>}</div>;
  return <div className={`animation-placeholder ${className}`}><FileJson size={22}/><span>Use an .svga, .json, .lottie, .png or .webp URL.</span></div>;
}
function CircleAlertIcon(){return <span className="animation-alert-icon">!</span>}

export function UnifiedAnimationStage({socket}){
  const[queue,setQueue]=useState([]);const active=queue[0];
  useEffect(()=>{
    const enqueue=(detail,forcedType)=>{
      const url=detail?.animationUrl||detail?.animation_url||detail?.url;
      if(!url)return;
      const animationType=forcedType||detail.animationType||detail.animation_type||'AUTO';
      setQueue(q=>[...q,{...detail,id:`${Date.now()}-${Math.random()}`,animationUrl:url,animationType}].slice(0,64));
    };
    const unwrap=e=>e?.detail??e;
    const onAnimation=e=>enqueue(unwrap(e));
    const onSvga=e=>enqueue(unwrap(e),'SVGA');
    const onRoomJoin=e=>{const d=unwrap(e)||{};const user=d.user||d;const url=d.entryAnimationUrl||d.entry_animation_url||user.entryAnimationUrl||user.entry_animation_url;const hasTier=Number(user.vipTier||user.vip_tier||0)>0||Number(user.svipTier||user.svip_tier||0)>0;if(url||hasTier)enqueue({animationUrl:url||'/animations/frame-loop.json',animationType:d.animationType||user.animationType||'AUTO',label:`${user.username||user.name||'A guest'} joined the room`})};
    window.addEventListener('room:play_animation',onAnimation);
    window.addEventListener('room:play_svga',onSvga);
    window.addEventListener('room:join',onRoomJoin);
    socket?.on?.('room:play_animation',onAnimation);
    socket?.on?.('room:play_svga',onSvga);
    socket?.on?.('room:join',onRoomJoin);
    return()=>{window.removeEventListener('room:play_animation',onAnimation);window.removeEventListener('room:play_svga',onSvga);window.removeEventListener('room:join',onRoomJoin);socket?.off?.('room:play_animation',onAnimation);socket?.off?.('room:play_svga',onSvga);socket?.off?.('room:join',onRoomJoin)};
  },[socket]);
  useEffect(()=>{
    if(!active)return;
    const id=active.id;let done=false;
    const finish=()=>{if(done)return;done=true;setQueue(q=>q[0]?.id===id?q.slice(1):q.filter(x=>x.id!==id))};
    const timer=setTimeout(finish,Math.max(2400,Math.min(8000,Number(active.durationMs)||5200)));
    return()=>{clearTimeout(timer);done=true};
  },[active?.id]);
  if(!active)return null;
  return <div className="unified-animation-stage" aria-live="polite" aria-label={active.label||'Room animation'}><AnimationRenderer key={active.id} url={active.animationUrl} animationType={active.animationType} loop={false}/><span className="stage-caption">{active.label||active.giftName||active.sender?.username||'A gift for the room'}{active.comboCount>1?` ×${active.comboCount}`:''}</span></div>;
}

export function AvatarFrameBadge({children,animationUrl='/animations/frame-loop.json',animationType='LOTTIE'}){
  return <span className="avatar-frame-badge"><span className="avatar-frame-content">{children}</span><AnimationRenderer url={animationUrl} animationType={animationType} loop className="avatar-frame-animation"/></span>;
}

const sampleAssets=[
  {id:'seed-rose',name:'Rose Bloom',kind:'Gift effect',animationType:'LOTTIE',url:'/animations/gift-bloom.json',icon:'🌹'},
  {id:'seed-car',name:'Sports Car Entrance',kind:'Entry effect',animationType:'SVGA',url:'/animations/sports-car-placeholder.svga',icon:'🏎️'},
  {id:'seed-dragon',name:'Dragon Celebration',kind:'Gift effect',animationType:'LOTTIE',url:'/animations/dragon-burst.json',icon:'🐉'},
  {id:'seed-frame',name:'Starlight Avatar Frame',kind:'Avatar frame',animationType:'LOTTIE',url:'/animations/frame-loop.json',icon:'✨'},
  {id:'seed-name',name:'Moonlit Name Tag',kind:'Name tag',animationType:'LOTTIE',url:'/animations/frame-loop.json',icon:'🌙'},
  {id:'seed-vip',name:'VIP Gold Crown',kind:'VIP',animationType:'LOTTIE',url:'/animations/gift-bloom.json',icon:'👑'},
  {id:'seed-svip',name:'SVIP Celestial Aura',kind:'SVIP',animationType:'LOTTIE',url:'/animations/dragon-burst.json',icon:'💎'},
  {id:'seed-badge',name:'Diamond Member Badge',kind:'Badge',animationType:'LOTTIE',url:'/animations/frame-loop.json',icon:'💠'},
];

export function AnimationManager({notify=()=>{}}){
  const[assets,setAssets]=useState(()=>{try{return JSON.parse(localStorage.getItem('lol-animation-assets'))||sampleAssets}catch{return sampleAssets}});
  const[name,setName]=useState('New animation');const[kind,setKind]=useState('Gift effect');const[url,setUrl]=useState('');const[type,setType]=useState('AUTO');const[token,setToken]=useState('');const[busy,setBusy]=useState(false);const[status,setStatus]=useState('');const[fileName,setFileName]=useState('');const[fileInput,setFileInput]=useState(null);const[tab,setTab]=useState('Catalog');const effectiveType=detectAnimationType(url,type);
  useEffect(()=>{try{localStorage.setItem('lol-animation-assets',JSON.stringify(assets));window.dispatchEvent(new Event('lol:catalog-updated'))}catch{}},[assets]);
  const chooseFile=e=>{const file=e.target.files?.[0];if(!file)return;const ext=file.name.toLowerCase().split('.').pop();if(!['svga','json','lottie','png','webp','gif','mp4'].includes(ext)){setStatus('Allowed: .svga, .json, .lottie, .gif, .mp4, .png and .webp');return}setFileInput(file);setFileName(file.name);setUrl(URL.createObjectURL(file));setType(ext==='svga'?'SVGA':['json','lottie'].includes(ext)?'LOTTIE':ext==='gif'?'GIF':ext==='mp4'?'VIDEO':'AUTO');setStatus('Local preview ready. Paste an active staff JWT to upload this file to the server.')};
  const upload=async()=>{if(!fileInput)return setStatus('Choose an asset file first.');if(!token.trim())return setStatus('Paste an active Main Admin or Official bearer token to upload.');setBusy(true);setStatus('Uploading securely…');try{const form=new FormData();form.append('file',fileInput);const res=await fetch('/api/admin/upload-animation',{method:'POST',headers:{Authorization:`Bearer ${token.trim()}`},body:form});const data=await res.json();if(!res.ok)throw new Error(data.error||'Upload failed');setUrl(data.url);setType(data.animationType||'AUTO');setStatus(`Uploaded ${data.originalName} · detected ${data.detectedType}`);notify('Animation asset uploaded')}catch(e){setStatus(e.message)}finally{setBusy(false)}};
  const saveAsset=()=>{if(!name.trim()||!url.trim()){setStatus('Add an asset name and a direct animation URL first.');return}if(url.startsWith('blob:')){setStatus('Upload this local preview first, or paste a persistent direct URL before saving.');return}const next={id:`asset-${Date.now()}`,name:name.trim(),kind,animationType:type,url:url.trim(),icon:kind==='Entry effect'?'🚘':kind==='Avatar frame'?'✨':kind==='Name tag'?'🏷️':kind==='VIP'?'👑':kind==='SVIP'?'💎':kind==='Badge'?'🏅':'🎁'};setAssets(a=>[next,...a]);setStatus('Asset saved in this browser catalog. Connect the catalog API for shared server persistence.');notify('Animation added to catalog')};
  const testRoom=asset=>{window.dispatchEvent(new CustomEvent('room:play_animation',{detail:{animationUrl:asset.url,animationType:asset.animationType,label:asset.name}}));notify('Animation queued in the room stage')};
  const remove=id=>{setAssets(a=>a.filter(x=>x.id!==id));notify('Asset removed from this demo catalog')};
  return <section className="animation-admin"><div className="anim-admin-head"><div><span className="section-overline">GIFTS · ENTRY EFFECTS · FRAMES</span><h2>Hybrid animation studio</h2><p>Upload or link Lottie, SVGA, GIF, MP4 and WebP assets. Preview, test in a room, and manage the catalog.</p><div className="catalog-scale"><span><b>{extraLuxuryGifts.length.toLocaleString()}+</b> luxury gifts</span><span><b>{extraStoreDrops.filter(x=>x.category==='Frames').length}+</b> frames</span><span><b>{extraStoreDrops.filter(x=>x.category==='Entry').length}+</b> entries</span><span><b>{extraStoreDrops.filter(x=>x.category==='Name tags').length}+</b> name-tag colorways</span></div></div><div className="anim-type-pills"><span><b className="type-dot lottie-dot"/> Lottie / dotLottie</span><span><b className="type-dot svga-dot"/> SVGA</span><span><b className="type-dot gif-dot"/> GIF</span><span><b className="type-dot video-dot"/> MP4</span><span><b className="type-dot image-dot"/> WebP</span></div></div><div className="animation-admin-tabs"><button className={tab==='Catalog'?'active':''} onClick={()=>setTab('Catalog')}>Asset catalog <span>{assets.length}</span></button><button className={tab==='Add asset'?'active':''} onClick={()=>setTab('Add asset')}><Plus size={14}/> Add asset</button></div>{tab==='Catalog'?<div className="anim-catalog">{assets.map(a=><article className="anim-asset-card" key={a.id}><div className="anim-asset-preview"><span className="anim-asset-emoji">{a.icon}</span><AnimationRenderer url={a.url} animationType={a.animationType} loop className="anim-card-player"/><span className={`anim-format ${a.animationType.toLowerCase()}`}>{a.animationType==='LOTTIE'?'LOTTIE':a.animationType}</span></div><div className="anim-asset-info"><div><span className="section-overline">{a.kind}</span><h3>{a.name}</h3></div><small className="anim-url" title={a.url}>{a.url}</small><div className="anim-asset-actions"><button onClick={()=>testRoom(a)}><Play size={13}/> Test in room</button><button title="Remove from local demo catalog" className="anim-remove" onClick={()=>remove(a.id)}><Trash2 size={13}/></button></div></div></article>)}</div>:<div className="anim-editor-layout"><div className="anim-editor"><div className="anim-form-title"><div className="anim-form-icon"><Sparkles size={17}/></div><div><b>New animation asset</b><small>One asset can be attached to gifts, store items, or profile frames.</small></div></div><label className="anim-label">Asset name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Golden car entrance"/></label><div className="anim-form-split"><label className="anim-label">Usage<select value={kind} onChange={e=>setKind(e.target.value)}><option>Gift effect</option><option>Entry effect</option><option>Avatar frame</option><option>Name tag</option><option>VIP</option><option>SVIP</option><option>Badge</option><option>Store preview</option></select></label><label className="anim-label">Format<select value={type} onChange={e=>setType(e.target.value)}><option value="AUTO">Auto-detect</option><option value="LOTTIE">Lottie / dotLottie</option><option value="SVGA">SVGA</option><option value="GIF">GIF</option><option value="VIDEO">MP4 video</option><option value="IMAGE">WebP / PNG</option></select></label></div><label className="anim-label">Animation URL<div className="anim-url-input"><Link2 size={15}/><input value={url} onChange={e=>{setUrl(e.target.value);setStatus('')}} placeholder="/uploads/animations/effect.json or https://…"/></div><small>Use a direct .json / .lottie / .svga / .gif / .mp4 / .webp asset URL. LottieFiles page URLs are not raw animation files.</small></label><div className="anim-or"><span>OR UPLOAD AN ASSET</span></div><label className="anim-dropzone"><input type="file" accept=".svga,.json,.lottie,.gif,.mp4,.png,.webp" onChange={chooseFile}/><span className="upload-icon"><Upload size={18}/></span><b>{fileName||'Choose animation file'}</b><small>.svga · .json · .lottie · .gif · .mp4 · .png · .webp · max 15 MB</small></label><div className="admin-token-box"><label className="anim-label">Staff bearer token <input type="password" value={token} onChange={e=>setToken(e.target.value)} placeholder="Paste signed MAIN_ADMIN / OFFICIAL JWT" autoComplete="off"/></label><button className="secure-upload" onClick={upload} disabled={busy||!fileInput}>{busy?<LoaderCircle className="spin" size={15}/>:<ShieldCheck size={15}/>} Upload protected file</button></div>{status&&<div className={`anim-status ${status.includes('securely')?'loading':''}`}>{status.includes('Uploaded')?<Check size={14}/>:<ShieldCheck size={14}/>}<span>{status}</span></div>}<button className="anim-save" onClick={saveAsset}><Check size={15}/> Save asset to catalog</button></div><div className="anim-live-preview"><div className="anim-preview-head"><div><span className="section-overline">LIVE PLAYER</span><h3>Test animation preview</h3></div><span className="preview-type">{effectiveType}</span></div><div className="anim-preview-canvas"><div className="preview-orbit"/><div className="preview-orbit two"/>{url?<AnimationRenderer url={url} animationType={type} loop className="anim-preview-player"/>:<div className="preview-empty"><Sparkles size={25}/><span>Your animation will appear here</span></div>}</div><div className="anim-preview-meta"><span>{name||'Untitled animation'}</span><small>{url||'Paste a URL or upload a file to preview'}</small></div><button className="preview-test-room" disabled={!url} onClick={()=>testRoom({name,url,animationType:type})}><Play size={14}/> Test Gift / Car Entry in room</button><div className="preview-note"><ShieldCheck size={14}/><span>Room-stage playback uses a non-interactive overlay so the seat grid and room controls stay clickable.</span></div></div></div> }</section>;
}
