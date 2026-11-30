// Instagram API with Instagram Login. Secrets stay in Script Properties.
const IG_API_VERSION_ = 'v27.0';
const IG_REDIRECT_URI_ = 'https://soloatelie.com.br/admin/instagram-callback.html';
function igRead_() {
  const raw = PropertiesService.getScriptProperties().getProperty('INSTAGRAM_SOCIAL_CONFIG');
  return raw ? JSON.parse(raw) : {enabled:false,menu_title:'Instagram',expected_username:'solo.atelieartesanal',app_id:'',app_secret:'',token:'',account_id:'',username:'',expires_at:0,version:''};
}
function igConnected_(config) { return !!(config.token && config.account_id && config.expires_at > Date.now()); }
function igAdminConfig_(actor) {
  admin_(actor);
  const c=igRead_();
  return {enabled:c.enabled,menu_title:c.menu_title,expected_username:c.expected_username,app_id:c.app_id,has_secret:!!c.app_secret,connected:igConnected_(c),username:c.username,expires_at:c.expires_at,checked_at:c.checked_at || '',version:c.version,redirect_uri:IG_REDIRECT_URI_};
}
function igPublicConfig_() {
  const c=igRead_();
  return {enabled:!!(c.enabled && igConnected_(c)),menu_title:c.menu_title,username:c.username};
}
function igStore_(config) {
  config.version=Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('INSTAGRAM_SOCIAL_CONFIG',JSON.stringify(config));
}
function igSave_(actor,input) {
  admin_(actor);
  return withLock_(() => {
    const c=igRead_();
    if(String(input.version || '')!==c.version) throw Error('Social foi atualizado em outra sessão. Reabra Configurações.');
    const title=String(input.menu_title || '').trim();
    const username=String(input.expected_username || '').trim().replace(/^@/,'').toLowerCase();
    const appId=String(input.app_id || '').trim();
    const secret=String(input.app_secret || '').trim();
    if(!title || title.length>24) throw Error('Informe um nome de menu com até 24 caracteres.');
    if(!/^[a-z0-9._]{1,30}$/.test(username)) throw Error('Informe o usuário do Instagram sem espaços.');
    if(appId && !/^\d{5,30}$/.test(appId)) throw Error('Informe o Instagram App ID numérico da Meta.');
    if(secret && !/^[a-f0-9]{32}$/i.test(secret)) throw Error('O Instagram App Secret deve ter 32 caracteres hexadecimais.');
    if(typeof input.enabled!=='boolean') throw Error('Opção de menu inválida.');
    if(c.app_id!==appId || c.expected_username!==username || secret && secret!==c.app_secret) {
      c.token='';c.account_id='';c.username='';c.expires_at=0;c.checked_at='';
      if(c.app_id!==appId)c.app_secret='';
    }
    Object.assign(c,{app_id:appId,expected_username:username,menu_title:title,enabled:input.enabled});
    if(secret)c.app_secret=secret;
    if(c.enabled && !igConnected_(c)) throw Error('Conecte e teste a conta antes de habilitar o menu no site.');
    igStore_(c);return igAdminConfig_(actor);
  });
}
function igFetch_(url,options) {
  // Do not propagate Meta error text, response payloads, URLs or credentials to logs/clients.
  let response;
  try { response=UrlFetchApp.fetch(url,Object.assign({muteHttpExceptions:true,followRedirects:false},options || {})); }
  catch (_) { throw Error('Não foi possível acessar a API do Instagram. Tente novamente.'); }
  let data;
  try {data=JSON.parse(response.getContentText());} catch (_) {throw Error('A API do Instagram retornou uma resposta inválida.');}
  if(response.getResponseCode()<200 || response.getResponseCode()>=300 || data.error || data.error_type) {
    if(data.error && Number(data.error.code)===190)throw Error('A autorização do Instagram expirou ou foi revogada. Conecte a conta novamente.');
    throw Error('O Instagram recusou a solicitação. Confira o aplicativo, a autorização e a permissão instagram_business_basic.');
  }
  return data;
}
function igQuery_(path,token,params) {
  const query=Object.entries(Object.assign({},params,{access_token:token})).map(([key,value])=>encodeURIComponent(key)+'='+encodeURIComponent(value)).join('&');
  return igFetch_('https://graph.instagram.com/'+IG_API_VERSION_+'/'+path+'?'+query);
}
function igProfile_(token,expected) {
  const result=igQuery_('me',token,{fields:'user_id,username'});
  const profile=Array.isArray(result.data) ? result.data[0] : result;
  if(!profile || !/^\d+$/.test(String(profile.user_id || profile.id || '')) || !/^[a-zA-Z0-9._]{1,30}$/.test(String(profile.username || '')))throw Error('A API não retornou uma conta profissional válida.');
  if(profile.username.toLowerCase()!==expected)throw Error('A conta autorizada não corresponde ao usuário configurado na aba Social.');
  return {id:String(profile.user_id || profile.id),username:profile.username};
}
function igBegin_(actor,request) {
  admin_(actor);
  const c=igRead_();
  if(!c.app_id || !c.app_secret) throw Error('Configure o Instagram App ID e App Secret da Meta antes de conectar.');
  const state=random_()+random_();
  CacheService.getScriptCache().put('ig-oauth:'+digest_(state),JSON.stringify({actor:actor.id,session:digest_(String(request.token)),version:c.version}),600);
  return {url:'https://www.instagram.com/oauth/authorize?'+Object.entries({client_id:c.app_id,redirect_uri:IG_REDIRECT_URI_,response_type:'code',scope:'instagram_business_basic',state,enable_fb_login:'0',force_reauth:'true'}).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&')};
}
function igComplete_(actor,request) {
  admin_(actor);
  return withLock_(() => {
    const state=String(request.state || '');
    if(!/^[a-f0-9]{80}$/i.test(state))throw Error('Autorização inválida ou expirada. Inicie a conexão novamente.');
    const cache=CacheService.getScriptCache(), key='ig-oauth:'+digest_(state);
    const raw=cache.get(key);
    if(!raw)throw Error('Autorização inválida ou expirada. Inicie a conexão novamente.');
    const flow=JSON.parse(raw), c=igRead_();
    if(flow.actor!==actor.id || flow.session!==digest_(String(request.token)) || flow.version!==c.version)throw Error('A sessão de autorização mudou. Inicie a conexão novamente.');
    cache.remove(key);
    const code=String(request.code || '');
    if(!code || code.length>4096)throw Error('Código de autorização inválido.');
    const result=igFetch_('https://api.instagram.com/oauth/access_token',{method:'post',payload:{client_id:c.app_id,client_secret:c.app_secret,grant_type:'authorization_code',redirect_uri:IG_REDIRECT_URI_,code}});
    const short=Array.isArray(result.data) ? result.data[0] : result;
    if(!short || !short.access_token)throw Error('O Instagram não retornou a autorização. Conecte novamente.');
    const long=igFetch_('https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret='+encodeURIComponent(c.app_secret)+'&access_token='+encodeURIComponent(short.access_token));
    if(!long.access_token || !Number(long.expires_in))throw Error('Não foi possível concluir a autorização do Instagram.');
    const profile=igProfile_(long.access_token,c.expected_username);
    // Test media permission before saving a connection as valid.
    igQuery_(profile.id+'/media',long.access_token,{fields:'id',limit:1});
    Object.assign(c,{token:long.access_token,account_id:profile.id,username:profile.username,expires_at:Date.now()+Number(long.expires_in)*1000,issued_at:Date.now(),checked_at:now_()});
    igStore_(c);return igAdminConfig_(actor);
  });
}
function igReady_() {
  const c=igRead_();
  if(!igConnected_(c))throw Error('Conecte a conta do Instagram na aba Social. A autorização pode ter expirado.');
  // Renew a long-lived token only after 24h and in its final seven days.
  if(c.expires_at-Date.now()<7*86400000 && Date.now()-Number(c.issued_at || 0)>86400000) {
    return withLock_(() => {
      const latest=igRead_();
      if(!igConnected_(latest))throw Error('Conecte a conta do Instagram novamente.');
      if(latest.expires_at-Date.now()<7*86400000) {
        const refreshed=igFetch_('https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token='+encodeURIComponent(latest.token));
        if(!refreshed.access_token || !Number(refreshed.expires_in))throw Error('Não foi possível renovar a conexão do Instagram.');
        Object.assign(latest,{token:refreshed.access_token,expires_at:Date.now()+Number(refreshed.expires_in)*1000,issued_at:Date.now()});igStore_(latest);
      }
      return latest;
    });
  }
  return c;
}
function igTest_(actor) {
  admin_(actor);
  const c=igReady_(), profile=igProfile_(c.token,c.expected_username);
  igQuery_(profile.id+'/media',c.token,{fields:'id',limit:1});
  return withLock_(() => {
    const current=igRead_();
    if(current.version!==c.version)throw Error('A conexão mudou durante o teste. Tente novamente.');
    current.checked_at=now_();igStore_(current);return igAdminConfig_(actor);
  });
}
function igDisconnect_(actor,request) {
  admin_(actor);
  return withLock_(() => {
    const c=igRead_();
    if(String(request.version || '')!==c.version)throw Error('A conexão mudou. Reabra Configurações.');
    Object.assign(c,{token:'',account_id:'',username:'',expires_at:0,checked_at:'',enabled:false});igStore_(c);return igAdminConfig_(actor);
  });
}
function igMediaUrl_(value) {
  const s=String(value || '');
  return /^https:\/\/[a-z0-9.-]+\.(?:cdninstagram\.com|fbcdn\.net)\//i.test(s) && !/[<>"'\s]/.test(s) ? s : '';
}
function igMedia_(item) {
  const url=String(item.permalink || '');
  if(!/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[a-zA-Z0-9_-]+\/?$/.test(url))return null;
  const result={id:String(item.id || ''),type:['IMAGE','VIDEO','CAROUSEL_ALBUM'].includes(item.media_type)?item.media_type:'IMAGE',caption:String(item.caption || '').slice(0,2200),url,media_url:igMediaUrl_(item.media_url),thumbnail_url:igMediaUrl_(item.thumbnail_url),timestamp:String(item.timestamp || ''),children:[]};
  if(item.children && Array.isArray(item.children.data))result.children=item.children.data.slice(0,20).map(child=>({type:child.media_type==='VIDEO'?'VIDEO':'IMAGE',media_url:igMediaUrl_(child.media_url),thumbnail_url:igMediaUrl_(child.thumbnail_url)}));
  return result;
}
function igFeed_(actor) {
  if(actor)admin_(actor);
  const initial=igRead_();
  if(!actor && (!initial.enabled || !igConnected_(initial)))return {enabled:false,username:'',items:[]};
  const c=igReady_(), cache=CacheService.getScriptCache(), key='ig-feed:'+c.version;
  const cached=cache.get(key);
  if(cached)return JSON.parse(cached);
  const response=igQuery_(c.account_id+'/media',c.token,{fields:'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,children{media_type,media_url,thumbnail_url}',limit:12});
  if(!Array.isArray(response.data))throw Error('Não foi possível carregar as publicações do Instagram.');
  const feed={enabled:true,username:c.username,items:response.data.map(igMedia_).filter(Boolean),updated_at:now_()};
  if(igRead_().version!==c.version)throw Error('A conexão do Instagram mudou. Atualize o feed.');
  try {cache.put(key,JSON.stringify(feed),300);}catch(_){}
  return feed;
}
// Run after changing the manifest to grant the Google external-request scope.
function authorizeInstagramApi() {
  UrlFetchApp.fetch('https://graph.instagram.com/'+IG_API_VERSION_+'/me',{muteHttpExceptions:true,followRedirects:false});
  return {authorized:true};
}
