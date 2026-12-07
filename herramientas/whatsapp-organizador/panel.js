// Organizador de WhatsApp – panel completo
const $ = id => document.getElementById(id);
const MB = 1048576;

let estado = { contactos: {}, descargas: {}, ajustes: { palabrasTrabajo: [], extensionesTrabajo: [], umbralMB: 5 } };
const seleccion = new Set();

// ---------- utilidades ----------
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const h of hijos) if (h != null) e.append(h instanceof Node ? h : document.createTextNode(String(h)));
  return e;
}
const tamano = b => b >= MB ? (b / MB).toFixed(1) + ' MB' : (b / 1024).toFixed(0) + ' KB';
const fecha = iso => iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const nombreBase = ruta => (ruta || '').split(/[\\/]/).pop();
const normalizar = s => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function descargar(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const a = el('a', { href: URL.createObjectURL(blob), download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const csvCampo = v => {
  const s = (v ?? '').toString();
  return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

async function cargar() {
  const d = await chrome.storage.local.get(['contactos', 'descargas', 'ajustes']);
  estado.contactos = d.contactos || {};
  estado.descargas = d.descargas || {};
  estado.ajustes = { ...estado.ajustes, ...(d.ajustes || {}) };
  pintarTodo();
}

async function modificarContacto(nombre, cambios) {
  const { contactos = {} } = await chrome.storage.local.get('contactos');
  if (!contactos[nombre]) return;
  Object.assign(contactos[nombre], cambios);
  await chrome.storage.local.set({ contactos });
  // si cambió la categoría, la multimedia de ese chat se reclasifica
  if ('categoria' in cambios) await chrome.runtime.sendMessage({ type: 'reclasificarDescargas' });
}

// ---------- pestañas ----------
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('nav button, .tab').forEach(x => x.classList.remove('activo'));
  b.classList.add('activo');
  $('tab-' + b.dataset.tab).classList.add('activo');
}));

// ---------- CONTACTOS ----------
function pintarContactos() {
  const q = normalizar($('buscar').value);
  const cat = $('filtroCat').value;
  const lista = Object.values(estado.contactos)
    .filter(c => !cat ||
      (cat === 'noGuardados' ? esNoGuardado(c) :
       cat === 'ferreteria' ? c.rubro === 'ferreteria' :
       cat === 'paraGuardar' ? paraGuardar(c) : c.categoria === cat))
    .filter(c => !q || normalizar([c.nombre, c.telefono, c.notas, c.nombrePerfil, c.nombreGuardar].join(' ')).includes(q))
    .sort((a, b) => (b.ultimoEnvio || b.primerRegistro || '').localeCompare(a.ultimoEnvio || a.primerRegistro || ''));

  const tbody = $('tablaContactos');
  tbody.replaceChildren(...lista.map(c => el('tr', {},
    el('td', {}, c.nombre,
      esNoGuardado(c) ? el('span', { class: 'etq no', style: 'margin-left:6px' }, 'sin guardar') : null,
      c.exportado ? el('span', { class: 'etq trabajo', style: 'margin-left:6px', title: 'Exportado ' + fecha(c.exportado) }, 'exportado') : null,
      c.nombrePerfil ? el('span', { class: 'motivo' }, '~ ' + c.nombrePerfil) : null,
      c.esGrupo ? el('span', { class: 'motivo' }, 'grupo') : null),
    el('td', {}, el('input', {
      class: 'nota-in', value: c.nombreGuardar || '', placeholder: esNoGuardado(c) ? 'Ej. Ferretería López' : '',
      onchange: e => modificarContacto(c.nombre, { nombreGuardar: e.target.value.trim() })
    })),
    el('td', {}, el('input', {
      class: 'nota-in', value: c.telefono || '', placeholder: '+52…',
      onchange: e => modificarContacto(c.nombre, { telefono: e.target.value.trim() })
    })),
    el('td', {}, (() => {
      const s = el('select', {
        onchange: e => modificarContacto(c.nombre, {
          rubro: e.target.value, rubroManual: true,
          ...(e.target.value === 'ferreteria' && !c.categoriaManual ? { categoria: 'trabajo' } : {})
        })
      }, ...Object.entries(RUBROS).map(([v, t]) => el('option', { value: v }, t)));
      s.value = c.rubro || '';
      return s;
    })()),
    el('td', {}, (() => {
      const s = el('select', { onchange: e => modificarContacto(c.nombre, { categoria: e.target.value, categoriaManual: true }) },
        ...['trabajo', 'personal', 'sin clasificar'].map(v => el('option', { value: v }, v[0].toUpperCase() + v.slice(1))));
      s.value = c.categoria;
      return s;
    })()),
    el('td', {}, c.enviados || 0),
    el('td', {}, fecha(c.ultimoEnvio)),
    el('td', {}, el('input', {
      class: 'nota-in', value: c.notas || '', placeholder: 'Obra, empresa, puesto…',
      onchange: e => modificarContacto(c.nombre, { notas: e.target.value })
    })),
    el('td', {}, el('button', {
      class: 'x', title: 'Quitar de la lista', textContent: '✕',
      onclick: async () => {
        if (!confirm(`¿Quitar a «${c.nombre}» de la lista? (No afecta WhatsApp)`)) return;
        const { contactos = {} } = await chrome.storage.local.get('contactos');
        delete contactos[c.nombre];
        await chrome.storage.local.set({ contactos });
      }
    }))
  )));

  const todos = Object.values(estado.contactos);
  const cuenta = k => todos.filter(c => c.categoria === k).length;
  $('resumenContactos').textContent =
    `${todos.length} registrados · ${cuenta('trabajo')} trabajo · ${cuenta('personal')} personal · ` +
    `${todos.filter(c => c.rubro === 'ferreteria').length} ferreterías · ${todos.filter(esNoGuardado).length} sin guardar`;
  $('vacioContactos').style.display = lista.length ? 'none' : '';
}

const RUBROS = { '': '—', ferreteria: 'Ferretería', proveedor: 'Proveedor', cliente: 'Cliente',
  obra: 'Obra / personal de obra', despacho: 'Despacho / oficina', familia: 'Familia / amigos', otro: 'Otro' };
const esNoGuardado = c => !c.esGrupo && c.guardado === false;
const paraGuardar = c => !c.esGrupo && (esNoGuardado(c) || c.rubro === 'ferreteria');
function nombreParaGuardar(c) {
  if (c.nombreGuardar) return c.nombreGuardar;
  if (!esNoGuardado(c)) return c.nombre;
  if (c.nombrePerfil) return c.nombrePerfil;
  return (c.rubro === 'ferreteria' ? 'Ferretería ' : 'WhatsApp ') + (c.telefono || c.nombre);
}

$('buscar').addEventListener('input', pintarContactos);
$('filtroCat').addEventListener('change', pintarContactos);

$('btnEscanear').addEventListener('click', async () => {
  const b = $('btnEscanear');
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (!tabs.length) {
    alert('Abre WhatsApp Web (web.whatsapp.com) en otra pestaña, espera a que cargue tu lista de chats y vuelve a pulsar.');
    chrome.tabs.create({ url: 'https://web.whatsapp.com/' });
    return;
  }
  b.disabled = true; b.textContent = '⏳ Escaneando…';
  try {
    const r = await chrome.tabs.sendMessage(tabs[0].id, { type: 'escanear', incluirTodos: $('incluirTodos').checked });
    alert(r.ok
      ? `Escaneo terminado.\n\nChats leídos: ${r.leidos}\nCon último mensaje tuyo: ${r.conMensajeTuyo}\nNuevos registrados: ${r.nuevos}\nTotal en la lista: ${r.total}\n\nSin guardar en tu celular: ${r.noGuardados}\nFerreterías: ${r.ferreterias}`
      : r.error);
  } catch (e) {
    alert('No pude comunicarme con WhatsApp Web. Recarga esa pestaña (F5) y vuelve a intentarlo.');
  }
  b.disabled = false; b.textContent = '🔄 Escanear WhatsApp Web';
});

$('expGoogle').addEventListener('click', () => {
  // Formato que acepta contacts.google.com → Importar
  const filas = [['Name', 'Phone 1 - Type', 'Phone 1 - Value', 'Group Membership', 'Notes']];
  for (const c of Object.values(estado.contactos)) {
    if (c.esGrupo) continue;
    const grupos = [c.categoria === 'trabajo' ? 'WhatsApp Trabajo' : c.categoria === 'personal' ? 'WhatsApp Personal' : 'WhatsApp'];
    if (c.rubro) grupos.push(RUBROS[c.rubro] === 'Ferretería' ? 'Ferreterías' : RUBROS[c.rubro]);
    if (esNoGuardado(c)) grupos.push('Nuevos de WhatsApp');
    filas.push([nombreParaGuardar(c), c.telefono ? 'Mobile' : '', c.telefono || '', grupos.join(' ::: ') + ' ::: * myContacts', c.notas || '']);
  }
  descargar(`contactos-whatsapp-google-${hoy()}.csv`, filas.map(f => f.map(csvCampo).join(',')).join('\n'), 'text/csv');
});

$('expExcel').addEventListener('click', () => {
  const filas = [['Nombre en WhatsApp', 'Nombre para guardar', 'Teléfono', 'Rubro', 'Categoría', 'Guardado en celular', 'Grupo', 'Mensajes que envié', 'Último envío', 'Primer registro', 'Notas']];
  for (const c of Object.values(estado.contactos)) {
    filas.push([c.nombre, nombreParaGuardar(c), c.telefono, RUBROS[c.rubro || ''], c.categoria, esNoGuardado(c) ? 'no' : 'sí', c.esGrupo ? 'sí' : 'no', c.enviados || 0,
      c.ultimoEnvio ? fecha(c.ultimoEnvio) : '', fecha(c.primerRegistro), c.notas]);
  }
  // BOM + punto y coma para que Excel en español lo abra con columnas correctas
  descargar(`contactos-whatsapp-${hoy()}.csv`, '﻿' + filas.map(f => f.map(csvCampo).join(';')).join('\r\n'), 'text/csv');
});

// Tarjetas de contacto (.vcf): se abren en el celular o en contacts.google.com y quedan GUARDADOS
$('expVcf').addEventListener('click', async () => {
  const candidatos = Object.values(estado.contactos).filter(paraGuardar);
  const conTel = candidatos.filter(c => (c.telefono || '').replace(/\D/g, '').length >= 8);
  const sinTel = candidatos.length - conTel.length;
  if (!conTel.length) {
    alert('No hay ferreterías ni contactos sin guardar con número de teléfono.\n\n' +
      'Escanea WhatsApp Web primero, o escribe el teléfono de las ferreterías en la columna «Teléfono».');
    return;
  }
  const esc = t => (t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const vcf = conTel.map(c => {
    const nombre = nombreParaGuardar(c);
    const cats = ['WhatsApp'];
    if (c.rubro) cats.push(c.rubro === 'ferreteria' ? 'Ferreterías' : RUBROS[c.rubro]);
    return ['BEGIN:VCARD', 'VERSION:3.0',
      `N:;${esc(nombre)};;;`, `FN:${esc(nombre)}`,
      c.rubro === 'ferreteria' ? 'ORG:Ferretería' : null,
      `TEL;TYPE=CELL:${c.telefono.replace(/[^\d+]/g, '')}`,
      `CATEGORIES:${cats.map(esc).join(',')}`,
      c.notas ? `NOTE:${esc(c.notas)}` : null,
      'END:VCARD'].filter(Boolean).join('\r\n');
  }).join('\r\n');
  descargar(`guardar-contactos-${hoy()}.vcf`, vcf, 'text/vcard;charset=utf-8');

  const { contactos = {} } = await chrome.storage.local.get('contactos');
  const ahora = new Date().toISOString();
  conTel.forEach(c => { if (contactos[c.nombre]) contactos[c.nombre].exportado = ahora; });
  await chrome.storage.local.set({ contactos });
  alert(`Listo: ${conTel.length} contactos en el archivo .vcf.` +
    (sinTel ? `\n${sinTel} se quedaron fuera porque no tienen teléfono (escríbelo en la tabla y vuelve a exportar).` : '') +
    '\n\nPara guardarlos: mándate el archivo por WhatsApp o correo y ábrelo en tu celular, ' +
    'o impórtalo en contacts.google.com → Importar.');
});

$('expJson').addEventListener('click', async () => {
  const d = await chrome.storage.local.get(['contactos', 'descargas', 'ajustes']);
  descargar(`respaldo-organizador-whatsapp-${hoy()}.json`, JSON.stringify({ version: 1, ...d }, null, 2), 'application/json');
});

$('impJson').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d.contactos) throw new Error('El archivo no parece un respaldo de esta extensión.');
    const actual = await chrome.storage.local.get(['contactos']);
    const contactos = { ...(actual.contactos || {}), ...d.contactos };
    await chrome.storage.local.set({ contactos, ...(d.ajustes ? { ajustes: d.ajustes } : {}) });
    alert(`Respaldo restaurado: ${Object.keys(d.contactos).length} contactos.`);
  } catch (err) {
    alert('No se pudo restaurar: ' + err.message);
  }
  e.target.value = '';
});

