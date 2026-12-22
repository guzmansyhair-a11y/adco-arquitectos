// Organizador de WhatsApp – panel completo (las reglas y el almacenamiento están en comun.js)
const $ = id => document.getElementById(id);

let estado = { contactos: {}, descargas: {}, ajustes: DEFAULT_SETTINGS };
const seleccion = new Set(); // claves de los archivos marcados para borrar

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
  estado = await leerDatos();
  pintarTodo();
}

async function modificarContacto(nombre, cambios) {
  await modificarDatos(d => { if (d.contactos[nombre]) Object.assign(d.contactos[nombre], cambios); });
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
       cat === 'paraGuardar' ? paraGuardar(c) :
       cat === 'conservar' ? chatProtegido(c.nombre, estado) : c.categoria === cat))
    .filter(c => !q || normalizar([c.nombre, c.telefono, c.notas, c.nombrePerfil, c.nombreGuardar].join(' ')).includes(q))
    .sort((a, b) => (b.ultimoEnvio || b.primerRegistro || '').localeCompare(a.ultimoEnvio || a.primerRegistro || ''));

  const tbody = $('tablaContactos');
  tbody.replaceChildren(...lista.map(c => el('tr', {},
    el('td', {}, c.nombre,
      esNoGuardado(c) ? el('span', { class: 'etq no', style: 'margin-left:6px' }, 'sin guardar') : null,
      c.exportado ? el('span', { class: 'etq trabajo', style: 'margin-left:6px', title: 'Exportado ' + fecha(c.exportado) }, 'exportado') : null,
      c.nombrePerfil ? el('span', { class: 'motivo' }, '~ ' + c.nombrePerfil) : null,
      c.esGrupo ? el('span', { class: 'motivo' }, 'grupo') : null),
    el('td', { class: 'centro' }, candado(c)),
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
      class: 'x', textContent: '✕', disabled: chatProtegido(c.nombre, estado),
      title: chatProtegido(c.nombre, estado) ? 'Se conserva: no se puede quitar' : 'Quitar de la lista',
      onclick: async () => {
        if (!confirm(`¿Quitar a «${c.nombre}» de la lista? (No afecta WhatsApp)`)) return;
        await modificarDatos(d => { if (!chatProtegido(c.nombre, d)) delete d.contactos[c.nombre]; });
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

// 🔒 Casilla de la columna «Conservar». Por nombre queda fija; en los demás chats la pones tú.
function candado(c) {
  const porNombre = conservadoPorNombre(c.nombre, estado);
  return el('input', {
    type: 'checkbox', checked: chatProtegido(c.nombre, estado), disabled: porNombre,
    title: porNombre ? 'Se conserva porque su nombre, perfil o notas tienen una palabra de la lista de Ajustes' : 'No borrar nada de este chat',
    'aria-label': 'Conservar ' + c.nombre,
    onchange: e => {
      if (!e.target.checked && !confirm(`¿Dejar de conservar «${c.nombre}»?\n\nSus archivos podrían volver a aparecer para borrar.`)) {
        e.target.checked = true;
        return;
      }
      modificarContacto(c.nombre, { conservar: e.target.checked });
    }
  });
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
    const palabras = estado.ajustes.palabrasConservar.join(', ');
    const conservados = !r.ok ? '' : r.conservados.length
      ? `\n\n🔒 Se conservan completos: ${r.conservados.slice(0, 10).join(', ')}`
      : palabras && `\n\n⚠ No encontré ningún chat con: ${palabras}. Si tiene otro nombre, marca «Incluir chats donde no he escrito», ` +
        'escanea otra vez y ponle el candado 🔒 en la tabla.';
    alert(r.ok
      ? `Escaneo terminado.\n\nChats leídos: ${r.leidos}\nCon último mensaje tuyo: ${r.conMensajeTuyo}\nNuevos registrados: ${r.nuevos}\nTotal en la lista: ${r.total}\n\nSin guardar en tu celular: ${r.noGuardados}\nFerreterías: ${r.ferreterias}${conservados}`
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
  const filas = [['Nombre en WhatsApp', 'Nombre para guardar', 'Teléfono', 'Rubro', 'Categoría', 'Se conserva (histórico)', 'Guardado en celular', 'Grupo', 'Mensajes que envié', 'Último envío', 'Primer registro', 'Notas']];
  for (const c of Object.values(estado.contactos)) {
    filas.push([c.nombre, nombreParaGuardar(c), c.telefono, RUBROS[c.rubro || ''], c.categoria, chatProtegido(c.nombre, estado) ? 'sí' : 'no', esNoGuardado(c) ? 'no' : 'sí', c.esGrupo ? 'sí' : 'no', c.enviados || 0,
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

  const ahora = new Date().toISOString();
  await modificarDatos(d => conTel.forEach(c => { if (d.contactos[c.nombre]) d.contactos[c.nombre].exportado = ahora; }));
  alert(`Listo: ${conTel.length} contactos en el archivo .vcf.` +
    (sinTel ? `\n${sinTel} se quedaron fuera porque no tienen teléfono (escríbelo en la tabla y vuelve a exportar).` : '') +
    '\n\nPara guardarlos: mándate el archivo por WhatsApp o correo y ábrelo en tu celular, ' +
    'o impórtalo en contacts.google.com → Importar.');
});

$('expJson').addEventListener('click', async () => {
  descargar(`respaldo-organizador-whatsapp-${hoy()}.json`, JSON.stringify({ version: 2, ...await leerDatos() }, null, 2), 'application/json');
});

// Restaurar suma, no reemplaza: un respaldo viejo no debe hacer perder el histórico más reciente
function fusionarContacto(actual, respaldo) {
  if (!actual) return respaldo;
  const conValor = Object.fromEntries(Object.entries(respaldo).filter(([, v]) => v !== '' && v != null));
  const fechas = k => [actual[k], respaldo[k]].filter(Boolean).sort();
  return {
    ...actual, ...conValor,
    enviados: Math.max(actual.enviados || 0, respaldo.enviados || 0),
    ultimoEnvio: fechas('ultimoEnvio').pop() || null,
    primerRegistro: fechas('primerRegistro')[0],
    leTeEscribiste: !!(actual.leTeEscribiste || respaldo.leTeEscribiste),
    conservar: !!(actual.conservar || respaldo.conservar)
  };
}

$('impJson').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const respaldo = JSON.parse(await f.text());
    if (!respaldo.contactos) throw new Error('El archivo no parece un respaldo de esta extensión.');
    const archivos = conClave(respaldo.descargas);
    await modificarDatos(d => {
      for (const [n, c] of Object.entries(respaldo.contactos)) d.contactos[n] = fusionarContacto(d.contactos[n], c);
      d.descargas = { ...archivos, ...d.descargas };
      const conservar = [...new Set([...d.ajustes.palabrasConservar, ...(respaldo.ajustes?.palabrasConservar || [])])];
      const noBorrarNada = d.ajustes.noBorrarNada || !!respaldo.ajustes?.noBorrarNada;
      d.ajustes = { ...d.ajustes, ...respaldo.ajustes, palabrasConservar: conservar, noBorrarNada };
    });
    await chrome.runtime.sendMessage({ type: 'reclasificarDescargas' });
    alert(`Respaldo restaurado: ${Object.keys(respaldo.contactos).length} contactos y ${Object.keys(archivos).length} registros de archivos.`);
  } catch (err) {
    alert('No se pudo restaurar: ' + err.message);
  }
  e.target.value = '';
});

function hoy() { return new Date().toISOString().slice(0, 10); }

// ---------- MULTIMEDIA ----------
const enDisco = r => r.existe && !r.borrado;
const sumaBytes = lista => lista.reduce((s, r) => s + (r.bytes || 0), 0);

// Qué muestra cada vista del filtro
const VISTAS = {
  candidatos: r => esCandidato(r, estado),
  noTrabajo: r => enDisco(r) && r.categoria !== 'trabajo' && !motivoConservar(r, estado),
  revisar: r => enDisco(r) && r.categoria === 'por revisar' && !motivoConservar(r, estado),
  trabajo: r => r.categoria === 'trabajo',
  conservar: r => !!motivoConservar(r, estado),
  todos: () => true
};
const archivosEnVista = () => Object.entries(estado.descargas).filter(([, r]) => VISTAS[$('filtroMedia').value](r));

function pintarMedia() {
  const todos = Object.values(estado.descargas);
  const vivos = todos.filter(enDisco);
  const conservados = vivos.filter(r => motivoConservar(r, estado));
  $('mTotal').textContent = vivos.length;
  $('mPeso').textContent = tamano(sumaBytes(vivos));
  $('mBorrable').textContent = tamano(sumaBytes(vivos.filter(r => esCandidato(r, estado))));
  $('mConservar').textContent = conservados.length + (conservados.length ? ` · ${tamano(sumaBytes(conservados))}` : '');
  $('avisoNoBorrar').hidden = !estado.ajustes.noBorrarNada;

  const lista = archivosEnVista().sort(([, a], [, b]) => (b.bytes || 0) - (a.bytes || 0));
  const borrables = lista.filter(([, r]) => sePuedeBorrar(r, estado)).map(([clave]) => clave);
  for (const clave of [...seleccion]) if (!borrables.includes(clave)) seleccion.delete(clave);

  $('tablaMedia').replaceChildren(...lista.map(([clave, r]) => filaMedia(clave, r, borrables.includes(clave))));
  $('vacioMedia').style.display = lista.length ? 'none' : '';
  $('selTodos').checked = borrables.length > 0 && borrables.every(clave => seleccion.has(clave));
  actualizarBotonBorrar();
  pintarTelefono(todos);
}

function filaMedia(clave, r, borrable) {
  const conservar = motivoConservar(r, estado);
  const nota = r.borrado ? 'borrado el ' + fecha(r.borrado) :
    r.estado === 'interrupted' ? 'descarga incompleta' :
    !r.existe ? 'ya no está donde se descargó (movido o borrado fuera de aquí)' : '';
  let clasificacion;
  if (conservar) {
    clasificacion = el('span', { class: 'etq conservar' }, '🔒 Se conserva');
  } else {
    clasificacion = el('select', { onchange: e => cambiarCategoriaDescarga(clave, e.target.value) },
      r.categoria === 'por revisar' ? el('option', { value: 'por revisar' }, 'Por revisar') : null,
      el('option', { value: 'trabajo' }, 'Trabajo'), el('option', { value: 'no trabajo' }, 'No trabajo'));
    clasificacion.value = r.categoria === 'personal' ? 'no trabajo' : r.categoria;
  }
  return el('tr', { class: r.borrado ? 'borrado' : r.existe ? '' : 'fuera' },
    el('td', {}, el('input', {
      type: 'checkbox', checked: seleccion.has(clave), disabled: !borrable,
      title: borrable ? '' : conservar ? 'Se conserva: histórico' : r.categoria === 'trabajo' ? 'Protegido: es de trabajo' :
        r.categoria === 'por revisar' ? 'Primero dime si es de trabajo o no' : '',
      onchange: e => { e.target.checked ? seleccion.add(clave) : seleccion.delete(clave); actualizarBotonBorrar(); }
    })),
    el('td', { class: 'archivo', title: r.archivo }, nombreBase(r.archivo) || '(sin nombre)',
      nota ? el('span', { class: 'motivo' }, nota) : null),
    el('td', {}, r.tipo),
    el('td', {}, tamano(r.bytes || 0)),
    el('td', {}, r.chat || '—'),
    el('td', {}, clasificacion, el('span', { class: 'motivo' }, conservar || (r.categoriaManual ? 'marcado a mano' : r.motivo || ''))),
    el('td', {}, fecha(r.fecha))
  );
}

// Chats que no son de trabajo, para limpiarlos en el teléfono. Nunca los que se conservan, ni aquellos de
// donde salió un archivo que se conserva por su nombre (vaciar ese chat borraría el original).
function pintarTelefono(todos) {
  const nada = estado.ajustes.noBorrarNada;
  const nombres = new Set([...Object.keys(estado.contactos), ...todos.map(r => r.chat).filter(Boolean)]);
  const conArchivos = new Set(todos.filter(r => motivoConservar(r, estado)).map(r => r.chat));
  const conservados = [...nombres].filter(n => conArchivos.has(n) || chatProtegido(n, estado));
  $('avisoConservar').hidden = !nada && !conservados.length;
  $('avisoConservar').textContent = nada
    ? '🔒 «No borrar ningún archivo» está activado: en el teléfono tampoco borres nada.'
    : `🔒 En el teléfono tampoco borres nada de: ${conservados.join(', ')}. Se conserva su histórico.`;
  $('notaTelefono').hidden = $('listaTelefono').hidden = nada;

  const chatsPesados = new Map();
  for (const r of todos) if (r.chat && r.categoria !== 'trabajo') chatsPesados.set(r.chat, (chatsPesados.get(r.chat) || 0) + (r.bytes || 0));
  for (const c of Object.values(estado.contactos)) if (c.categoria !== 'trabajo' && !chatsPesados.has(c.nombre)) chatsPesados.set(c.nombre, 0);
  for (const n of conservados) chatsPesados.delete(n);
  $('listaTelefono').replaceChildren(...[...chatsPesados.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 60)
    .map(([n, b]) => el('li', {}, n + (b ? ` · ${tamano(b)} en PC` : ''))));
}

function actualizarBotonBorrar() {
  const bytes = sumaBytes([...seleccion].map(clave => estado.descargas[clave] || {}));
  $('btnBorrar').disabled = !seleccion.size;
  $('btnBorrar').textContent = seleccion.size ? `🗑 Borrar ${seleccion.size} (${tamano(bytes)})` : '🗑 Borrar seleccionados';
}

async function cambiarCategoriaDescarga(clave, categoria) {
  await modificarDatos(d => { if (d.descargas[clave]) Object.assign(d.descargas[clave], { categoria, categoriaManual: true }); });
}

$('filtroMedia').addEventListener('change', pintarMedia);

$('selTodos').addEventListener('change', e => {
  for (const [clave, r] of archivosEnVista()) {
    if (sePuedeBorrar(r, estado)) e.target.checked ? seleccion.add(clave) : seleccion.delete(clave);
  }
  pintarMedia();
});

$('btnImportar').addEventListener('click', async () => {
  const r = await chrome.runtime.sendMessage({ type: 'importarDescargasPrevias' });
  alert(`Se encontraron ${r.n} descargas anteriores de WhatsApp Web en el historial de Chrome.\n\n` +
    'Como no se sabe de qué chat venían, las fotos, videos y audios quedan en la vista «Por revisar» y no se pueden borrar ' +
    'hasta que marques cada uno como «No trabajo». Así no se borra por error algo de un chat que se conserva.');
});

$('btnReclasificar').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'reclasificarDescargas' }));

$('btnBorrar').addEventListener('click', async () => {
  const claves = [...seleccion].filter(clave => estado.descargas[clave] && sePuedeBorrar(estado.descargas[clave], estado));
  if (!claves.length) return;
  const regs = claves.map(clave => estado.descargas[clave]);
  const muestra = regs.slice(0, 8).map(r => `• ${nombreBase(r.archivo)} — ${r.chat || 'chat desconocido'}`).join('\n');
  if (!confirm(`Se borrarán DEFINITIVAMENTE ${regs.length} archivos (${tamano(sumaBytes(regs))}) de tu computadora:\n\n${muestra}` +
    `${regs.length > 8 ? `\n… y ${regs.length - 8} más` : ''}\n\nRevisa que ninguno sea de un chat que debas conservar. ¿Continuar?`)) return;

  // El borrado lo hace background.js, que vuelve a comprobar el candado 🔒 en ese momento
  const r = await chrome.runtime.sendMessage({ type: 'borrarDescargas', claves });
  seleccion.clear();
  actualizarBotonBorrar();
  if (!r?.ok) { alert('No se pudo borrar: ' + (r?.error || 'la extensión no respondió')); return; }
  alert(`Listo: ${r.borrados} archivos borrados (${tamano(r.bytes)} liberados).` +
    (r.conservados ? `\n${r.conservados} no se tocaron porque se conservan 🔒.` : '') +
    (r.fallos ? `\n${r.fallos} no se pudieron borrar (abiertos en otro programa, movidos o ya borrados).` : ''));
});

// ---------- AJUSTES ----------
function pintarAjustes() {
  if (document.activeElement?.matches?.('#tab-ajustes textarea, #tab-ajustes input')) return;
  $('aConservar').value = estado.ajustes.palabrasConservar.join('\n');
  $('aNoBorrar').checked = estado.ajustes.noBorrarNada;
  $('aPalabras').value = estado.ajustes.palabrasTrabajo.join('\n');
  $('aExt').value = estado.ajustes.extensionesTrabajo.join('\n');
  $('aFerre').value = estado.ajustes.palabrasFerreteria.join('\n');
  $('aUmbral').value = estado.ajustes.umbralMB;
}

// El candado general se aplica al momento, sin esperar a «Guardar»
$('aNoBorrar').addEventListener('change', e => {
  const noBorrarNada = e.target.checked;
  modificarDatos(d => { d.ajustes.noBorrarNada = noBorrarNada; });
});

$('btnGuardarAjustes').addEventListener('click', async () => {
  const lineas = id => $(id).value.split('\n').map(s => s.trim()).filter(Boolean);
  const ajustes = {
    palabrasConservar: lineas('aConservar').map(s => s.toLowerCase()),
    noBorrarNada: $('aNoBorrar').checked,
    palabrasTrabajo: lineas('aPalabras').map(s => s.toLowerCase()),
    extensionesTrabajo: lineas('aExt').map(s => s.toLowerCase().replace(/^\./, '')),
    palabrasFerreteria: lineas('aFerre').map(s => s.toLowerCase()),
    umbralMB: Math.max(0, parseFloat($('aUmbral').value) || 0)
  };
  const quitadas = estado.ajustes.palabrasConservar.filter(p => !ajustes.palabrasConservar.includes(p));
  if (quitadas.length && !confirm(`Vas a dejar de conservar los chats con: ${quitadas.join(', ')}.\n\nSus archivos podrían aparecer para borrar. ¿Seguro?`)) return;
  await modificarDatos(d => { d.ajustes = ajustes; });
  await chrome.runtime.sendMessage({ type: 'reclasificarDescargas' });
  $('msgAjustes').textContent = '✔ Guardado. Los contactos que no cambiaste a mano se reclasificaron.';
  setTimeout(() => { $('msgAjustes').textContent = ''; }, 4000);
});

$('btnBorrarDatos').addEventListener('click', async () => {
  if (!confirm('¿Borrar la lista de contactos y el registro de multimedia guardados en la extensión?\n\n' +
    'Los chats con 🔒 y sus archivos se quedan en la lista. Te recomiendo descargar un respaldo antes.')) return;
  await modificarDatos(d => {
    const filtrar = (obj, sirve) => Object.fromEntries(Object.entries(obj).filter(([, v]) => sirve(v)));
    d.descargas = filtrar(d.descargas, r => motivoConservar(r, d)); // antes que los contactos: ahí está el candado
    d.contactos = filtrar(d.contactos, c => chatProtegido(c.nombre, d));
  });
});

// ---------- refresco en vivo ----------
let pendiente = false;
function pintarTodo() {
  // si estás escribiendo en una celda, espera a que salgas de ella
  if (document.activeElement?.matches?.('#tablaContactos .nota-in')) { pendiente = true; return; }
  pintarContactos(); pintarMedia(); pintarAjustes();
}
document.addEventListener('focusout', () => { if (pendiente) { pendiente = false; setTimeout(pintarTodo, 50); } });
chrome.storage.onChanged.addListener((_cambios, area) => { if (area === 'local') cargar(); });

cargar();
// Si se cambiaron los archivos y solo se reinició Chrome, el proceso de fondo sigue siendo el anterior
chrome.runtime.sendMessage({ type: 'version' }).then(r => {
  if (r?.version === VERSION) chrome.runtime.sendMessage({ type: 'reclasificarDescargas' }); // pone al día los registros
  else $('avisoVersion').hidden = false;
});
$('btnRecargar').addEventListener('click', () => chrome.runtime.reload());
