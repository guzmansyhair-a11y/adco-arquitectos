// Organizador de WhatsApp – se ejecuta dentro de web.whatsapp.com
// Solo LEE la página: no envía, no borra y no modifica mensajes.

(() => {
  const enviar = msg => {
    try { chrome.runtime.sendMessage(msg); } catch (e) { /* extensión recargada */ }
  };

  // ---------- Chat abierto ----------
  function nombreChatAbierto() {
    const header = document.querySelector('#main header');
    if (!header) return null;
    const el = header.querySelector('span[dir="auto"][title]') ||
               header.querySelector('span[title]') ||
               header.querySelector('span[dir="auto"]');
    const t = el ? (el.getAttribute('title') || el.textContent || '').trim() : '';
    return t || null;
  }

  // Nombre de perfil ("~ Juan Pérez") que WhatsApp muestra junto a números no guardados
  function nombrePerfil(contenedor) {
    if (!contenedor) return '';
    for (const s of contenedor.querySelectorAll('span')) {
      const t = (s.textContent || '').trim();
      if (/^~\s?\S/.test(t) && t.length < 60 && s.children.length === 0) return t.replace(/^~\s?/, '').trim();
    }
    return '';
  }

  // Avisa qué chat está abierto (nombre = null si no hay ninguno). De esto depende saber de qué
  // chat viene cada descarga, y por lo tanto qué se conserva.
  let ultimoChat = null, ultimoPerfil = '', ultimoAviso = 0;
  function avisarChat(refrescar) {
    const nombre = nombreChatAbierto();
    const perfil = nombrePerfil(document.querySelector('#main header'));
    const igual = nombre === ultimoChat && perfil === ultimoPerfil;
    if (igual && !(refrescar && Date.now() - ultimoAviso > 60000)) return;
    ultimoChat = nombre; ultimoPerfil = perfil; ultimoAviso = Date.now();
    enviar({ type: 'chatActual', nombre, perfil });
  }
  setInterval(() => avisarChat(false), 1000);
  // También en cada clic o tecla, ANTES de que WhatsApp lo procese: si cambias de chat y descargas
  // enseguida, la descarga queda en el chat correcto.
  document.addEventListener('click', () => avisarChat(true), true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') avisarChat(true); }, true);

  // ---------- Detectar cuando TÚ envías un mensaje ----------
  let ultimoRegistro = 0;
  function registrarEnvio() {
    const n = nombreChatAbierto();
    if (!n) return;
    const ahora = Date.now();
    if (ahora - ultimoRegistro < 800) return; // evita doble conteo Enter + clic
    ultimoRegistro = ahora;
    enviar({ type: 'enviado', nombre: n, perfil: nombrePerfil(document.querySelector('#main header')) });
    mostrarAviso('Registrado: ' + n);
  }

  // Enter dentro de la caja de texto
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    const t = e.target;
    if (!(t instanceof HTMLElement) || !t.isContentEditable) return;
    if (!t.closest('#main footer') && !t.closest('[data-animate-modal-body]') && !t.closest('div[role="dialog"]')) return;
    if ((t.textContent || '').trim() === '' && !t.closest('div[role="dialog"]')) return;
    registrarEnvio();
  }, true);

  // Clic en el botón de enviar (texto, foto, documento, nota de voz)
  document.addEventListener('click', e => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const boton = t.closest(
      '[data-icon="send"], [data-icon="wds-ic-send-filled"], [data-icon="send-light"], ' +
      'button[aria-label="Enviar"], button[aria-label="Send"], div[aria-label="Enviar"], div[aria-label="Send"]'
    );
    if (boton) registrarEnvio();
  }, true);

  // ---------- Escanear la lista de chats ----------
  const dormir = ms => new Promise(r => setTimeout(r, ms));

  function leerFilasVisibles(mapa) {
    const pane = document.querySelector('#pane-side');
    if (!pane) return;
    const filas = pane.querySelectorAll('[role="listitem"], [role="row"]');
    filas.forEach(f => {
      const span = f.querySelector('span[title]');
      const nombre = span ? span.getAttribute('title').trim() : '';
      if (!nombre || mapa.has(nombre)) return;
      const ultimoMio = !!f.querySelector('[data-icon*="check"], [data-icon*="dblcheck"]');
      const esGrupo = !!f.querySelector('[data-icon="default-group"], [data-icon*="group"]');
      mapa.set(nombre, { nombre, ultimoMio, esGrupo, perfil: nombrePerfil(f) });
    });
  }

  async function escanear(incluirTodos) {
    const pane = document.querySelector('#pane-side');
    if (!pane) return { ok: false, error: 'Abre WhatsApp Web y espera a que cargue la lista de chats.' };
    const mapa = new Map();
    const inicio = pane.scrollTop;
    pane.scrollTop = 0;
    await dormir(500);
    let vueltas = 0, sinCambio = 0;
    while (vueltas < 600 && sinCambio < 4) {
      const antes = mapa.size;
      leerFilasVisibles(mapa);
      const alFinal = pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 4;
      sinCambio = mapa.size === antes ? sinCambio + 1 : 0;
      if (alFinal && sinCambio >= 1) break;
      pane.scrollTop += Math.max(200, pane.clientHeight * 0.8);
      await dormir(350);
      vueltas++;
    }
    pane.scrollTop = inicio;
    const chats = [...mapa.values()];
    const r = await chrome.runtime.sendMessage({ type: 'escaneo', chats, incluirTodos });
    return { ok: true, leidos: chats.length, conMensajeTuyo: chats.filter(c => c.ultimoMio).length, ...r };
  }

  chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
    if (msg.type === 'escanear') {
      mostrarAviso('Escaneando chats… no muevas la lista');
      escanear(!!msg.incluirTodos).then(r => {
        mostrarAviso(r.ok ? `Listo: ${r.leidos} chats leídos, ${r.nuevos} nuevos registrados` : r.error);
        sendResponse(r);
      });
      return true;
    }
    if (msg.type === 'ping') { sendResponse({ ok: true, chat: nombreChatAbierto() }); }
  });

  // ---------- Avisito discreto en pantalla ----------
  let aviso, timer;
  function mostrarAviso(texto) {
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:99999;' +
        'background:#1f2c34;color:#e9edef;padding:8px 14px;border-radius:8px;font:13px system-ui;' +
        'box-shadow:0 2px 8px rgba(0,0,0,.4);pointer-events:none;transition:opacity .3s';
      document.body.appendChild(aviso);
    }
    aviso.textContent = '📒 ' + texto;
    aviso.style.opacity = '1';
    clearTimeout(timer);
    timer = setTimeout(() => { aviso.style.opacity = '0'; }, 2500);
  }
})();
