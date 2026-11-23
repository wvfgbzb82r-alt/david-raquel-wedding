DAVID & RAQUEL · V55.15 · FOTOS Y VÍDEOS EN BLOQUE

Novedades:
- Selección múltiple de fotos y vídeos, sin límite de cantidad impuesto por la web.
- Se pueden añadir más tandas antes de subir.
- Subida secuencial, progreso por archivo y progreso total.
- Vídeos y archivos de 6 MB o más mediante subida reanudable por fragmentos (TUS).
- Si un archivo falla, los demás siguen subiendo y se pueden reintentar los pendientes.
- La galería sigue siendo privada y usa el bucket existente wedding-media-v24.

PUBLICACIÓN:
1. Sustituye los archivos del proyecto en GitHub Desktop y haz commit + push.
2. En Supabase > SQL Editor, ejecuta SUPABASE-V55-15-FOTOS-SIN-LIMITE-LOCAL.sql.
3. En Supabase > Storage > Settings, revisa el límite global de tamaño por archivo
   y el espacio disponible de tu plan. El código NO puede eliminar esos límites.
4. Prueba con 3 fotos y 1 vídeo. Para los vídeos grandes, mantén la página abierta.

NOTAS:
- Se carga tus-js-client desde jsDelivr; para subidas grandes necesita conexión
  a ese CDN. Si el CDN está bloqueado, la web muestra un error claro.
- Si tu plan Supabase es gratuito, un vídeo grande puede superar los límites
  del servicio incluso aunque el bucket no tenga un límite propio.
- No hay tamaño verdaderamente ilimitado en un almacenamiento en la nube.
- No se modifica el código del panel de administración ni las tablas existentes.
