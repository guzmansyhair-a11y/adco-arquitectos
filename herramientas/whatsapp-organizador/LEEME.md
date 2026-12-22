# 📒 Organizador de WhatsApp (extensión de Chrome)

> ### 🔒 Regla fija: de «Prueba de vida Banorte» no se borra nada
> Se necesita su histórico completo. Vale para la extensión, para quien la use y para cualquier limpieza a mano, en la computadora y en el teléfono.
>
> - La extensión no deja seleccionar ni borrar archivos de los chats que digan **«prueba de vida»** o **«Banorte»** en el nombre, el perfil o las notas. Tampoco los archivos que lleven esas palabras en su nombre, vengan del chat que vengan.
> - **Antes de borrar cualquier cosa**, escanea y comprueba en *Contactos* que ese chat aparece con 🔒. Si se llama de otra forma, ponle el candado a mano.
> - Si lo que hay que conservar es **un WhatsApp completo** (otro número) y no un solo chat, activa *Ajustes → 🔒 No borrar ningún archivo, de ningún chat*.

Funciona sobre **WhatsApp Web** en Chrome. Hace cuatro cosas:

1. **Registra a quién le escribes.** Cada vez que envías un mensaje, foto o documento desde WhatsApp Web, guarda el contacto con la fecha y cuántos mensajes le has mandado.
2. **Guarda y clasifica tus contactos** en *Trabajo*, *Personal* o *Sin clasificar* (automático por palabras como "obra", "Moctezuma", "Aleva"…; lo puedes cambiar a mano). Se exportan a **Google Contactos**, a **Excel** o como respaldo.
3. **Conserva el histórico** de los chats con 🔒: sus archivos no se pueden borrar y sus registros no se pierden.
4. **Borra la multimedia pesada que no es de trabajo** que descargaste de WhatsApp a tu computadora. Los PDF, planos (DWG/DXF/SKP), Excel, Word y todo lo que venga de chats de trabajo queda **protegido** y no se puede seleccionar.

## Instalar (2 minutos)

1. Descarga `organizador-whatsapp.zip` y descomprímelo en una carpeta que no vayas a borrar.
2. En Chrome abre `chrome://extensions`.
3. Activa **Modo de desarrollador** (arriba a la derecha).
4. Pulsa **Cargar descomprimida** y elige la carpeta `whatsapp-organizador`.
5. Fija el icono 🧩 → 📌 para tenerlo a la mano.
6. Abre (o recarga con F5) `web.whatsapp.com`.

## Actualizar sin perder lo registrado

Hazlo **antes de borrar nada**: la versión 1.1 no conservaba el chat de Banorte y podía ofrecer sus videos para borrar.

1. En el panel, *Contactos → 💾 Respaldo*, y guarda ese archivo.
2. Copia los archivos nuevos **encima de la misma carpeta** que ya usabas y acepta reemplazar. (Si no recuerdas cuál es: `chrome://extensions` → *Detalles* de la extensión dice de qué carpeta se cargó.)
3. En `chrome://extensions` pulsa **↻** en la tarjeta de la extensión. Debe decir **1.2.0**.
4. Recarga WhatsApp Web con F5.

No la quites con *Quitar* ni la cargues desde otra carpeta: Chrome la toma como nueva y empieza con la lista vacía. Si te pasa, usa *📂 Restaurar respaldo*.

## Uso

- **Primer arranque:** clic en el icono → *Escanear chats de WhatsApp Web*. Recorre tu lista y registra los chats donde el último mensaje es tuyo (palomitas ✓✓). Al terminar te dice **qué chats se conservan 🔒**, o te avisa si no encontró ninguno. Marca *Incluir chats donde no he escrito* en el panel si quieres registrar todos.
- **Día a día:** no hay que hacer nada: cada envío aparece en pantalla como "📒 Registrado: …".
- **Panel → Contactos:** ajusta la categoría, el teléfono y notas (obra, empresa, puesto). Botón *CSV para Google Contactos* → en contacts.google.com → Importar. Quedan en las etiquetas "WhatsApp Trabajo" / "WhatsApp Personal".
  - **🔒 Conservar:** márcalo en cualquier chat del que no quieras perder nada. En los de Banorte ya viene puesto y fijo.
