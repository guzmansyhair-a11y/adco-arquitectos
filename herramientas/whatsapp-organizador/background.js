// Organizador de WhatsApp – service worker
// Es el único que escribe en el almacenamiento para evitar que dos pestañas pisen datos.

const DEFAULT_SETTINGS = {
  // Si el nombre del chat contiene alguna de estas palabras, se marca como TRABAJO.
  palabrasTrabajo: [
    'adco', 'obra', 'arq', 'ing.', 'ingeniero', 'proyecto', 'cemento', 'moctezuma',
    'alonzo', 'contabilidad', 'contador', 'proveedor', 'cliente', 'aleva', 'rancho',
    'ajusco', 'residente', 'cotiz', 'material', 'ferreter', 'andamio', 'despacho'
  ],
  // Archivos con estas extensiones se consideran de trabajo aunque vengan de un chat personal.
  extensionesTrabajo: [
    'pdf', 'dwg', 'dxf', 'skp', 'rvt', 'ifc', 'xls', 'xlsx', 'csv', 'doc', 'docx',
    'ppt', 'pptx', 'kmz', 'kml', 'xml', 'zip', 'rar'
  ],
  // A partir de este tamaño un archivo se considera pesado.
  umbralMB: 5,
  // Si el nombre del chat (o el nombre de perfil) contiene alguna, el rubro es FERRETERÍA.
  palabrasFerreteria: [
    'ferreter', 'tlapaler', 'materiales', 'acero', 'herraje', 'tornill', 'plomer',
    'pintura', 'maderer', 'vidrier', 'aluminio', 'construrama', 'home depot', 'truper'
  ]
};

async function getAll() {
  const d = await chrome.storage.local.get(['contactos', 'descargas', 'ajustes', 'chatActual']);
  return {
    contactos: d.contactos || {},
    descargas: d.descargas || {},
    ajustes: { ...DEFAULT_SETTINGS, ...(d.ajustes || {}) },
    chatActual: d.chatActual || null
  };
}