function hoy() { return new Date().toISOString().slice(0, 10); }

// ---------- MULTIMEDIA ----------
function esCandidato(d) {
  return d.existe && !d.borrado && d.categoria !== 'trabajo' && d.bytes >= (estado.ajustes.umbralMB || 0) * MB;
}

function pintarMedia() {
  const todos = Object.values(estado.descargas);
  const vivos = todos.filter(d => d.existe && !d.borrado);
  $('mTotal').textContent = vivos.length;
  $('mPeso').textContent = tamano(vivos.reduce((s, d) => s + (d.bytes || 0), 0));
  $('mBorrable').textContent = tamano(vivos.filter(esCandidato).reduce((s, d) => s + d.bytes, 0));

  const f = $('filtroMedia').value;
  const lista = todos.filter(d =>
    f === 'candidatos' ? esCandidato(d) :
    f === 'noTrabajo' ? d.categoria !== 'trabajo' && d.existe && !d.borrado :
    f === 'trabajo' ? d.categoria === 'trabajo' : true
  ).sort((a, b) => (b.bytes || 0) - (a.bytes || 0));

  for (const id of [...seleccion]) if (!lista.some(d => d.id === id && esBorrable(d))) seleccion.delete(id);

  $('tablaMedia').replaceChildren(...lista.map(d => {
    const borrable = esBorrable(d);
    const chk = el('input', {
      type: 'checkbox', checked: seleccion.has(d.id), disabled: !borrable,
      title: d.categoria === 'trabajo' ? 'Protegido: es de trabajo' : '',
      onchange: e => { e.target.checked ? seleccion.add(d.id) : seleccion.delete(d.id); actualizarBotonBorrar(); }
    });
    const selCat = el('select', {
      onchange: e => cambiarCategoriaDescarga(d.id, e.target.value)
    }, el('option', { value: 'trabajo' }, 'Trabajo'), el('option', { value: 'no trabajo' }, 'No trabajo'));
    selCat.value = d.categoria === 'trabajo' ? 'trabajo' : 'no trabajo';
    return el('tr', { class: d.borrado || !d.existe ? 'borrado' : '' },
      el('td', {}, chk),
      el('td', { class: 'archivo', title: d.archivo }, nombreBase(d.archivo) || '(sin nombre)'),
      el('td', {}, d.tipo),
      el('td', {}, tamano(d.bytes || 0)),
      el('td', {}, d.chat || '—'),
      el('td', {}, selCat, el('span', { class: 'motivo' }, d.categoriaManual ? 'marcado a mano' : (d.motivo || ''))),
      el('td', {}, fecha(d.fecha))
    );
  }));
  $('vacioMedia').style.display = lista.length ? 'none' : '';
  $('selTodos').checked = lista.some(esBorrable) && lista.filter(esBorrable).every(d => seleccion.has(d.id));
  actualizarBotonBorrar();

  // chats no-trabajo para limpiar en el teléfono
  const chatsPesados = new Map();
  for (const d of todos) if (d.chat && d.categoria !== 'trabajo') chatsPesados.set(d.chat, (chatsPesados.get(d.chat) || 0) + (d.bytes || 0));
  for (const c of Object.values(estado.contactos)) if (c.categoria !== 'trabajo' && !chatsPesados.has(c.nombre)) chatsPesados.set(c.nombre, 0);
  $('listaTelefono').replaceChildren(...[...chatsPesados.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 60)
    .map(([n, b]) => el('li', {}, n + (b ? ` · ${tamano(b)} en PC` : ''))));
}