- **Ferreterías y números sin guardar:** el escaneo registra siempre, aunque no les hayas escrito:
  - los chats que aparecen como **número** (no los tienes guardados en el celular), con su nombre de perfil "~ Nombre" si WhatsApp lo muestra;
  - las **ferreterías**, tlapalerías y tiendas de materiales (por palabras como "ferretería", "tlapalería", "materiales", "herrajes", "Truper"; se editan en Ajustes). Quedan con rubro *Ferretería* y como *Trabajo*.
  - En el filtro elige **📇 Por guardar**, revisa la columna *Guardar como* (ej. "Ferretería López") y pulsa **📇 Guardar ferreterías y no guardados (.vcf)**. Mándate ese archivo por WhatsApp o correo y ábrelo en tu celular, o impórtalo en contacts.google.com, y quedan guardados. Las ferreterías que ya tienes guardadas no traen número en WhatsApp Web: escríbelo en *Teléfono* para incluirlas.
- **Panel → Multimedia:**
  - La vista *Solo candidatos a borrar* muestra lo pesado (por defecto ≥ 5 MB) que **no** es de trabajo ni se conserva. Revisa, selecciona y *Borrar*. Pide confirmación y el borrado es definitivo.
  - *🔒 Se conservan (histórico)* muestra lo que nunca se va a borrar.
  - *Por revisar* junta los archivos de los que no se sabe con seguridad de qué chat vinieron. No se pueden borrar hasta que tú marques cada uno como *No trabajo*. Ábrelos antes: pueden ser de Banorte.
  - *Buscar descargas anteriores de WhatsApp* trae lo que ya habías bajado antes de instalar la extensión. Las fotos, videos y audios llegan a *Por revisar*.
  - Si algo está mal clasificado cámbialo en la columna *Clasificación*.
- **Panel → Ajustes:** palabras de los chats que se conservan, *No borrar ningún archivo*, palabras de trabajo, extensiones protegidas y el tamaño de "pesado".

## Límites a tomar en cuenta

- **La extensión no guarda los mensajes.** Registra contactos, fechas y archivos descargados; la conversación vive en WhatsApp. Para tener copia del chat de Banorte: ábrelo en el teléfono → *Exportar chat* (con archivos), y repítelo cada cierto tiempo. Revisa también que ese chat tenga **desactivados los mensajes temporales**, porque WhatsApp los borra solo.
- **No puede impedir un borrado a mano** desde WhatsApp o desde el explorador de archivos.
- **De qué chat vino un archivo se deduce** por la conversación que tenías abierta al descargarlo. Si lo bajas desde otro lado (por ejemplo, la galería general de WhatsApp Web), puede quedar anotado en el chat equivocado. Por eso revisa la lista antes de confirmar.
- Si a un chat que se conserva le cambian el nombre y el nuevo ya no dice «prueba de vida» ni «Banorte», la extensión lo ve como un chat nuevo: vuelve a ponerle el 🔒. Lo que ya estaba registrado sigue protegido.
- **El celular no se toca.** WhatsApp no deja que una extensión borre archivos del teléfono. El panel te da la lista de chats personales con más peso para limpiarlos en *WhatsApp → Ajustes → Almacenamiento y datos → Administrar almacenamiento*, y te recuerda cuáles no tocar.
- Solo se borran archivos descargados con Chrome desde WhatsApp Web. Los que moviste de carpeta o descargaste con la app de escritorio no se ven.
- En contactos guardados, WhatsApp Web muestra el nombre y no el número. El teléfono se llena solo cuando el chat no está guardado. Puedes escribirlo a mano.
- La extensión **solo lee** WhatsApp Web: no envía, no borra mensajes ni automatiza nada, así que no pone en riesgo tu cuenta.
- Todo se guarda en tu Chrome (nada sale a internet). Haz *Respaldo* de vez en cuando. *Restaurar respaldo* suma a lo que ya tienes, no lo reemplaza.
- Se probó con una página que imita a WhatsApp Web, no con una cuenta real. Si WhatsApp cambia su página y deja de registrar, hay que actualizar los selectores en `content.js`.
