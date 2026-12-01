/* Real chapter inventory and recoverable checkpoints, stored in one journey. */
(() => {
 const key='changan-journey-v1',routes=['prologue','chapters','act3','act4','finale'];
 const groups={city:['city-bell','city-call','city-hoof','city-step'],lane:['speech-greet','speech-tell','speech-reply','speech-hurry'],kitchen:['kitchen-pat','kitchen-boil','kitchen-bowl','kitchen-oil'],mountain:['mountain-drum','mountain-gong','mountain-cymbal','mountain-ensemble']};
 const marks=Object.keys(groups),ids=Object.values(groups).flat(),fresh=()=>({version:2,route:'prologue',owned:[],marks:[],muted:false,demoComplete:false,checkpoints:{},records:{}});
 function read(){let s;try{s=JSON.parse(localStorage.getItem(key));}catch{}if(!s||!Array.isArray(s.owned)||!Array.isArray(s.marks))return fresh();const oldVersion=s.version;s={...fresh(),...s,version:2};if(oldVersion!==2){try{const old=JSON.parse(localStorage.getItem('changan.acts-v1'));for(const n of [3,4]){const record=old?.records?.['card-'+n];if(old?.acts?.[n]?.done&&record?.clips?.length===4){const group=marks[n-1];s.owned.push(...groups[group]);s.marks.push(group);s.records[n]=record;s.checkpoints['act'+n]={done:true};}}}catch{}write(s);}s.owned=[...new Set(s.owned.filter(id=>ids.includes(id)))];s.marks=[...new Set(s.marks.filter(id=>marks.includes(id)))];s.demoComplete=marks.every(m=>s.marks.includes(m))&&ids.every(id=>s.owned.includes(id));delete s.simulatedChapters;if(!routes.includes(s.route))s.route='prologue';if(s.route==='finale'&&!s.demoComplete)s.route=s.marks.includes('kitchen')?'act4':s.marks.includes('lane')?'act3':'chapters';return s;}
 function write(s){try{localStorage.setItem(key,JSON.stringify({...s,updated:new Date().toISOString()}));}catch{}}
 function collectCard(id){if(!ids.includes(id))throw Error('Unknown sound card: '+id);const s=read();if(!s.owned.includes(id))s.owned.push(id);write(s);}
 window.Journey={read,groups,write,collectCard,
 reset(){const s=fresh();s.muted=read().muted;write(s);try{localStorage.removeItem('changan-finale-draft-v1');localStorage.removeItem('yiqu-changan-prologue-v1');}catch{}},
 mute(muted){write({...read(),muted});window.ChanganSFX?.sync();},checkpoint(route,chapters){if(!routes.includes(route))return;const s=read();s.route=route;if(chapters)s.chapters=structuredClone(chapters);write(s);},
 saveAct(act,data){const s=read();s.checkpoints[act]={...s.checkpoints[act],...data};write(s);},collect(act,i){const id=groups[act]?.[i];if(id)collectCard(id);},
 light(act){if(!groups[act])return;const s=read();if(groups[act].every(id=>s.owned.includes(id))&&!s.marks.includes(act))s.marks.push(act);write(s);},
 completeAct(n,record){const act=marks[n-1];if(!act)return;groups[act].forEach(collectCard);this.light(act);const s=read();s.records[n]=record;s.checkpoints['act'+n]={...s.checkpoints['act'+n],done:true,replay:false};write(s);},
 replayAct(n){const s=read();s.checkpoints['act'+n]={replay:true};write(s);},go(route){return window.GameViews?.enter(route);}
 };
})();
