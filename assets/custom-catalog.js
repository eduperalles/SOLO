(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const price = (item, amount) => Math.round(item.basePrice * 100 * amount / item.baseQuantity) / 100;
  renderCustomCategories = function () {
    document.getElementById('categories').innerHTML = customCategories.map((cat,index) => (cat.items.length || cat.required) ? `<div class="category-card" role="button" tabindex="0" data-custom-category="${index}" aria-label="Ver opções de ${escape(cat.name)}"><div class="category-img"><img data-card-photo="${escape(cat.id)}" src="${escape(cat.img || '1.png')}" alt="${escape(cat.name)}"></div><div class="category-overlay"><h3>${escape(cat.name)}</h3>${cat.required ? '<span style="margin-bottom:12px">Escolha obrigatória</span>' : ''}${cat.desc ? `<p style="color:white;margin:0 16px 12px;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${escape(cat.desc)}</p>` : ''}<span>Ver opções</span></div></div>` : '').join('');
    window.SoloCardPhotos?.hydrate(document.getElementById('categories'),customCategories.map(c=>({...c.photo,id:c.id})));
  };
  const categoriesContainer = document.getElementById('categories');
  categoriesContainer.addEventListener('click',event=>{
    const card=event.target.closest('[data-custom-category]');
    if(card)openCategory('custom',Number(card.dataset.customCategory));
  });
  categoriesContainer.addEventListener('keydown',event=>{
    if(event.key !== 'Enter' && event.key !== ' ')return;
    const card=event.target.closest('[data-custom-category]');
    if(card){event.preventDefault();openCategory('custom',Number(card.dataset.customCategory));}
  });
  let catalogReady=false;
  function validateRequired() {
    if(!cart.some(item=>item.dynamic))return true;
    if(!catalogReady){alert('Aguarde o carregamento das opções do Monte o seu.');return false;}
    const missing=customCategories.find(cat=>cat.required && !cart.some(item=>item.dynamic && item.category===cat.id && item.qtd>0));
    if(!missing)return true;
    alert('Selecione pelo menos um item de '+missing.name+' para finalizar o Monte o seu.');
    document.getElementById('cartSidebar').classList.remove('open');
    openCategory('custom',customCategories.indexOf(missing));
    return false;
  }
  window.SoloCustom={validate:validateRequired};
  const originalRender = renderCategoryItems;
  renderCategoryItems = function () {
    if (!currentCategory?.dynamic) return originalRender();
    document.getElementById('catModalItems').innerHTML = (currentCategory.desc ? `<p style="white-space:pre-line;overflow-wrap:anywhere">${escape(currentCategory.desc)}</p>` : '') + (currentCategory.items.length ? '' : '<p>Nenhuma opção disponível nesta categoria. Entre em contato com a SOLO.</p>') + currentCategory.items.map((item,index) => {
      const chosen = cart.find(c => c.id === item.id);
      const amount = chosen?.porcao ?? item.porcao;
      return `<div class="item-row"><div class="item-info">${item.img ? `<button type="button" data-custom-photo="${index}" aria-label="Ampliar foto de ${item.name}" title="Ampliar foto" style="padding:0;border:0;background:transparent;flex-shrink:0;cursor:zoom-in"><img src="${escape(item.img)}" class="item-thumb" alt="${item.name}"></button>` : ''}<div class="item-text"><h4>${item.name}</h4><p class="item-comp">${escape(item.desc)}</p><label for="custom-amount-${index}">Quantidade (${escape(item.unit)})</label><input id="custom-amount-${index}" type="number" inputmode="decimal" min="${item.integer ? 1 : 0.001}" max="1000000" step="${item.integer ? 1 : 0.001}" value="${amount}" style="width:110px;padding:8px;margin:8px" data-custom-index="${index}"><strong id="custom-price-${index}" aria-live="polite">${money(price(item,amount))}</strong><p class="item-comp">Referência: ${item.baseQuantity} ${escape(item.unit)} por ${money(item.basePrice)}${chosen ? ' · '+chosen.qtd+' no carrinho' : ''}</p></div></div><button class="qty-btn" type="button" data-custom-add="${index}" aria-label="Adicionar ${item.name}">+</button></div>`;
    }).join('');
  };
  document.getElementById('catModalItems').addEventListener('input', event => {
    if (!event.target.matches('[data-custom-index]')) return;
    const index = Number(event.target.dataset.customIndex), item = currentCategory.items[index];
    const amount = Number(event.target.value);
    document.getElementById('custom-price-'+index).textContent = event.target.validity.valid && amount > 0 ? money(price(item,amount)) : 'Informe uma quantidade válida';
  });
  document.getElementById('catModalItems').addEventListener('click', event => {
    const photo=event.target.closest('[data-custom-photo]');
    if(photo){
      const item=currentCategory.items[Number(photo.dataset.customPhoto)];
      if(item?.img)openImageLightbox(item.img,photo.querySelector('img').alt);
      return;
    }
    const button = event.target.closest('[data-custom-add]');
    if (!button) return;
    const index = Number(button.dataset.customAdd), item = currentCategory.items[index];
    const input = document.getElementById('custom-amount-'+index);
    if (!input.reportValidity()) return;
    const amount = Number(input.value), value = price(item,amount);
    if (value < 0.01) { showToast('Selecione uma quantidade de pelo menos R$ 0,01.'); return; }
    const chosen = cart.find(c => c.id === item.id);
    if (chosen) {
      if (chosen.porcao === amount) { if (chosen.qtd >= 99) return; chosen.qtd++; }
      else { chosen.porcao = amount; chosen.price = value; }
    } else cart.push({...item,porcao:amount,price:value,qtd:1});
    renderCategoryItems(); renderCart(); showToast('Carrinho atualizado!');
  });
  async function load() {
    const container = document.getElementById('categories');
    container.innerHTML = '<p role="status">Carregando opções do Monte o seu…</p>';
    try {
      const [result,cards] = await Promise.all(['getCustomCatalog','getCustomCards'].map(async action=>{
        const response=await fetch(window.SOLO_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action})});
        const value=await response.json();
        if(!value.ok || !Array.isArray(value.data))throw Error('Catálogo indisponível');
        return value;
      }));
      customCategories.splice(0,customCategories.length,...cards.data.map(card=>({id:card.id,name:card.titulo,img:card.has_photo ? '1.png' : card.foto_url,desc:card.descricao,required:card.obrigatorio==='1',order:Number(card.ordem),dynamic:true,photo:card,items:result.data.filter(p=>p.categoria===card.id).map(p=>({id:p.id,name:escape(p.nome),desc:p.descricao,img:p.foto_url,dynamic:true,category:p.categoria,integer:['un','pct','cx','dz'].includes(p.unidade_medida),unit:p.unidade_medida,basePrice:Number(p.preco_venda),baseQuantity:Number(p.quantidade),porcao:Number(p.monte_quantidade)}))})).sort((a,b)=>a.order-b.order || a.id.localeCompare(b.id)));
      catalogReady=true;
      renderCustomCategories();
      if (!result.data.length && !customCategories.some(c=>c.required)) container.innerHTML = '<p role="status">Em breve, novas opções para montar sua experiência.</p>';
    } catch (_) {
      container.innerHTML = '<p role="status">Não foi possível carregar as opções.</p><button type="button" id="custom-retry">Tentar novamente</button>';
      document.getElementById('custom-retry').addEventListener('click',load);
    }
  }
  void load();
})();
