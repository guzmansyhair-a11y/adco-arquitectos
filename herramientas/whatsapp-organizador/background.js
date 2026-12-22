// Organizador de WhatsApp – proceso de fondo: registra contactos y descargas.
// Es el único lugar que borra archivos, y vuelve a comprobar el 🔒 justo antes de hacerlo.
importScripts('comun.js');

const MINUTO = 60 * 1000;

function upsertContacto(d, nombre, cambios = {}) {
  nombre = (nombre || '').trim();
  if (!nombre) return null;
  const { contactos, ajustes } = d;
  let c = contactos[nombre];
  if (!c) {
    c = contactos[nombre] = {
      nombre,
      telefono: pareceTelefono(nombre) ? nombre.replace(/[^\d+]/g, '') : '',
      categoria: categoriaPorNombre(nombre, ajustes),
      categoriaManual: false,
      rubro: rubroPorNombre(nombre, ajustes),
      rubroManual: false,
      conservar: false,     // 🔒 puesto a mano; por nombre se calcula en chatProtegido
      // En WhatsApp Web un chat cuyo título es un número = contacto NO guardado en tu celular
      guardado: !pareceTelefono(nombre),
      nombrePerfil: '',     // el "~ Nombre" que la persona puso en su WhatsApp
      nombreGuardar: '',    // cómo lo quieres guardar en tus contactos
      notas: '',
      primerRegistro: new Date().toISOString(),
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

const conPerfil = perfil => (perfil ? { nombrePerfil: perfil } : {});

// ---------- Mensajes de WhatsApp Web y del panel ----------
// Cada acción recibe los datos ya leídos (d) y los modifica; modificarDatos los guarda.
const ACCIONES = {
  version: () => ({ version: VERSION }),

  // Se abrió (o se cerró: nombre = null) un chat en WhatsApp Web
  async chatActual(d, { nombre, perfil }) {
    // Números sin guardar, ferreterías y chats que se conservan se registran aunque no les hayas escrito
    if (nombre && (pareceTelefono(nombre) || d.contactos[nombre] ||
        rubroPorNombre(nombre + ' ' + (perfil || ''), d.ajustes) === 'ferreteria' ||
        [nombre, perfil].some(t => tienePalabraConservar(t, d.ajustes)))) {
      upsertContacto(d, nombre, conPerfil(perfil));
    }
    // storage.session se vacía al reiniciar Chrome o actualizar la extensión: así una descarga
    // nunca se atribuye a un chat que estaba abierto en otra sesión.
    const { abierto } = await chrome.storage.session.get('abierto');
    const ts = Date.now();
    const cambios = { abierto: nombre ? { nombre, ts } : null };
    const protegido = [nombre, abierto?.nombre].find(n => chatProtegido(n, d));
    if (protegido) cambios.conservado = { nombre: protegido, ts };
    await chrome.storage.session.set(cambios);
  },

  enviado(d, { nombre, perfil }) {
    const c = upsertContacto(d, nombre, conPerfil(perfil));
    if (!c) return;
    c.enviados = (c.enviados || 0) + 1;
    c.ultimoEnvio = new Date().toISOString();
    c.leTeEscribiste = true;
  },

  escaneo(d, { chats = [], incluirTodos }) {
    let nuevos = 0;
    const hoy = new Date().toISOString();
    for (const ch of chats) {
      const existia = !!d.contactos[ch.nombre];
      // Registramos: chats donde el último mensaje es tuyo (palomitas), números NO guardados, ferreterías,
      // los que se conservan y los que ya existían (para actualizar la fecha de escaneo).
      const especial = (!ch.esGrupo && pareceTelefono(ch.nombre)) ||
        rubroPorNombre(ch.nombre, d.ajustes) === 'ferreteria' ||
        [ch.nombre, ch.perfil].some(t => tienePalabraConservar(t, d.ajustes));
      if (!existia && !ch.ultimoMio && !especial && !incluirTodos) continue;
      const c = upsertContacto(d, ch.nombre, { vistoEnEscaneo: hoy, ...conPerfil(ch.perfil) });
      if (!c) continue;
      if (ch.ultimoMio) c.leTeEscribiste = true;
      if (ch.esGrupo) c.esGrupo = true;
      if (!existia) nuevos++;
    }
    const lista = Object.values(d.contactos);
    return {
      nuevos, total: lista.length,
      noGuardados: lista.filter(c => !c.esGrupo && c.guardado === false).length,
      ferreterias: lista.filter(c => c.rubro === 'ferreteria').length,
      conservados: lista.filter(c => chatProtegido(c.nombre, d)).map(c => c.nombre)
    };
  },

  reclasificarDescargas: d => reclasificar(d),

  // Busca en el historial de descargas de Chrome todo lo que vino de WhatsApp Web
  async importarDescargasPrevias(d) {
    let n = 0;
    for (const item of await chrome.downloads.search({ limit: 0 })) {
      if (!esDeWhatsApp(item) || d.descargas[claveDescarga(item)]) continue;
      registrarDescarga(d, item);
      n++;
    }
    await reclasificar(d);
    return { n };
  },

  async borrarDescargas(d, { claves = [] }) {
    const r = { borrados: 0, bytes: 0, conservados: 0, fallos: 0 };
    // Al buscar, Chrome revisa en segundo plano qué archivos siguen en su lugar: le damos un momento
    await chrome.downloads.search({ limit: 0 });
    await new Promise(listo => setTimeout(listo, 500));
    for (const clave of claves) {
      const reg = d.descargas[clave];
      if (!reg || !sePuedeBorrar(reg, d)) { r.conservados++; continue; }
      // ¿Ese número de descarga sigue siendo ESTE archivo de WhatsApp?
      const [item] = await chrome.downloads.search({ id: reg.id });
      if (!item?.exists || claveDescarga(item) !== clave || !esDeWhatsApp(item)) { reg.existe = false; r.fallos++; continue; }
      try {
        await chrome.downloads.removeFile(reg.id);
      } catch (e) {
        r.fallos++; // abierto en otro programa, movido o ya borrado: no lo damos por borrado
        continue;
      }
      reg.existe = false;
      reg.borrado = new Date().toISOString();
      r.borrados++;
      r.bytes += reg.bytes || 0;
      await chrome.storage.local.set({ descargas: d.descargas }); // por si Chrome se cierra a la mitad
      await chrome.downloads.erase({ id: reg.id }).catch(() => {});
    }
    return r;
  }
};

chrome.runtime.onMessage.addListener((msg, _remitente, responder) => {
  const accion = ACCIONES[msg.type];
  if (!accion) { responder({ ok: false, error: 'mensaje desconocido' }); return; }
  modificarDatos(d => accion(d, msg))
    .then(r => responder({ ok: true, ...r }), e => responder({ ok: false, error: e.message }));
  return true; // respuesta asíncrona
});

// ---------- Descargas que vienen de WhatsApp Web ----------
function esDeWhatsApp(item) {
  const campos = [item.url, item.finalUrl, item.referrer].filter(Boolean).join(' ');
  return campos.includes('web.whatsapp.com');
}

function tipoMedia(item) {
  const mime = item.mime || '';
  const ext = extension(item.filename);
  if (mime.startsWith('video/') || ['mp4', 'mov', '3gp', 'mkv', 'webm', 'avi'].includes(ext)) return 'video';
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'].includes(ext)) return 'imagen';
  if (mime.startsWith('audio/') || ['opus', 'ogg', 'mp3', 'm4a', 'aac', 'wav'].includes(ext)) return 'audio';
  return 'documento';
}

// Crea o actualiza el registro de una descarga. «origen» solo cuenta al crearlo.
function registrarDescarga(d, item, origen = {}) {
  const clave = claveDescarga(item);
  const r = d.descargas[clave] || { id: item.id, fecha: item.startTime, chat: null, ...origen };
  r.archivo = item.filename || r.archivo || '';
  r.bytes = [item.fileSize, item.totalBytes, r.bytes].find(n => n > 0) || 0;
  r.mime = item.mime || r.mime || '';
  r.tipo = tipoMedia(item);
  r.existe = item.exists !== false;
  r.estado = item.state;
  if (!r.categoriaManual) Object.assign(r, clasificarDescarga(r, d));
  d.descargas[clave] = r;
}

chrome.downloads.onCreated.addListener(item => {
  if (!esDeWhatsApp(item)) return;
  modificarDatos(async d => {
    const { abierto, conservado } = await chrome.storage.session.get(['abierto', 'conservado']);
    const hace = x => Date.now() - x.ts;
    const chat = abierto && hace(abierto) < 30 * MINUTO ? abierto.nombre : null;
    // Un video grande tarda en bajar y mientras puedes cambiar de chat: si hace poco estuvo
    // abierto uno que se conserva, el archivo pudo venir de ahí.
    const pudoVenirDe = conservado && conservado.nombre !== chat && hace(conservado) < 10 * MINUTO
      ? conservado.nombre : null;
    registrarDescarga(d, item, { chat, pudoVenirDe });
  });
});

chrome.downloads.onChanged.addListener(({ id }) => {
  modificarDatos(async d => {
    const [item] = await chrome.downloads.search({ id });
    if (item && d.descargas[claveDescarga(item)]) registrarDescarga(d, item);
  });
});

// Vuelve a clasificar contactos y archivos con los ajustes actuales
async function reclasificar(d) {
  for (const c of Object.values(d.contactos)) {
    if (!c.rubroManual) c.rubro = rubroPorNombre(c.nombre + ' ' + (c.nombrePerfil || ''), d.ajustes);
    if (!c.categoriaManual) c.categoria = c.rubro === 'ferreteria' ? 'trabajo' : categoriaPorNombre(c.nombre, d.ajustes);
    if (c.guardado === undefined) c.guardado = !pareceTelefono(c.nombre);
  }
  const enChrome = new Map((await chrome.downloads.search({ limit: 0 })).map(i => [claveDescarga(i), i]));
  for (const [clave, r] of Object.entries(d.descargas)) {
    const item = enChrome.get(clave);
    if (item && !esDeWhatsApp(item)) {
      delete d.descargas[clave]; // la 1.1 podía registrar por error archivos que no son de WhatsApp
    } else if (item) {
      registrarDescarga(d, item);
    } else {
      r.existe = false; // ya no está en el historial de Chrome; el registro se queda
      if (!r.categoriaManual) Object.assign(r, clasificarDescarga(r, d));
    }
  }
}

// Al instalar o actualizar: completa los ajustes nuevos sin pisar los tuyos y pasa los registros al formato nuevo
chrome.runtime.onInstalled.addListener(() => {
  modificarDatos(async d => {
    await chrome.storage.local.remove('chatActual'); // la 1.1 lo guardaba aquí
    await reclasificar(d);
  });
});
