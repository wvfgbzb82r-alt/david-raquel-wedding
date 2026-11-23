-- V55.15 · Fotos y vídeos: retirar el límite propio del bucket.
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- IMPORTANTE: no elimina el límite global de tamaño por archivo, el espacio
-- disponible ni las cuotas del plan de Supabase. El límite real seguirá siendo
-- el establecido en Storage > Settings > File size limit / plan contratado.
-- Conserva el bucket privado y las políticas existentes.

update storage.buckets
set file_size_limit = null,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif',
      'video/mp4','video/quicktime','video/webm','video/x-m4v',
      'application/octet-stream'
    ]
where id = 'wedding-media-v24';

select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'wedding-media-v24';
