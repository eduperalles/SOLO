(() => {
  const escape=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function mount(root,api) {
    if(root.dataset.loaded==='true')return;root.dataset.loaded='true';root.textContent='Carregando integração…';
    let config;
    try {config=await api('getSocialAdmin',{}, {silent:true});} catch(error){root.textContent=error.message;root.dataset.loaded='false';return;}
    function render(message='') {
      if(!root.isConnected)return;
      const expiry=config.expires_at?new Date(config.expires_at).toLocaleString('pt-BR'):'';
      root.innerHTML=`<div class="social-settings"><div class="social-status"><strong>${config.connected?'Conectado a @'+escape(config.username):'Instagram não conectado'}</strong>${expiry?`<br>Autorização até ${escape(expiry)}`:''}${config.checked_at?`<br>Último teste: ${escape(new Date(config.checked_at).toLocaleString('pt-BR'))}`:''}</div>
        <form id="social-form"><fieldset>
          <div class="field"><label for="social-username">Usuário do Instagram da SOLO</label><input id="social-username" name="expected_username" value="${escape(config.expected_username)}" maxlength="30" autocomplete="off" required><small class="helper">A conta autorizada deve corresponder a este usuário.</small></div>
          <div class="social-actions"><button type="button" class="button primary" id="social-connect">Conectar com Instagram</button><button type="button" class="button" id="social-test" ${config.connected?'':'disabled'}>Testar conexão</button><button type="button" class="button" id="social-feed" ${config.connected?'':'disabled'}>Mostrar Feed</button>${config.connected?'<button type="button" class="button" id="social-disconnect">Desconectar</button>':''}</div>
          <p class="social-notice">Entre com usuário e senha apenas na janela oficial do Instagram. A SOLO recebe a autorização para ler o perfil e as publicações.</p>
          <label class="social-menu-toggle"><input type="checkbox" id="social-enabled" ${config.enabled?'checked':''} ${config.connected?'':'disabled'}>Exibir feed no menu do site</label>
          <div class="field"><label for="social-menu-title">Nome do menu no site</label><input id="social-menu-title" value="${escape(config.menu_title)}" maxlength="24" required></div>
          <p class="social-notice">Fotos e vídeos aparecem no site. Compartilhar envia o link da publicação. Curtir e comentar abrem o Instagram, onde o visitante usa a própria conta.</p>
          <details ${config.app_id?'':'open'}><summary>Configurar aplicativo da Meta</summary>
            <ol><li>Acesse <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer">Meta for Developers</a>, confira os aplicativos existentes ou crie um aplicativo para a SOLO.</li><li>Adicione o Instagram e configure <b>API com Instagram Login</b>. A conta SOLO precisa ser profissional (Empresa ou Criador) e estar adicionada ao aplicativo.</li><li>Configure esta URL de redirecionamento OAuth: <code>${escape(config.redirect_uri)}</code></li><li>Copie o <b>Instagram App ID</b> e o <b>Instagram App Secret</b> para os campos abaixo. Salve e clique em <b>Conectar com Instagram</b>.</li><li>Autorize a leitura do perfil e das publicações. Depois, teste a conexão, confira o feed e habilite o menu.</li></ol>
            <div class="field"><label for="social-app-id">Instagram App ID</label><input id="social-app-id" inputmode="numeric" autocomplete="off" value="${escape(config.app_id)}"></div>
            <div class="field"><label for="social-app-secret">Instagram App Secret</label><input id="social-app-secret" type="password" autocomplete="new-password" placeholder="${config.has_secret?'Segredo salvo; deixe em branco para manter':'Informe o segredo do aplicativo'}"><small class="helper">Este é o segredo do aplicativo Meta, não a senha do Instagram.</small></div>
            <p><a href="https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started" target="_blank" rel="noopener noreferrer">Ver instruções oficiais da Meta</a></p>
          </details>
          <button type="submit" class="button primary">Salvar Social</button>
        </fieldset></form><p id="social-feedback" role="status">${escape(message)}</p></div>`;
      const form=root.querySelector('form'),fieldset=form.querySelector('fieldset'),feedback=root.querySelector('#social-feedback');let busy=false;
      const input=()=>({version:config.version,expected_username:root.querySelector('#social-username').value,menu_title:root.querySelector('#social-menu-title').value,enabled:root.querySelector('#social-enabled').checked,app_id:root.querySelector('#social-app-id').value,app_secret:root.querySelector('#social-app-secret').value});
      async function task(action,success) {
        if(busy)return;busy=true;fieldset.disabled=true;feedback.textContent='Aguarde…';
        try {await action();if(success)render(success);}catch(error){feedback.textContent=error.message;fieldset.disabled=false;}finally{busy=false;}
      }
      const save=async()=>{config=await api('saveSocialConfig',{record:input()});};
      form.addEventListener('submit',event=>{event.preventDefault();void task(save,'Configurações sociais salvas.');});
      root.querySelector('#social-connect').addEventListener('click',()=>{if(!form.reportValidity())return;void task(async()=>{await save();const result=await api('beginInstagramConnect');const url=new URL(result.url);if(url.origin!=='https://www.instagram.com' || url.pathname!=='/oauth/authorize')throw Error('URL de conexão inválida.');location.assign(url.href);});});
      root.querySelector('#social-test').addEventListener('click',()=>void task(async()=>{config=await api('testInstagramConnection');},'Conexão confirmada. Perfil e publicações acessíveis.'));
      root.querySelector('#social-feed').addEventListener('click',()=>window.SoloInstagram.openModal(()=>api('getInstagramFeedAdmin',{}, {silent:true})));
      root.querySelector('#social-disconnect')?.addEventListener('click',()=>void task(async()=>{config=await api('disconnectInstagram',{version:config.version});},'Conta desconectada da SOLO. O menu foi desativado.'));
    }
    render();
  }
  window.SoloSocialSettings={mount};
})();
