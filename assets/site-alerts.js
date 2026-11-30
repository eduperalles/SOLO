(() => {
  let dialog;
  let pending;
  async function load() {
    if (pending) return pending;
    pending = (async () => {
      const response = await fetch(window.SOLO_API_URL, {method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'getSiteAlerts'})});
      const result = await response.json();
      if (!result.ok) throw Error(result.message || 'Não foi possível verificar os alertas.');
      return result.data;
    })();
    try { return await pending; } finally { pending = null; }
  }
  function show(message) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'solo-site-alert';
      dialog.setAttribute('aria-label','Mensagem da SOLO');
      dialog.setAttribute('aria-describedby','solo-alert-message');
      const logo = document.createElement('img'); logo.src='1.png'; logo.alt='SOLO Ateliê Artesanal';
      const text = document.createElement('p'); text.id='solo-alert-message';
      const close = document.createElement('button'); close.type='button'; close.textContent='Fechar'; close.autofocus=true;
      close.addEventListener('click',()=>dialog.close());
      dialog.append(logo,text,close); document.body.append(dialog);
    }
    dialog.querySelector('p').textContent = message;
    if (!dialog.open) dialog.showModal();
  }
  async function check(trigger) {
    try {
      const config = await load();
      if (!config?.ativo || !config.texto?.trim() || !config[trigger]) return false;
      show(config.texto); return true;
    } catch (error) {
      if (trigger === 'ao_finalizar') { show('Não foi possível verificar a disponibilidade de pedidos. Tente novamente em instantes.'); return true; }
      console.error('Falha ao consultar alertas do site:',error); return false;
    }
  }
  window.SoloAlerts = {check};
  document.addEventListener('click', async event => {
    const link = event.target.closest('a[href="#contact"]');
    if (!link) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (typeof window.toggleMobileMenu === 'function' && link.closest('#mobileNav') && link.closest('#mobileNav').classList.contains('active')) window.toggleMobileMenu();
    if (!await check('ao_contato')) {
      document.getElementById('contact')?.scrollIntoView({behavior:'smooth'});
      history.replaceState(null,'','#contact');
    }
  }, true);
  void check('ao_abrir');
})();
