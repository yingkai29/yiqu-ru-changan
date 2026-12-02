/* Shared presentation controls. Space never activates a focused fullscreen button. */
(() => {
 if(new URLSearchParams(location.search).has('presenter'))return;
 const control={userExited:false,async enter(){this.userExited=false;if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});},async exit(){this.userExited=true;if(document.fullscreenElement)await document.exitFullscreen();}};
 window.ChanganDisplay=control;
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  const path=e.composedPath(),editing=path.some(el=>el?.matches?.('input,textarea,select,[contenteditable=true]'));
  if(editing)return;
  if(e.key.toLowerCase()==='d'){e.preventDefault();e.stopImmediatePropagation();control.exit().catch(()=>{});return;}
  if(e.code==='Space'&&path.some(el=>el?.matches?.('#screen-toggle,#fullscreen-toggle,#fullscreen,#full,[data-action="film-full"],#btn-fullscreen'))){e.preventDefault();path[0]?.blur?.();}
 },true);
 document.addEventListener('pointerdown',e=>{if(control.userExited||document.fullscreenElement||e.composedPath().some(el=>el?.matches?.('[data-game],input,textarea,select')))return;control.enter().catch(()=>{});},{capture:true});
 document.addEventListener('DOMContentLoaded',()=>control.enter().catch(()=>{}),{once:true});
})();
