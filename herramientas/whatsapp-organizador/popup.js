const $ = id => document.getElementById(id);

async function cargar() {
  const { contactos = {}, descargas = {}, ajustes = { umbralMB: 5 } } =
    await chrome.storage.local.get(['contactos', 'descargas', 'ajustes']);
  $('nContactos').textContent = Object.keys(contactos).length;
  const umbral = (ajustes.umbralMB || 5) * 1024 * 1024;
  const bytes = Object.values(descargas)
    .filter(d => d.existe && d.categoria !== 'trabajo' && d.bytes >= umbral)
    .reduce((s, d) => s + d.bytes, 0);
  $('nBorrable').textContent = (bytes / 1048576).toFixed(0) + ' MB';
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
      ? `${r.leidos} chats leídos · ${r.nuevos} nuevos · ${r.total} en total`
      : r.error;
  } catch (e) {
    $('estado').textContent = 'Recarga la pestaña de WhatsApp Web (F5) e inténtalo de nuevo.';
  }
  cargar();
};

cargar();
