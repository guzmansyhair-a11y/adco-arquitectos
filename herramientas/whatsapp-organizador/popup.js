const $ = id => document.getElementById(id);

async function cargar() {
  const datos = await leerDatos();
  $('nContactos').textContent = Object.keys(datos.contactos).length;
  const bytes = Object.values(datos.descargas)
    .filter(r => esCandidato(r, datos))
    .reduce((s, r) => s + r.bytes, 0);
  $('nBorrable').textContent = (bytes / MB).toFixed(0) + ' MB';
}

$('panel').onclick = () => chrome.runtime.openOptionsPage();

$('escanear').onclick = async () => {
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (!tabs.length) {
    $('estado').textContent = 'Abriendo WhatsApp Web… vuelve a pulsar cuando cargue.';
    chrome.tabs.create({ url: 'https://web.whatsapp.com/' });
    return;
  }
  $('estado').textContent = 'Escaneando… (puede tardar un minuto)';
  try {
    const r = await chrome.tabs.sendMessage(tabs[0].id, { type: 'escanear' });
    $('estado').textContent = r.ok
      ? `${r.leidos} chats leídos · ${r.nuevos} nuevos · ${r.total} en total. ` +
        (r.conservados.length ? `🔒 Se conservan: ${r.conservados.slice(0, 5).join(', ')}` : '⚠ Ningún chat con 🔒: revísalo en el panel.')
      : r.error;
  } catch (e) {
    $('estado').textContent = 'Recarga la pestaña de WhatsApp Web (F5) e inténtalo de nuevo.';
  }
  cargar();
};

cargar();
