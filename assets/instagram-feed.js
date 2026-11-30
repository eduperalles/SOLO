(() => {
  const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;};
  const safePost=url=>{try{const u=new URL(url);return u.protocol==='https:' && ['instagram.com','www.instagram.com'].includes(u.hostname) && /^\/(p|reel|tv)\/[\w-]+\/?$/.test(u.pathname)?u.href:'';}catch(_){return '';}};
  const safeMedia=url=>{try{const u=new URL(url);return u.protocol==='https:' && /\.(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)?u.href:'';}catch(_){return '';}};
  function link(text,url){const a=el('a','ig-action',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function media(item,caption) {
    const url=safeMedia(item.media_url),poster=safeMedia(item.thumbnail_url);
    if(item.type==='VIDEO' && url){const v=el('video','ig-media');v.src=url;v.controls=true;v.playsInline=true;v.preload='none';if(poster)v.poster=poster;v.setAttribute('aria-label',caption || 'Vídeo do Instagram');return v;}
    if(url || poster){const img=el('img','ig-media');img.src=poster || url;img.alt=caption || 'Publicação do Instagram';img.loading='lazy';img.decoding='async';return img;}
    return el('div','ig-unavailable','Veja esta publicação no Instagram');
  }
  function render(container,data) {
    container.replaceChildren();
    if(!data.items?.length){container.append(el('p','ig-state','Nenhuma publicação disponível no momento.'));return;}
    const grid=el('div','ig-grid');
    data.items.forEach(item=>{
      const url=safePost(item.url);if(!url)return;
      const card=el('article','ig-card'),stage=el('div','ig-stage');
      const slides=item.type==='CAROUSEL_ALBUM' && item.children?.length?item.children:[item];let index=0;
      const paint=()=>{stage.querySelectorAll('video').forEach(v=>v.pause());stage.replaceChildren(media(slides[index],item.caption));};paint();card.append(stage);
      if(slides.length>1){const controls=el('div','ig-carousel');const prev=el('button','','Anterior'),next=el('button','','Próxima'),count=el('span','',`1 / ${slides.length}`);for(const [button,dir] of [[prev,-1],[next,1]]){button.type='button';button.addEventListener('click',()=>{index=(index+dir+slides.length)%slides.length;paint();count.textContent=`${index+1} / ${slides.length}`;});}controls.append(prev,count,next);card.append(controls);}
      const body=el('div','ig-card-body');if(item.caption)body.append(el('p','ig-caption',item.caption));
      const actions=el('div','ig-actions');actions.append(link('Curtir no Instagram',url),link('Comentar no Instagram',url));
      const share=el('button','ig-action','Compartilhar');share.type='button';
      share.addEventListener('click',async()=>{try{if(navigator.share)await navigator.share({title:'SOLO no Instagram',url});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);share.textContent='Link copiado';setTimeout(()=>{share.textContent='Compartilhar';},2500);}else window.open(url,'_blank','noopener,noreferrer');}catch(error){if(error.name!=='AbortError')share.textContent='Tente novamente';}});actions.append(share);body.append(actions);card.append(body);grid.append(card);
    });container.append(grid);
  }
  async function mount(container,load) {
    container.replaceChildren(el('p','ig-state','Carregando publicações do Instagram…'));
    try {const data=await load();if(container.isConnected)render(container,data);}
    catch(_){if(!container.isConnected)return;container.replaceChildren(el('p','ig-state','Não foi possível carregar o Instagram agora.'));const retry=el('button','ig-action','Tentar novamente');retry.type='button';retry.addEventListener('click',()=>mount(container,load));container.append(retry);}
  }
  function openModal(load) {
    const dialog=el('dialog','ig-dialog');dialog.setAttribute('aria-label','Feed do Instagram da SOLO');const header=el('div','ig-dialog-head'),logo=el('img');logo.src='../1.png';logo.alt='SOLO Ateliê Artesanal';const title=el('h2','','Instagram da SOLO'),close=el('button','ig-action','Fechar');close.type='button';close.autofocus=true;close.addEventListener('click',()=>dialog.close());header.append(logo,title,close);const content=el('div','ig-dialog-content');dialog.append(header,content);dialog.addEventListener('close',()=>{dialog.querySelectorAll('video').forEach(v=>v.pause());dialog.remove();});document.body.append(dialog);dialog.showModal();void mount(content,load);
  }
  async function initSite() {
    const section=document.getElementById('instagram-section');if(!section)return;
    const request=async action=>{const response=await fetch(window.SOLO_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action})});const result=await response.json();if(!result.ok)throw Error('Instagram indisponível');return result.data;};
    try {
      const config=await request('getSocialConfig');if(!config.enabled)return;
      const title=document.getElementById('instagram-title');title.textContent=config.menu_title;
      for(const id of ['nav-instagram','mobile-nav-instagram']){const item=document.getElementById(id);if(item){item.hidden=false;item.querySelector('a').textContent=config.menu_title;}}
      section.hidden=false;
      const profile=document.getElementById('instagram-profile');if(/^[\w.]{1,30}$/.test(config.username)){profile.href='https://www.instagram.com/'+config.username+'/';profile.textContent='@'+config.username;}
      const target=document.getElementById('instagram-feed');let loaded=false;const load=()=>{if(loaded)return;loaded=true;void mount(target,()=>request('getInstagramFeed'));};
      if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load();}},{rootMargin:'200px'});observer.observe(section);}else load();
      document.querySelectorAll('a[href="#instagram-section"]').forEach(a=>a.addEventListener('click',()=>{load();document.getElementById('mobileNav')?.classList.remove('active');}));
    }catch(_){/* Keep the optional section hidden if unavailable. */}
  }
  window.SoloInstagram={render,mount,openModal};
  void initSite();
})();