function normalizar(s) {
  return (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function categoriaPorNombre(nombre, ajustes) {
  const n = normalizar(nombre);
  return ajustes.palabrasTrabajo.some(p => p && n.includes(normalizar(p))) ? 'trabajo' : 'sin clasificar';
}

function rubroPorNombre(texto, ajustes) {
  const n = normalizar(texto);
  return (ajustes.palabrasFerreteria || []).some(p => p && n.includes(normalizar(p))) ? 'ferreteria' : '';
}

function pareceTelefono(s) {
  return /^\+?[\d\s\-()]{8,}$/.test((s || '').trim());
}

function upsertContacto(contactos, nombre, ajustes, cambios = {}) {
  nombre = (nombre || '').trim();
  if (!nombre) return null;
  const ahora = new Date().toISOString();
  let c = contactos[nombre];
  if (!c) {
    c = contactos[nombre] = {
      nombre,
      telefono: pareceTelefono(nombre) ? nombre.replace(/[^\d+]/g, '') : '',
      categoria: categoriaPorNombre(nombre, ajustes),
      categoriaManual: false,
      rubro: rubroPorNombre(nombre, ajustes),
      rubroManual: false,
      // En WhatsApp Web un chat cuyo título es un número = contacto NO guardado en tu celular
      guardado: !pareceTelefono(nombre),
      nombrePerfil: '',     // el "~ Nombre" que la persona puso en su WhatsApp
      nombreGuardar: '',    // cómo lo quieres guardar en tus contactos
      notas: '',
      primerRegistro: ahora,
      ultimoEnvio: null,
      enviados: 0,
      leTeEscribiste: false,
      vistoEnEscaneo: null
    };
  }
  Object.assign(c, cambios);
  // datos que pueden llegar después (nombre de perfil) mejoran la clasificación automática
  if (!c.rubroManual && !c.rubro) c.rubro = rubroPorNombre(c.nombre + ' ' + (c.nombrePerfil || ''), ajustes);
  if (c.rubro === 'ferreteria' && !c.categoriaManual) c.categoria = 'trabajo';
  if (!c.nombreGuardar && c.nombrePerfil) c.nombreGuardar = c.nombrePerfil;
  return c;
}

// ---------- Mensajes del content script y del panel ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const data = await getAll();

    if (msg.type === 'chatActual') {
      await chrome.storage.local.set({ chatActual: { nombre: msg.nombre, ts: Date.now() } });
      // Si es un número sin guardar o una ferretería, lo registramos aunque no le hayas escrito
      const esNoGuardado = pareceTelefono(msg.nombre);
      const esFerre = rubroPorNombre(msg.nombre + ' ' + (msg.perfil || ''), data.ajustes) === 'ferreteria';
      if (esNoGuardado || esFerre || data.contactos[msg.nombre]) {
        upsertContacto(data.contactos, msg.nombre, data.ajustes, msg.perfil ? { nombrePerfil: msg.perfil } : {});
        await chrome.storage.local.set({ contactos: data.contactos });
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'enviado') {
      const c = upsertContacto(data.contactos, msg.nombre, data.ajustes, msg.perfil ? { nombrePerfil: msg.perfil } : {});
      if (c) {
        c.enviados = (c.enviados || 0) + 1;
        c.ultimoEnvio = new Date().toISOString();
        c.leTeEscribiste = true;
        await chrome.storage.local.set({ contactos: data.contactos });
      }
      sendResponse({ ok: !!c });
      return;
    }

    if (msg.type === 'escaneo') {
      // msg.chats = [{nombre, ultimoMioConPalomitas}]
      let nuevos = 0;
      const hoy = new Date().toISOString();
      for (const ch of msg.chats || []) {
        const existia = !!data.contactos[ch.nombre];
        // Registramos: chats donde el último mensaje es tuyo (palomitas), números NO guardados,
        // ferreterías, y los que ya existían (para actualizar la fecha de escaneo).
        const especial = (!ch.esGrupo && pareceTelefono(ch.nombre)) ||
          rubroPorNombre(ch.nombre, data.ajustes) === 'ferreteria';
        if (!existia && !ch.ultimoMio && !especial && !msg.incluirTodos) continue;
        const c = upsertContacto(data.contactos, ch.nombre, data.ajustes,
          { vistoEnEscaneo: hoy, ...(ch.perfil ? { nombrePerfil: ch.perfil } : {}) });
        if (ch.ultimoMio) c.leTeEscribiste = true;
        if (ch.esGrupo) c.esGrupo = true;
        if (!existia) nuevos++;
      }
      await chrome.storage.local.set({ contactos: data.contactos });
      const lista = Object.values(data.contactos);
      sendResponse({
        ok: true, nuevos, total: lista.length,
        noGuardados: lista.filter(c => !c.esGrupo && c.guardado === false).length,
        ferreterias: lista.filter(c => c.rubro === 'ferreteria').length
      });
      return;
    }

    if (msg.type === 'reclasificarDescargas') {
      await reclasificarDescargas();
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'importarDescargasPrevias') {
      const n = await importarDescargasPrevias();
      sendResponse({ ok: true, n });
      return;
    }

    sendResponse({ ok: false, error: 'mensaje desconocido' });
  })();
  return true; // respuesta asíncrona
});

// ---------- Descargas que vienen de WhatsApp Web ----------
function esDeWhatsApp(item) {
  const campos = [item.url, item.finalUrl, item.referrer].filter(Boolean).join(' ');
  return campos.includes('web.whatsapp.com');
}

function extension(nombreArchivo) {
  const base = (nombreArchivo || '').split(/[\\/]/).pop();
  const i = base.lastIndexOf('.');
  return i > 0 ? base.slice(i + 1).toLowerCase() : '';
}

function tipoMedia(item) {
  const mime = item.mime || '';
  const ext = extension(item.filename);
  if (mime.startsWith('video/') || ['mp4', 'mov', '3gp', 'mkv', 'webm', 'avi'].includes(ext)) return 'video';
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'].includes(ext)) return 'imagen';
  if (mime.startsWith('audio/') || ['opus', 'ogg', 'mp3', 'm4a', 'aac', 'wav'].includes(ext)) return 'audio';
  return 'documento';
}

