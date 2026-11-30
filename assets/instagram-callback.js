(async () => {
  const params=new URLSearchParams(location.search),code=params.get('code'),state=params.get('state'),denied=params.has('error');
  history.replaceState(null,'',location.pathname);
  const status=document.getElementById('instagram-callback-status'),token=sessionStorage.getItem('solo_session');
  if(denied){status.textContent='A autorização foi cancelada. Volte para Social para tentar novamente.';return;}
  if(!code || !state || !token){status.textContent='A autorização ou a sessão expirou. Entre no painel e inicie a conexão novamente.';return;}
  try {
    const response=await fetch(window.SOLO_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'completeInstagramConnect',token,code,state})});
    const result=await response.json();if(!result.ok)throw Error(result.message || 'Não foi possível confirmar a autorização.');
    status.textContent='Instagram @'+result.data.username+' conectado. Volte para Social para testar a conexão e habilitar o feed no site.';
  } catch(error){status.textContent=error.message || 'Não foi possível conectar. Volte para Social e tente novamente.';}
})();
