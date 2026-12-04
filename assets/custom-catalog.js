(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const price = (item, amount) => Math.round(item.basePrice * 100 * amount / item.baseQuantity) / 100;
  const originalRender = renderCategoryItems;
  renderCategoryItems = function () {
    if (!currentCategory?.dynamic) return originalRender();
    document.getElementById('catModalItems').innerHTML = currentCategory.items.map((item,index) => {
      const chosen = cart.find(c => c.id === item.id);
      const amount = chosen?.porcao ?? item.porcao;
      return `<div class="item-row"><div class="item-info">${item.img ? `<img src="${escape(item.img)}" class="item-thumb" alt="${item.name}">` : ''}<div class="item-text"><h4>${item.name}</h4><p class="item-comp">${escape(item.desc)}</p><label for="custom-amount-${index}">Quantidade (${escape(item.unit)})</label><input id="custom-amount-${index}" type="number" inputmode="decimal" min="0.001" max="1000000" step="0.001" value="${amount}" style="width:110px;padding:8px;margin:8px" data-custom-index="${index}"><strong id="custom-price-${index}" aria-live="polite">${money(price(item,amount))}</strong><p class="item-comp">Referência: ${item.baseQuantity} ${escape(item.unit)} por ${money(item.basePrice)}${chosen ? ' · '+chosen.qtd+' no carrinho' : ''}</p></div></div><button class="qty-btn" type="button" data-custom-add="${index}" aria-label="Adicionar ${item.name}">+</button></div>`;
    }).join('');
  };
  document.getElementById('catModalItems').addEventListener('input', event => {
    if (!event.target.matches('[data-custom-index]')) return;
    const index = Number(event.target.dataset.customIndex), item = currentCategory.items[index];
    const amount = Number(event.target.value);
    document.getElementById('custom-price-'+index).textContent = event.target.validity.valid && amount > 0 ? money(price(item,amount)) : 'Informe uma quantidade válida';
  });
  document.getElementById('catModalItems').addEventListener('click', event => {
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
      const response = await fetch(window.SOLO_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'getCustomCatalog'})});
      const result = await response.json();
      if (!result.ok || !Array.isArray(result.data)) throw Error('Catálogo indisponível');
      for (const category of customCategories) {
        category.dynamic = true;
        category.items = result.data.filter(p => p.categoria === category.id).map(p => ({id:p.id,name:escape(p.nome),desc:p.descricao,img:p.foto_url,dynamic:true,unit:p.unidade_medida,basePrice:Number(p.preco_venda),baseQuantity:Number(p.quantidade),porcao:Number(p.monte_quantidade)}));
      }
      renderCustomCategories();
      // Cards vazios não oferecem opções que não podem ser compradas.
      [...container.children].forEach((card,index) => { card.hidden = !customCategories[index].items.length; });
      if (!result.data.length) container.innerHTML = '<p role="status">Em breve, novas opções para montar sua experiência.</p>';
    } catch (_) {
      container.innerHTML = '<p role="status">Não foi possível carregar as opções.</p><button type="button" id="custom-retry">Tentar novamente</button>';
      document.getElementById('custom-retry').addEventListener('click',load);
    }
  }
  void load();
})();
