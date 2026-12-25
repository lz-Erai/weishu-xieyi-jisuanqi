// Optional host integration. No requests or identity data on the static site.
function bindProfileEntry(){
  var button = $('accountEntry');
  var host = window.WeishuHalo;
  if(!host || typeof host.openAccount !== 'function') return;
  button.hidden = false;
  button.onclick = function(){ host.openAccount(); };
}
bindProfileEntry();