function esBorrable(d) { return d.existe && !d.borrado && d.categoria !== 'trabajo'; }

function actualizarBotonBorrar() {
  const bytes = [...seleccion].reduce((s, id) => s + (estado.descargas[id]?.bytes || 0), 0);
  $('btnBorrar').disabled = !seleccion.size;
  $('btnBorrar').textContent = seleccion.size ? `🗑 Borrar ${seleccion.size} (${tamano(bytes)})` : '🗑 Borrar seleccionados';
}

async function cambiarCategoriaDescarga(id, categoria) {
  const { descargas = {} } = await chrome.storage.local.get('descargas');
  if (!descargas[id]) return;
  descargas[id].categoria = categoria;
  descargas[id].categoriaManual = true;
  await chrome.storage.local.set({ descargas });
}

$('filtroMedia').addEventListener('change', pintarMedia);

$('selTodos').addEventListener('change', e => {
  const f = $('filtroMedia').value;
  Object.values(estado.descargas).forEach(d => {
    const visible = f === 'candidatos' ? esCandidato(d) : f === 'trabajo' ? false : f === 'noTrabajo' ? esBorrable(d) : true;
    if (visible && esBorrable(d)) e.target.checked ? seleccion.add(d.id) : seleccion.delete(d.id);
  });
  pintarMedia();
});

