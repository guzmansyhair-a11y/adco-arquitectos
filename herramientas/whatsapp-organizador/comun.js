// Organizador de WhatsApp – reglas compartidas por el panel, la ventanita y el proceso de fondo.
// Qué se conserva y qué se puede borrar se decide SOLO aquí (chatProtegido y sePuedeBorrar).

const VERSION = '1.2.0'; // la misma que en manifest.json; sirve para notar una actualización a medias
const MB = 1048576;

const DEFAULT_SETTINGS = {
  // 🔒 HISTÓRICO: de los chats que contengan alguna de estas palabras nunca se borra nada.
  // Se busca en el nombre del chat, su perfil, «Guardar como», tus notas y el nombre del archivo.
  palabrasConservar: ['prueba de vida', 'banorte'],
  // Activado: la extensión no borra ningún archivo de ningún chat.
  noBorrarNada: false,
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

// ---------- Lectura y escritura ----------

// Chrome reutiliza los números de descarga al reiniciar, así que el número solo no identifica
// un archivo: la clave es número + hora de inicio. (La versión 1.1 guardaba solo el número.)
const claveDescarga = d => `${d.id}@${d.startTime || d.fecha}`;
const conClave = descargas =>
  Object.fromEntries(Object.values(descargas || {}).map(d => [claveDescarga(d), d]));

async function leerDatos() {
  const d = await chrome.storage.local.get(['contactos', 'descargas', 'ajustes']);
  return {
    contactos: d.contactos || {},
    descargas: conClave(d.descargas),
    ajustes: { ...DEFAULT_SETTINGS, ...(d.ajustes || {}) }
  };
}

// Lee, modifica y guarda en un solo turno. Sin este candado, dos descargas simultáneas
// (o el panel y una descarga) se pisaban y se perdían registros.
// No llames a modificarDatos dentro de otra: se quedaría esperando para siempre.
function modificarDatos(cambio) {
  return navigator.locks.request('organizador-datos', async () => {
    const d = await leerDatos();
    const resultado = await cambio(d);
    await chrome.storage.local.set(d);
    return resultado;
  });
}

// ---------- Texto ----------
function normalizar(s) {
  return (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Solo letras y números: «PRUEBA-DE-VIDA 🏦» → «pruebadevida»
function compacto(s) {
  return normalizar((s || '').toString().normalize('NFKD')).replace(/[^a-z0-9]/g, '');
}

function pareceTelefono(s) {
  return /^\+?[\d\s\-()]{8,}$/.test((s || '').trim());
}

function extension(nombreArchivo) {
  const base = (nombreArchivo || '').split(/[\\/]/).pop();
  const i = base.lastIndexOf('.');
  return i > 0 ? base.slice(i + 1).toLowerCase() : '';
}

// ---------- Clasificación ----------
function categoriaPorNombre(nombre, ajustes) {
  const n = normalizar(nombre);
  return ajustes.palabrasTrabajo.some(p => p && n.includes(normalizar(p))) ? 'trabajo' : 'sin clasificar';
}

function rubroPorNombre(texto, ajustes) {
  const n = normalizar(texto);
  return ajustes.palabrasFerreteria.some(p => p && n.includes(normalizar(p))) ? 'ferreteria' : '';
}

function clasificarDescarga(r, { contactos, ajustes }) {
  const ext = extension(r.archivo);
  if (ajustes.extensionesTrabajo.includes(ext)) return { categoria: 'trabajo', motivo: 'tipo de archivo .' + ext };
  if (/pdf|msword|officedocument|ms-excel|ms-powerpoint|spreadsheet|presentation|dwg|dxf|csv|zip|rar/i.test(r.mime || '')) {
    return { categoria: 'trabajo', motivo: 'documento (' + r.mime + ')' };
  }
  const c = r.chat ? contactos[r.chat] : null;
  if (c?.categoria === 'trabajo' || categoriaPorNombre(r.chat, ajustes) === 'trabajo') {
    return { categoria: 'trabajo', motivo: 'chat de trabajo' };
  }
  const nArch = normalizar(r.archivo);
  if (ajustes.palabrasTrabajo.some(p => p && nArch.includes(normalizar(p)))) return { categoria: 'trabajo', motivo: 'nombre del archivo' };
  // Si no se sabe de qué chat vino, podría ser de uno que se conserva: lo decide la persona.
  if (r.pudoVenirDe) return { categoria: 'por revisar', motivo: `pudo venir de «${r.pudoVenirDe}»` };
  if (!r.chat) return { categoria: 'por revisar', motivo: 'no sé de qué chat vino' };
  if (c?.categoria === 'personal') return { categoria: 'personal', motivo: 'chat personal' };
  return { categoria: 'no trabajo', motivo: 'chat sin clasificar' };
}

// ---------- 🔒 Qué se conserva ----------
function tienePalabraConservar(texto, ajustes) {
  const t = compacto(texto);
  return ajustes.palabrasConservar.some(p => {
    const c = compacto(p);
    return c ? t.includes(c) : !!p && (texto || '').includes(p); // «c» vacío = palabra sin letras, p. ej. 🏦
  });
}

// Por su nombre (automático) …
function conservadoPorNombre(nombre, { contactos, ajustes }) {
  const c = contactos[nombre] || {};
  return [nombre, c.nombrePerfil, c.nombreGuardar, c.notas].some(t => tienePalabraConservar(t, ajustes));
}

// … o porque le pusiste el candado en la tabla
function chatProtegido(nombre, datos) {
  return !!nombre && (!!datos.contactos[nombre]?.conservar || conservadoPorNombre(nombre, datos));
}

// Por qué un archivo se conserva pase lo que pase ('' si no está protegido)
function motivoConservar(r, datos) {
  if (chatProtegido(r.chat, datos)) return 'histórico del chat';
  if (tienePalabraConservar(r.archivo, datos.ajustes)) return 'nombre del archivo';
  return '';
}

function sePuedeBorrar(r, datos) {
  return !datos.ajustes.noBorrarNada &&
    r.existe && !r.borrado && r.estado === 'complete' &&
    !motivoConservar(r, datos) &&
    (r.categoria === 'personal' || r.categoria === 'no trabajo') &&
    // origen dudoso: solo si la persona lo marcó a mano
    (r.categoriaManual || (!!r.chat && !r.pudoVenirDe));
}

function esCandidato(r, datos) {
  return sePuedeBorrar(r, datos) && r.bytes >= (datos.ajustes.umbralMB || 0) * MB;
}
