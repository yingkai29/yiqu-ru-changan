/* The three audition-approved UI recordings, shared by every chapter. */
(() => {
 const cues={bamboo:{file:'natural_bamboo_08.wav',gain:.20,gap:130},paper:{file:'natural_paper_09.wav',gain:.42,gap:350},bowl:{file:'natural_bowl_10.wav',gain:.13,gap:1600}};
 let ctx,master,volume=.7,serial=0,importantUntil=0;
 try{const saved=Number(localStorage.getItem('changan-ui-volume'));if(localStorage.getItem('changan-ui-volume')!==null&&Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved));}catch{}
 const buffers=new Map(),pending=new Map(),active=new Map(),last=new Map(),failures=new Set(),history=[];
 const muted=()=>window.Journey?.read().muted||false;
 function sync(){if(master)master.gain.setTargetAtTime(muted()?0:volume,ctx.currentTime,.025);}
 async function unlock(){if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=muted()?0:volume;master.connect(ctx.destination);}await ctx.resume();sync();}
 function load(type){if(!cues[type])return Promise.resolve(null);if(buffers.has(type))return Promise.resolve(buffers.get(type));if(!pending.has(type))pending.set(type,fetch('assets/sfx/'+cues[type].file).then(r=>{if(!r.ok)throw Error(type);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{buffers.set(type,b);return b;}).catch(()=>{failures.add(type);return null;}).finally(()=>pending.delete(type)));return pending.get(type);}
 function fade(type){const item=active.get(type);if(!item)return;item.gain.gain.cancelScheduledValues(ctx.currentTime);item.gain.gain.setTargetAtTime(0,ctx.currentTime,.008);try{item.source.stop(ctx.currentTime+.04);}catch{}active.delete(type);}
 function stop(){serial++;if(ctx)for(const type of [...active.keys()])fade(type);}
 async function play(type,{delay=0}={}){
  if(!cues[type]||muted()||!volume||document.hidden)return;
  const now=performance.now(),cue=cues[type];
  if(now-(last.get(type)??-Infinity)<cue.gap||(type==='bamboo'&&now<importantUntil))return;
  last.set(type,now);const token=serial;
  try{await unlock();const buffer=await load(type);if(!buffer||token!==serial||muted()||document.hidden)return;
   if(type==='paper'||type==='bowl')fade('bamboo');fade(type);
   if(type==='bowl')importantUntil=performance.now()+450;
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;gain.gain.value=cue.gain;source.connect(gain).connect(master);const item={source,gain};active.set(type,item);source.start(ctx.currentTime+delay);
   history.push({type,file:cue.file,gain:cue.gain,volume,at:performance.now()});if(history.length>120)history.shift();
   source.onended=()=>{source.disconnect();gain.disconnect();if(active.get(type)===item)active.delete(type);};
  }catch{failures.add(type);}
 }
 window.ChanganSFX={play,unlock,stop,sync,get volume(){return volume;},setVolume(value){volume=Math.max(0,Math.min(1,value));try{localStorage.setItem('changan-ui-volume',String(volume));}catch{}sync();},preload(){if(ctx)for(const k of Object.keys(cues))load(k);},snapshot:()=>({volume,muted:muted(),loaded:[...buffers.keys()],active:[...active.keys()],failures:[...failures],history:history.map(e=>({...e}))})};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 const map={click:'bamboo',advance:'bamboo',choice:'bamboo',chapter:'bamboo',unroll:'paper',bell:'bowl'};
 window.ChanganAudio=class {
  constructor(){this.muted=muted();this.failures=failures;}
  unlock(){return ChanganSFX.unlock();}preload(){ChanganSFX.preload();}
  play(name,_legacyVolume=1,delay=0){return ChanganSFX.play(map[name],{delay});}
  room(){} // Film and collected soundscapes supply their own ambience.
  mute(value){this.muted=value;window.Journey?.mute(value);if(value)stop();sync();}
  suspend(){stop();}resume(){}
 };
})();
