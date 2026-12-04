(() => {
  const cache=new Map();
  async function load(img,card) {
    if(!img || !card)return;
    const key=card.id+':'+(card.foto_version || card.atualizado_em || '');
    img.dataset.cardPhotoKey=key;
    if(!card.has_photo && !card.foto_arquivo_id){img.src=card.foto_url || '/1.png';return;}
    if(card.photo_data_url){img.src=card.photo_data_url;return;}
    // The Drive file stays private. Only a saved, non-deleted card can resolve a photo.
    if(!cache.has(key))cache.set(key,(async()=>{
      const response=await fetch(window.SOLO_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'getCustomCardPhoto',id:card.id})});
      const result=await response.json();
      if(!result.ok || !/^data:image\/(jpeg|png);base64,/.test(result.data?.photo_data_url || ''))throw Error('Foto indisponível');
      return result.data.photo_data_url;
    })());
    try{const data=await cache.get(key);if(img.isConnected && img.dataset.cardPhotoKey===key)img.src=data;}
    catch(_){cache.delete(key);if(img.isConnected && img.dataset.cardPhotoKey===key){img.src=card.foto_padrao_url || '/1.png';img.alt=(card.titulo || 'Card')+' — foto temporariamente indisponível';}}
  }
  function hydrate(root,cards) {
    root.querySelectorAll('[data-card-photo]').forEach(img=>{void load(img,cards.find(c=>c.id===img.dataset.cardPhoto));});
  }
  window.SoloCardPhotos={load,hydrate};
})();
