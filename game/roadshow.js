/* Explicit presentation entry; ordinary play continues to use its existing save. */
(() => {
 const query=new URLSearchParams(location.search),mode=query.get('roadshow');
 if(!['prologue','finale'].includes(mode))return;
 const native=sessionStorage,prefix='changan-roadshow:'+mode+':'+(query.get('run')||'preview')+':';
 const storage={getItem:k=>native.getItem(prefix+k),setItem:(k,v)=>native.setItem(prefix+k,String(v)),removeItem:k=>native.removeItem(prefix+k),clear(){Object.keys(native).filter(k=>k.startsWith(prefix)).forEach(k=>native.removeItem(k));},key(i){return Object.keys(native).filter(k=>k.startsWith(prefix))[i]?.slice(prefix.length)||null;},get length(){return Object.keys(native).filter(k=>k.startsWith(prefix)).length;}};
 Object.defineProperty(window,'localStorage',{value:storage,configurable:true});
 if(mode==='finale'&&!storage.getItem('changan-journey-v1')){
  const groups={city:['city-bell','city-call','city-hoof','city-step'],lane:['speech-greet','speech-tell','speech-reply','speech-hurry'],kitchen:['kitchen-pat','kitchen-boil','kitchen-bowl','kitchen-oil'],mountain:['mountain-drum','mountain-gong','mountain-cymbal','mountain-ensemble']};
  storage.setItem('changan-journey-v1',JSON.stringify({version:2,route:'finale',owned:Object.values(groups).flat(),marks:Object.keys(groups),demoComplete:true,muted:false,checkpoints:{},records:{}}));
 }
 if(mode==='finale')history.replaceState(null,'',location.pathname+location.search+'#finale');
 document.addEventListener('DOMContentLoaded',()=>{
  const back=document.createElement('button');back.textContent='返回路演 ↗';back.setAttribute('aria-label','返回 PPT 原来的页面');back.style.cssText='position:fixed;right:26px;top:74px;z-index:10000;border:1px solid #c6a36d66;background:#21170ee6;color:#e8d2ab;font:12px serif;padding:7px 12px;cursor:pointer';
  back.dataset.roadshowReturn='';back.onclick=()=>{if(window.opener&&!window.opener.closed){window.opener.focus();window.close();}else location.href='第五组路演_PPT.html#'+(Number(query.get('returnSlide'))|| (mode==='finale'?16:11));};document.querySelector('#game').append(back);
 });
})();
