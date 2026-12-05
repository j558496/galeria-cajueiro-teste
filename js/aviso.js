/* Aviso de visitas por Telegram (uso temporário, ex.: acompanhar uma panfletagem).
   Liga/desliga em dados/config.json > avisoTelegram. ATENÇÃO: o token fica visível no código público do site;
   use um bot só para isso e revogue-o (@BotFather > /revoke) ao terminar.
   Não coleta IP, nome nem localização: só página, origem, tipo de aparelho e se é visitante novo. */
const Aviso = {
  _cfg() { const c = (Galeria.config && Galeria.config.avisoTelegram) || {}; return (c.ativo && c.token && c.chatId) ? c : null; },
  _tenta(fn) { try { return fn(); } catch (_) { return null; } },

  /* Origem do visitante: ?origem=panfleto (guardada na sessão, vale também nas páginas seguintes) */
  _origem() {
    const q = new URLSearchParams(location.search).get('origem');
    if (q) Aviso._tenta(() => sessionStorage.setItem('aviso_origem', q.replace(/[^\w\-.]/g, '').slice(0, 40)));
    return Aviso._tenta(() => sessionStorage.getItem('aviso_origem')) || '';
  },

  _desligadoParaMim() {
    const p = new URLSearchParams(location.search).get('semaviso');
    if (p === '0') Aviso._tenta(() => localStorage.removeItem('aviso_off'));
    else if (p !== null) Aviso._tenta(() => localStorage.setItem('aviso_off', '1'));
    return Aviso._tenta(() => localStorage.getItem('aviso_off')) === '1' || p !== null && p !== '0';
  },

  _enviar(linhas) {
    const c = Aviso._cfg(); if (!c) return;
    const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: Galeria.config.fusoHorario || 'America/Fortaleza', dateStyle: 'short', timeStyle: 'medium' }).format(new Date());
    const origem = Aviso._origem();
    const texto = [linhas[0], ...linhas.slice(1), origem ? `Origem: ${origem}` : '', hora].filter(Boolean).join('\n');
    const url = `https://api.telegram.org/bot${encodeURIComponent(c.token)}/sendMessage?chat_id=${encodeURIComponent(c.chatId)}&disable_notification=${c.silencioso ? 'true' : 'false'}&text=${encodeURIComponent(texto)}`;
    // "dispare e esqueça": não espera resposta nem atrasa a página
    Aviso._tenta(() => fetch(url, { mode: 'no-cors', keepalive: true, credentials: 'omit' }).catch(() => {}));
  },

  /* Chamado quando a página termina de carregar. nome = "Home" ou o nome da loja. */
  iniciar(nome) {
    if (!Aviso._cfg() || Aviso._desligadoParaMim()) return;
    Aviso._nome = nome;
    const chave = 'aviso_pag_' + nome;
    if (Aviso._tenta(() => sessionStorage.getItem(chave))) { Aviso._ouvirCliques(); return; } // recarregar a página não repete o aviso
    Aviso._tenta(() => sessionStorage.setItem(chave, '1'));
    const voltou = Aviso._tenta(() => localStorage.getItem('aviso_visto')) === '1';
    Aviso._tenta(() => localStorage.setItem('aviso_visto', '1'));
    const app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    const celular = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    let ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (_) {}
    if (ref === location.hostname) ref = '';
    Aviso._enviar([
      `👀 Visita: ${nome}`,
      `${voltou ? 'Já tinha visitado antes' : 'Visitante novo'} • ${celular ? 'celular' : 'computador'}${app ? ' • app instalado' : ''}`,
      ref ? `Veio de: ${ref}` : ''
    ]);
    Aviso._ouvirCliques();
  },

  /* Cliques de contato (WhatsApp) e em anúncios */
  _ouvirCliques() {
    if (Aviso._ouvindo) return; Aviso._ouvindo = true;
    let ultimo = 0;
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const href = a.getAttribute('href') || '';
      const tipo = /wa\.me|api\.whatsapp\.com/i.test(href) ? '💬 Clicou no WhatsApp'
        : /sponsored/.test(a.rel || '') ? '📢 Clicou em anúncio' : '';
      if (!tipo || Date.now() - ultimo < 3000) return;
      ultimo = Date.now();
      Aviso._enviar([`${tipo}`, `Página: ${Aviso._nome || ''}`]);
    }, true);
  }
};
