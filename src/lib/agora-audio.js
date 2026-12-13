const tokenEndpoint='/api/v1/agora/token';

async function requestRtcToken(roomId,accessTokenSource){
  const accessToken=typeof accessTokenSource==='function'?await accessTokenSource():accessTokenSource;
  if(!accessToken)throw new Error('Your sign-in session expired. Sign in again to continue.');
  const response=await fetch(tokenEndpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${accessToken}`},body:JSON.stringify({roomId})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||'Could not authorize room audio.');
  return payload;
}

// Call joinAgoraRoom from a user gesture after your auth flow has produced an access token.
export async function joinAgoraRoom({roomId,accessToken,onRemoteAudio=()=>{},onError=()=>{}}){
  if(!roomId||!accessToken)throw new Error('Sign in and choose a room before joining audio.');
  const sdk=await import('agora-rtc-sdk-ng');
  const AgoraRTC=sdk.default||sdk;
  const credentials=await requestRtcToken(roomId,accessToken);
  const client=AgoraRTC.createClient({mode:'live',codec:'vp8'});
  const role=credentials.role==='publisher'?'host':'audience';
  let microphoneTrack=null;
  let microphonePublished=false;
  let closed=false;

  client.on('user-published',async(user,mediaType)=>{
    if(mediaType!=='audio')return;
    try{await client.subscribe(user,mediaType);user.audioTrack?.play();onRemoteAudio(user,true)}catch(error){onError(error)}
  });
  client.on('user-unpublished',(user,mediaType)=>{if(mediaType==='audio')onRemoteAudio(user,false)});
  client.on('user-left',user=>onRemoteAudio(user,false));
  client.on('token-privilege-will-expire',async()=>{
    try{const next=await requestRtcToken(roomId,accessToken);if(!closed)await client.renewToken(next.token)}catch(error){onError(error)}
  });

  try{
    await client.setClientRole(role);
    await client.join(credentials.appId,credentials.channel,credentials.token,credentials.account);
  }catch(error){await client.leave().catch(()=>{});throw error}

  return{
    role,
    async setMicrophoneEnabled(enabled){
      if(closed)throw new Error('Audio session has ended.');
      if(role!=='host')throw new Error('A speaker seat is required to turn on the microphone.');
      if(enabled){
        if(!microphoneTrack)microphoneTrack=await AgoraRTC.createMicrophoneAudioTrack();
        microphoneTrack.setEnabled(true);
        if(!microphonePublished){await client.publish(microphoneTrack);microphonePublished=true;}
      }else if(microphoneTrack){
        microphoneTrack.setEnabled(false);
      }
    },
    async leave(){
      if(closed)return;
      closed=true;
      try{if(microphoneTrack){await client.unpublish(microphoneTrack).catch(()=>{});microphoneTrack.stop();microphoneTrack.close();microphoneTrack=null}}finally{await client.leave()}
    },
  };
}