$('btnImportar').addEventListener('click', async () => {
  const r = await chrome.runtime.sendMessage({ type: 'importarDescargasPrevias' });
  alert(`Se encontraron ${r.n} descargas anteriores de WhatsApp Web en el historial de Chrome.\n\n` +
    'Como no se sabe de qué chat venían, se clasifican por tipo de archivo y nombre. Revisa la lista antes de borrar.');
});

$('btnReclasificar').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'reclasificarDescargas' }));

$('btnBorrar').addEventListener('click', async () => {
  const ids = [...seleccion].filter(id => esBorrable(estado.descargas[id] || {}));
  if (!ids.length) return;
  const bytes = ids.reduce((s, id) => s + (estado.descargas[id].bytes || 0), 0);
  const muestra = ids.slice(0, 8).map(id => '• ' + nombreBase(estado.descargas[id].archivo)).join('\n');
  if (!confirm(`Se borrarán DEFINITIVAMENTE ${ids.length} archivos (${tamano(bytes)}) de tu computadora:\n\n${muestra}${ids.length > 8 ? '\n…' : ''}\n\n¿Continuar?`)) return;

  let ok = 0, fallos = 0;
  const { descargas = {} } = await chrome.storage.local.get('descargas');
  for (const id of ids) {
    try {
      await chrome.downloads.removeFile(id);
      ok++;
    } catch (e) {
      fallos++; // ya no existía o se movió
    }
    try { await chrome.downloads.erase({ id }); } catch (e) { /* nada */ }
    if (descargas[id]) { descargas[id].existe = false; descargas[id].borrado = new Date().toISOString(); }
    seleccion.delete(id);
  }
  await chrome.storage.local.set({ descargas });
  alert(`Listo: ${ok} archivos borrados (${tamano(bytes)} liberados aprox.)` + (fallos ? `\n${fallos} ya no existían o se habían movido.` : ''));
});

