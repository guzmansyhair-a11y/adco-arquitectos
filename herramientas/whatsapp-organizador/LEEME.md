# 📒 Organizador de WhatsApp (extensión de Chrome)

Funciona sobre **WhatsApp Web** en Chrome. Hace tres cosas:

1. **Registra a quién le escribes.** Cada vez que envías un mensaje, foto o documento desde WhatsApp Web, guarda el contacto con la fecha y cuántos mensajes le has mandado.
2. **Guarda y clasifica tus contactos** en *Trabajo*, *Personal* o *Sin clasificar* (automático por palabras como "obra", "Moctezuma", "Aleva"…; lo puedes cambiar a mano). Se exportan a **Google Contactos**, a **Excel** o como respaldo.
3. **Borra la multimedia pesada que no es de trabajo** que descargaste de WhatsApp a tu computadora. Los PDF, planos (DWG/DXF/SKP), Excel, Word y todo lo que venga de chats de trabajo queda **protegido** y no se puede seleccionar.

## Instalar (2 minutos)

1. Descarga `organizador-whatsapp.zip` y descomprímelo en una carpeta que no vayas a borrar.
2. En Chrome abre `chrome://extensions`.
3. Activa **Modo de desarrollador** (arriba a la derecha).
4. Pulsa **Cargar descomprimida** y elige la carpeta `whatsapp-organizador`.
5. Fija el icono 🧩 → 📌 para tenerlo a la mano.
6. Abre (o recarga con F5) `web.whatsapp.com`.

## Uso

- **Primer arranque:** clic en el icono → *Escanear chats de WhatsApp Web*. Recorre tu lista y registra los chats donde el último mensaje es tuyo (palomitas ✓✓). Marca *Incluir chats donde no he escrito* en el panel si quieres registrar todos.
- **Día a día:** no hay que hacer nada: cada envío aparece en pantalla como "📒 Registrado: …".
- **Panel → Contactos:** ajusta la categoría, el teléfono y notas (obra, empresa, puesto). Botón *CSV para Google Contactos* → en contacts.google.com → Importar. Quedan en las etiquetas "WhatsApp Trabajo" / "WhatsApp Personal".
- **Ferreterías y números sin guardar (v1.1):** el escaneo registra siempre, aunque no les hayas escrito:
  - los chats que aparecen como **número** (no los tienes guardados en el celular), con su nombre de perfil "~ Nombre" si WhatsApp lo muestra;
  - las **ferreterías**, tlapalerías y tiendas de materiales (por palabras como "ferretería", "tlapalería", "materiales", "herrajes", "Truper"; se editan en Ajustes). Quedan con rubro *Ferretería* y como *Trabajo*.
  - En el filtro elige **📇 Por guardar**, revisa la columna *Guardar como* (ej. "Ferretería López") y pulsa **📇 Guardar ferreterías y no guardados (.vcf)**. Mándate ese archivo por WhatsApp o correo y ábrelo en tu celular, o impórtalo en contacts.google.com, y quedan guardados. Las ferreterías que ya tienes guardadas no traen número en WhatsApp Web: escríbelo en *Teléfono* para incluirlas.
- **Panel → Multimedia:**
  - *Buscar descargas anteriores de WhatsApp* trae lo que ya habías bajado antes de instalar la extensión.
  - La vista *Solo candidatos a borrar* muestra lo pesado (por defecto ≥ 5 MB) que **no** es de trabajo. Revisa, selecciona y *Borrar*. Pide confirmación y el borrado es definitivo.
  - Si algo está mal clasificado cámbialo en la columna *Clasificación*.
- **Panel → Ajustes:** palabras de trabajo, extensiones protegidas y el tamaño de "pesado".

## Límites a tomar en cuenta

- **El celular no se toca.** WhatsApp no deja que una extensión borre archivos del teléfono. El panel te da la lista de chats personales con más peso para limpiarlos en *WhatsApp → Ajustes → Almacenamiento y datos → Administrar almacenamiento*.
- Solo se borran archivos descargados con Chrome desde WhatsApp Web. Los que moviste de carpeta o descargaste con la app de escritorio no se ven.
- En contactos guardados, WhatsApp Web muestra el nombre y no el número. El teléfono se llena solo cuando el chat no está guardado. Puedes escribirlo a mano.
- La extensión **solo lee** WhatsApp Web: no envía, no borra mensajes ni automatiza nada, así que no pone en riesgo tu cuenta.
- Todo se guarda en tu Chrome (nada sale a internet). Haz *Respaldo* de vez en cuando.
- Si WhatsApp cambia su página y deja de registrar, avísame para actualizar los selectores en `content.js`.
