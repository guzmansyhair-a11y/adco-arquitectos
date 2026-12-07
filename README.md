# ADCO Arquitectos

Sitio web de ADCO Arquitectos: diseño, construcción y remodelación en la Ciudad de México y Morelos.

La página es `index.html` con sus imágenes en `img/`.

`escaner.html` es un escáner de documentos para el celular: toma o sube fotos, recorta y endereza el documento, aplica filtros (mejorado, color, grises, blanco y negro) y genera un PDF. Todo se procesa en el navegador; las imágenes no se suben a ningún servidor.

Se puede instalar en el teléfono como app (botón «Instalar» en Android; en iPhone, Safari → Compartir → Agregar a inicio) y funciona sin conexión. Código QR para abrirla: `img/escaner-qr.png`.

`visor3d.html` es un visor y editor de modelos 3D en el navegador. Abre GLB/glTF, DAE (COLLADA), KMZ, OBJ (+MTL y texturas), STL, FBX, PLY, 3MF o un ZIP con el modelo y sus texturas. Permite recorrer el modelo, ver su árbol de grupos, medir, hacer cortes, mover/rotar/escalar, duplicar, borrar, ocultar, cambiar colores y opacidad, agregar cajas, losas, muros, columnas y personas de escala, deshacer/rehacer y exportar a GLB, OBJ, STL o PNG. Los archivos .skp de SketchUp se exportan primero desde SketchUp (Archivo › Exportar › Modelo 3D, en glTF o COLLADA). Todo se procesa en el navegador. La librería three.js (r160, licencia MIT) está en `lib/three/`.
