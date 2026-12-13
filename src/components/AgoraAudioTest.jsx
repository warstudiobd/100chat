import React,{useEffect,useState}from'react';
import{ArrowLeft,AudioLines,Check,Copy,Headphones,LogIn,LogOut,Mic,MicOff,Radio,Users,Volume2}from'lucide-react';
import{joinAgoraRoom}from'../lib/agora-audio.js';
import{supabase,supabaseConfigured}from'../lib/supabase.js';

export default function AgoraAudioTest(){
  const[session,setSession]=useState(null),[email,setEmail]=useState(''),[roomId,setRoomId]=useState(''),[connectedRoom,setConnectedRoom]=useState(''),[audio,setAudio]=useState(null),[speaker,setSpeaker]=useState(false),[mic,setMic]=useState(false),[remoteIds,setRemoteIds]=useState([]),[promoteId,setPromoteId]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    if(!supabase)return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const{data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>()=>{audio?.leave().catch(()=>{})},[audio]);

  const run=async action=>{setBusy(true);setError('');setNotice('');try{await action()}catch(e){setError(e?.message||'Something went wrong.')}finally{setBusy(false)}};
  const sendSignIn=()=>run(async()=>{
    if(!supabaseConfigured)throw new Error('Supabase browser settings are not configured.');
    if(!email.trim())throw new Error('Enter your email address.');
    const{error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:`${window.location.origin}/?audio-test=1`}});
    if(error)throw error;
    setNotice('Sign-in link sent. Open it on this device, then return to this audio test.');
  });
  const connectRoom=async room=>{
    if(!session)throw new Error('Sign in first.');
    const id=room.trim();
    const{data:joined,error:joinError}=await supabase.rpc('join_room',{p_room_id:id});
    if(joinError)throw joinError;
    if(joined!==true)throw new Error('That room is closed or full.');
    await audio?.leave().catch(()=>{});
    const rtc=await joinAgoraRoom({roomId:id,accessToken:async()=>{
      const{data,error}=await supabase.auth.getSession();
      if(error)throw error;
      return data.session?.access_token;
    },onRemoteAudio:(user,isPresent)=>setRemoteIds(current=>{
      const key=String(user.uid);
      return isPresent?[...new Set([...current,key])]:current.filter(x=>x!==key);
    }),onError:e=>setError(e?.message||'Audio connection issue.')});
    setAudio(rtc);setConnectedRoom(id);setSpeaker(rtc.role==='publisher');setMic(false);setNotice(`Connected as ${rtc.role==='publisher'?'speaker':'listener'}.`);
  };
  const connect=room=>run(()=>connectRoom(room));
  const createRoom=()=>run(async()=>{
    if(!session)throw new Error('Sign in first.');
    const{data,error}=await supabase.from('rooms').insert({owner_id:session.user.id,title:'Agora audio test',description:'Private test room',category:'Test',is_public:true,capacity:8}).select('id').single();
    if(error)throw error;
    setRoomId(data.id);await connectRoom(data.id);
  });
  const toggleMic=()=>run(async()=>{
    if(!audio)throw new Error('Join a room first.');
    const next=!mic;await audio.setMicrophoneEnabled(next);setMic(next);setNotice(next?'Microphone is on.':'Microphone is muted.');
  });
  const leave=()=>run(async()=>{
    if(audio)await audio.leave();
    if(connectedRoom)await supabase.rpc('leave_room',{p_room_id:connectedRoom});
    setAudio(null);setConnectedRoom('');setMic(false);setRemoteIds([]);setNotice('Left the audio room.');
  });
  const promote=()=>run(async()=>{
    if(!connectedRoom)throw new Error('Connect to a room first.');
    if(!promoteId.trim())throw new Error('Enter the member ID shown on their device.');
    const{data,error}=await supabase.rpc('set_room_member_role',{p_room_id:connectedRoom,p_member_id:promoteId.trim(),p_role:'speaker'});
    if(error)throw error;
    if(!data)throw new Error('That member is not currently in the room.');
    setNotice('Speaker role granted. Ask them to leave and rejoin to refresh their Agora role.');
  });
  const copyRoom=async()=>{try{await navigator.clipboard.writeText(roomId);setNotice('Room ID copied.')}catch{setNotice(`Room ID: ${roomId}`)}};
  const signOut=()=>run(async()=>{await audio?.leave().catch(()=>{});await supabase.auth.signOut();setAudio(null);setConnectedRoom('');setMic(false)});

  return <main className="agora-test-shell"><header className="agora-test-top"><a className="brand-mark" href="/">lol<span>.</span></a><span className="agora-test-badge"><AudioLines size={15}/> AUDIO CONNECTION TEST</span><a className="agora-back" href="/"><ArrowLeft size={15}/> Back to demo</a></header><section className="agora-test-card"><div className="agora-test-icon"><Headphones size={23}/></div><span className="section-overline">AGORA RTC + SUPABASE AUTH</span><h1>Try a live voice room.</h1><p className="agora-test-copy">This test uses a real signed-in session and room membership. Create a room on one device, then join with its room ID on another.</p>
    {!supabaseConfigured&&<div className="agora-test-alert">The public Supabase URL/key are missing from this build. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then redeploy.</div>}
    {!session?<div className="agora-test-form"><label htmlFor="agora-test-email">Email for a one-time sign-in link</label><div className="agora-test-input-row"><input id="agora-test-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/><button className="agora-test-primary" disabled={busy||!supabaseConfigured} onClick={sendSignIn}><LogIn size={16}/>{busy?'Sending…':'Send sign-in link'}</button></div><small>Check your inbox and open the link on this device. Your session is stored by Supabase Auth.</small></div>:<>
      <div className="agora-test-session"><span className="agora-online-dot"/><div><b>Signed in</b><small>{session.user.email||session.user.id}</small></div><button onClick={signOut} disabled={busy}><LogOut size={15}/> Sign out</button></div>
      <div className="agora-test-userid"><span>Your user ID</span><code>{session.user.id}</code></div>
      {!audio?<div className="agora-test-room-actions"><button className="agora-test-primary full" disabled={busy} onClick={createRoom}><Radio size={16}/> Create a test room</button><div className="agora-test-divider"><span>or join a room</span></div><label htmlFor="agora-room-id">Room ID</label><div className="agora-test-input-row"><input id="agora-room-id" value={roomId} onChange={e=>setRoomId(e.target.value)} placeholder="Paste a room UUID"/><button className="agora-test-secondary" disabled={busy||!roomId.trim()} onClick={()=>connect(roomId)}><Users size={15}/> Join</button></div></div>:<div className="agora-test-connected"><div className="agora-test-room-chip"><Radio size={15}/><span>Room</span><code>{connectedRoom}</code><button title="Copy room ID" onClick={copyRoom}><Copy size={14}/></button></div><div className="agora-test-audio-state"><span className="agora-online-dot"/><b>Connected as {speaker?'speaker':'listener'}</b><span><Volume2 size={14}/>{remoteIds.length} remote audio {remoteIds.length===1?'stream':'streams'}</span></div><div className="agora-test-controls"><button className={`agora-test-mic ${mic?'mic-live':''}`} disabled={busy||!speaker} onClick={toggleMic}>{mic?<Mic size={18}/>:<MicOff size={18}/>} {speaker?(mic?'Mute microphone':'Turn on microphone'):'Host must grant you a speaker seat'}</button><button className="agora-test-secondary" disabled={busy} onClick={leave}>Leave room</button></div>{speaker&&<div className="agora-test-promote"><label htmlFor="promote-member">Host: grant speaker seat by member user ID</label><div className="agora-test-input-row"><input id="promote-member" value={promoteId} onChange={e=>setPromoteId(e.target.value)} placeholder="Member user UUID"/><button className="agora-test-secondary" disabled={busy||!promoteId.trim()} onClick={promote}><Check size={15}/> Promote</button></div></div>}</div>}
    </>}
    {notice&&<div className="agora-test-notice">{notice}</div>}{error&&<div className="agora-test-error">{error}</div>}
    <div className="agora-test-footnote"><span>Secure by design</span><p>Tokens are issued only to signed-in room members. The Agora certificate stays on the API server. Never share it with another user.</p></div></section></main>;
}
