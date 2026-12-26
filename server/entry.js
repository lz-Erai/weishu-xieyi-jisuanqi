// TACT Halo 入口：大厅账号按钮 + 通行证名字绑定后端账号显示名。
(function(){
  const PASS_KEY='wsxy-lobby-pass-v1';
  const account={displayName:''};
  const script=document.currentScript;
  const base=script&&script.src?new URL(script.src,location.href).pathname.replace(/tact-entry\.js(?:\?.*)?$/,''):'/';
  const cleanName=value=>String(value||'').replace(/[<>"'&\x00-\x1f]/g,'').trim().slice(0,14);
  window.WeishuHalo={openAccount(){location.assign(base+'terminal')},get displayName(){return account.displayName}};
  function applyAccountName(){
    const name=cleanName(account.displayName);
    if(!name)return;
    let pass=null;
    try{pass=JSON.parse(localStorage.getItem(PASS_KEY)||'null')}catch{}
    if(pass&&typeof pass==='object'&&pass.name!==name){
      pass.name=name;
      try{localStorage.setItem(PASS_KEY,JSON.stringify(pass))}catch{}
      // 大厅脚本已经用旧缓存初始化过卡片，刷新一次让它按账号显示名重绘。
      location.reload();
      return;
    }
    const input=document.getElementById('passNameInput');
    if(input){
      input.value=name;
      input.readOnly=true;
      input.setAttribute('aria-label','账号昵称（由 Halo 账号管理）');
    }
    const hint=document.querySelector('#passModal .pm-head small');
    if(hint)hint.textContent='我的出战 · 账号绑定 · 名字来自 Halo 账号';
    try{if(typeof passLoad==='function')passLoad();if(typeof updatePassPetUI==='function')updatePassPetUI()}catch{}
  }
  function boot(){
    const btn=document.getElementById('accountEntry');
    if(btn)btn.style.cssText='border:1px solid currentColor;color:var(--accent,#42dda4);background:#101918;padding:5px 9px;border-radius:4px;white-space:nowrap;cursor:pointer';
    const modal=document.getElementById('passModal');
    if(modal&&window.MutationObserver){
      new MutationObserver(()=>{if(!modal.hidden)applyAccountName()}).observe(modal,{attributes:true,attributeFilter:['hidden']});
    }
    document.addEventListener('click',event=>{
      if(event.target&&event.target.closest&&event.target.closest('#passSave'))applyAccountName();
    },true);
    document.addEventListener('input',event=>{
      if(event.target&&event.target.id==='passNameInput'&&account.displayName)event.target.value=cleanName(account.displayName);
    },true);
    fetch(base+'tact/state',{cache:'no-store',headers:{Accept:'application/json'}}).then(response=>response.ok?response.json():null).then(state=>{
      if(state&&state.name){account.displayName=state.displayName||state.name;applyAccountName()}
    }).catch(()=>{});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