function clasificarDescarga(d, contactos, ajustes) {
  const ext = extension(d.archivo);
  if (ajustes.extensionesTrabajo.includes(ext)) return { categoria: 'trabajo', motivo: 'tipo de archivo .' + ext };
  if (/pdf|msword|officedocument|ms-excel|ms-powerpoint|spreadsheet|presentation|dwg|dxf|csv|zip|rar/i.test(d.mime || '')) {
    return { categoria: 'trabajo', motivo: 'documento (' + d.mime + ')' };
  }
  const c = d.chat ? contactos[d.chat] : null;
  if (c && c.categoria === 'trabajo') return { categoria: 'trabajo', motivo: 'chat de trabajo' };
  if (d.chat && categoriaPorNombre(d.chat, ajustes) === 'trabajo') return { categoria: 'trabajo', motivo: 'chat de trabajo' };
  const nArch = normalizar(d.archivo);
  if (ajustes.palabrasTrabajo.some(p => p && nArch.includes(normalizar(p)))) return { categoria: 'trabajo', motivo: 'nombre del archivo' };
  if (c && c.categoria === 'personal') return { categoria: 'personal', motivo: 'chat personal' };
  return { categoria: 'no trabajo', motivo: d.chat ? 'chat sin clasificar' : 'chat desconocido' };
}

async function guardarDescarga(item, chatNombre) {
  const data = await getAll();
  const prev = data.descargas[item.id] || {};
  const d = {
    id: item.id,
    archivo: item.filename || prev.archivo || '',
    bytes: item.fileSize || item.totalBytes || prev.bytes || 0,
    mime: item.mime || prev.mime || '',
    tipo: tipoMedia(item),
    fecha: item.startTime || prev.fecha || new Date().toISOString(),
    existe: item.exists !== false,
    estado: item.state || prev.estado || 'in_progress',
    chat: chatNombre !== undefined ? chatNombre : (prev.chat || null),
    categoriaManual: !!prev.categoriaManual,
    categoria: prev.categoria,
    motivo: prev.motivo
  };
  if (!d.categoriaManual) Object.assign(d, clasificarDescarga(d, data.contactos, data.ajustes));
  data.descargas[item.id] = d;
  await chrome.storage.local.set({ descargas: data.descargas });
}

chrome.downloads.onCreated.addListener(async item => {
  if (!esDeWhatsApp(item)) return;
  const { chatActual } = await getAll();
  // Si el chat abierto se registró hace menos de 30 min, lo asociamos a la descarga.
  const chat = chatActual && Date.now() - chatActual.ts < 30 * 60 * 1000 ? chatActual.nombre : null;
  await guardarDescarga(item, chat);
});

chrome.downloads.onChanged.addListener(async delta => {
  const { descargas } = await getAll();
  if (!descargas[delta.id]) return;
  const [item] = await chrome.downloads.search({ id: delta.id });
  if (item) await guardarDescarga(item);
});

async function reclasificarDescargas() {
  const data = await getAll();
  for (const c of Object.values(data.contactos)) {
    if (!c.rubroManual) c.rubro = rubroPorNombre(c.nombre + ' ' + (c.nombrePerfil || ''), data.ajustes);
    if (!c.categoriaManual) c.categoria = c.rubro === 'ferreteria' ? 'trabajo' : categoriaPorNombre(c.nombre, data.ajustes);
    if (c.guardado === undefined) c.guardado = !pareceTelefono(c.nombre);
  }
  await chrome.storage.local.set({ contactos: data.contactos });
  const ids = Object.keys(data.descargas).map(Number);
  for (const id of ids) {
    const [item] = await chrome.downloads.search({ id });
    const d = data.descargas[id];
    if (item) {
      d.archivo = item.filename || d.archivo;
      d.bytes = item.fileSize || item.totalBytes || d.bytes;
      d.existe = item.exists !== false;
      d.estado = item.state;
    } else {
      d.existe = false;
    }
    if (!d.categoriaManual) Object.assign(d, clasificarDescarga(d, data.contactos, data.ajustes));
  }
  await chrome.storage.local.set({ descargas: data.descargas });
}

// Busca en el historial de descargas de Chrome todo lo que vino de WhatsApp Web
async function importarDescargasPrevias() {
  const items = await chrome.downloads.search({ limit: 0 });
  let n = 0;
  const { descargas } = await getAll();
  for (const it of items) {
    if (esDeWhatsApp(it) && !descargas[it.id]) {
      await guardarDescarga(it, null);
      n++;
    }
  }
  await reclasificarDescargas();
  return n;
}

chrome.runtime.onInstalled.addListener(async () => {
  // completa ajustes nuevos (p. ej. palabras de ferretería) sin pisar lo que ya personalizaste
  const { ajustes } = await chrome.storage.local.get('ajustes');
  await chrome.storage.local.set({ ajustes: { ...DEFAULT_SETTINGS, ...(ajustes || {}) } });
  await reclasificarDescargas();
});