// ---------- AJUSTES ----------
function pintarAjustes() {
  if ([ 'aPalabras', 'aExt', 'aFerre', 'aUmbral' ].includes(document.activeElement?.id)) return;
  $('aPalabras').value = estado.ajustes.palabrasTrabajo.join('\n');
  $('aExt').value = estado.ajustes.extensionesTrabajo.join('\n');
  $('aFerre').value = (estado.ajustes.palabrasFerreteria || []).join('\n');
  $('aUmbral').value = estado.ajustes.umbralMB;
}

$('btnGuardarAjustes').addEventListener('click', async () => {
  const lineas = id => $(id).value.split('\n').map(s => s.trim()).filter(Boolean);
  const ajustes = {
    palabrasTrabajo: lineas('aPalabras').map(s => s.toLowerCase()),
    extensionesTrabajo: lineas('aExt').map(s => s.toLowerCase().replace(/^\./, '')),
    palabrasFerreteria: lineas('aFerre').map(s => s.toLowerCase()),
    umbralMB: Math.max(0, parseFloat($('aUmbral').value) || 0)
  };
  await chrome.storage.local.set({ ajustes });
  await chrome.runtime.sendMessage({ type: 'reclasificarDescargas' });
  $('msgAjustes').textContent = '✔ Guardado. Los contactos que no cambiaste a mano se reclasificaron.';
  setTimeout(() => { $('msgAjustes').textContent = ''; }, 4000);
});

$('btnBorrarDatos').addEventListener('click', async () => {
  if (!confirm('¿Borrar la lista de contactos y el registro de multimedia guardados en la extensión?\n\nTe recomiendo descargar un respaldo antes.')) return;
  await chrome.storage.local.remove(['contactos', 'descargas']);
});

// ---------- refresco en vivo ----------
let pendiente = false;
function pintarTodo() {
  // si estás escribiendo en una celda, espera a que salgas de ella
  if (document.activeElement?.closest?.('#tablaContactos')) { pendiente = true; return; }
  pintarContactos(); pintarMedia(); pintarAjustes();
}
document.addEventListener('focusout', () => { if (pendiente) { pendiente = false; setTimeout(pintarTodo, 50); } });
chrome.storage.onChanged.addListener((_cambios, area) => { if (area === 'local') cargar(); });

cargar();
