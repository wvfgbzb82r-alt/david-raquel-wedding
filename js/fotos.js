"use strict";

// V55.15: selección múltiple sin límite de cantidad en la interfaz.
// Los tamaños máximos efectivos dependen del proyecto y del bucket de Supabase.
const CONFIG = Object.freeze({
  url: "https://impauxkdtcwngvlknysa.supabase.co",
  key: "sb_publishable_TN0nnQZ_g6l1RNTuE4f9qg_iaI_USWV",
  bucket: "wedding-media-v24",
  resumableThreshold: 6 * 1024 * 1024,
  chunkSize: 6 * 1024 * 1024
});

const byId = id => document.getElementById(id);
const form = byId("uploadForm");
const input = byId("mediaFiles");
const dropZone = byId("dropZone");
const selection = byId("selection");
const summary = byId("selectionSummary");
const fileList = byId("fileList");
const clearButton = byId("clearButton");
const uploadButton = byId("uploadButton");
const message = byId("uploadMessage");
const progressWrap = byId("progressWrap");
const progressBar = byId("progressBar");
const progressText = byId("progressText");
const uploaderName = byId("uploaderName");

let files = [];
let busy = false;
const paths = new Map();

function pathFor(file) {
  const fingerprint = `${file.name}|${file.size}|${file.lastModified}`;
  if (paths.has(fingerprint)) return paths.get(fingerprint);
  const storageKey = `boda-fotos-v55.15:${fingerprint}`;
  let path = null;
  try { path = sessionStorage.getItem(storageKey); } catch { /* Modo privado. */ }
  if (!path) {
    const day = new Date().toISOString().slice(0, 10);
    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    path = `uploads/${day}/${Date.now()}-${id}-${safeName(file.name)}`;
    try { sessionStorage.setItem(storageKey, path); } catch { /* Modo privado. */ }
  }
  paths.set(fingerprint, path);
  return path;
}

function forgetPath(file) {
  const fingerprint = `${file.name}|${file.size}|${file.lastModified}`;
  paths.delete(fingerprint);
  try { sessionStorage.removeItem(`boda-fotos-v55.15:${fingerprint}`); } catch { /* Modo privado. */ }
}

function humanSize(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index ? 1 : 0)} ${units[index]}`;
}

function safeName(name) {
  return name.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-120) || "archivo";
}

function accepted(file) {
  const name = file.name.toLowerCase();
  return file.type.startsWith("image/") || file.type.startsWith("video/") ||
    /\.(heic|heif|jpg|jpeg|png|webp|gif|mp4|mov|m4v|webm)$/i.test(name);
}

function contentType(file) {
  if (file.type) return file.type;
  const extension = file.name.split(".").pop().toLowerCase();
  return ({heic:"image/heic",heif:"image/heif",mov:"video/quicktime",m4v:"video/x-m4v",
    mp4:"video/mp4",webm:"video/webm",jpg:"image/jpeg",jpeg:"image/jpeg",
    png:"image/png",gif:"image/gif",webp:"image/webp"})[extension] || "application/octet-stream";
}

function setMessage(text, error = false) {
  message.textContent = text;
  message.classList.toggle("is-error", error);
}

function updateSelection() {
  selection.hidden = files.length === 0;
  uploadButton.disabled = busy || files.length === 0;
  clearButton.disabled = busy;
  summary.textContent = files.length
    ? `${files.length} archivo${files.length === 1 ? "" : "s"} · ${humanSize(files.reduce((total, file) => total + file.size, 0))}`
    : "";
  fileList.replaceChildren();
  const fragment = document.createDocumentFragment();
  files.forEach(file => {
    const item = document.createElement("li");
    item.textContent = `${file.name} · ${humanSize(file.size)}`;
    fragment.appendChild(item);
  });
  fileList.appendChild(fragment);
}

function addFiles(nextFiles) {
  if (busy) return;
  let invalid = 0;
  let duplicates = 0;
  const existing = new Set(files.map(file => `${file.name}|${file.size}|${file.lastModified}`));
  for (const file of Array.from(nextFiles)) {
    if (!accepted(file)) { invalid++; continue; }
    const id = `${file.name}|${file.size}|${file.lastModified}`;
    if (existing.has(id)) { duplicates++; continue; }
    existing.add(id);
    files.push(file);
  }
  updateSelection();
  if (invalid || duplicates) {
    setMessage(`${invalid ? `${invalid} archivo(s) no son fotos ni vídeos. ` : ""}${duplicates ? `${duplicates} archivo(s) ya estaban seleccionados.` : ""}`, !!invalid);
  } else {
    setMessage("");
  }
}

input.addEventListener("change", () => {
  addFiles(input.files);
  input.value = ""; // Permite seleccionar más tandas y repetir una selección.
});
clearButton.addEventListener("click", () => {
  if (busy) return;
  files = [];
  updateSelection();
  setMessage("");
});

["dragenter", "dragover"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    if (!busy) dropZone.classList.add("is-dragging");
  });
});
["dragleave", "drop"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
  });
});
dropZone.addEventListener("drop", event => addFiles(event.dataTransfer.files));

function errorFromResponse(data, response) {
  return data?.message || data?.error || `Error ${response.status}`;
}

async function uploadSmallFile(file, path, onProgress) {
  const response = await fetch(`${CONFIG.url}/storage/v1/object/${CONFIG.bucket}/${path}`, {
    method: "POST",
    headers: {
      apikey: CONFIG.key,
      Authorization: `Bearer ${CONFIG.key}`,
      "Content-Type": contentType(file),
      "x-upsert": "false"
    },
    body: file
  });
  let data = null;
  try { data = await response.json(); } catch { /* El servidor puede devolver texto. */ }
  if (!response.ok) throw new Error(errorFromResponse(data, response));
  onProgress(file.size);
}

function uploadLargeFile(file, path, onProgress) {
  return new Promise((resolve, reject) => {
    if (!window.tus?.Upload) {
      reject(new Error("No se pudo cargar el sistema de subida de vídeos grandes. Recarga la página e inténtalo de nuevo."));
      return;
    }
    const upload = new window.tus.Upload(file, {
      endpoint: `${CONFIG.url}/storage/v1/upload/resumable`,
      retryDelays: [0, 1000, 3000, 5000, 10000, 20000],
      chunkSize: CONFIG.chunkSize,
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      headers: { authorization: `Bearer ${CONFIG.key}`, apikey: CONFIG.key, "x-upsert": "false" },
      metadata: {
        bucketName: CONFIG.bucket,
        objectName: path,
        contentType: contentType(file),
        cacheControl: "3600"
      },
      onError: error => reject(error),
      onProgress: bytesUploaded => onProgress(bytesUploaded),
      onSuccess: () => resolve()
    });
    // Si se cortó la conexión en un intento anterior, reanudar el envío.
    upload.findPreviousUploads()
      .then(previous => {
        if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
        upload.start();
      })
      .catch(() => upload.start());
  });
}

async function saveMetadata(file, path) {
  const response = await fetch(`${CONFIG.url}/rest/v1/media_uploads_v24`, {
    method: "POST",
    headers: {
      apikey: CONFIG.key,
      Authorization: `Bearer ${CONFIG.key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify({
      object_path: path,
      uploader_name: uploaderName.value.trim() || null,
      original_name: file.name,
      mime_type: contentType(file),
      size_bytes: file.size
    })
  });
  if (!response.ok) {
    console.warn("Archivo subido, pero falló su registro:", await response.text());
    throw new Error("El archivo se subió, pero no se pudo registrar en el álbum. Contacta con los novios.");
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || !files.length) return;
  busy = true;
  const selectedFiles = [...files];
  input.disabled = true;
  uploaderName.disabled = true;
  updateSelection();
  progressWrap.hidden = false;
  progressBar.style.width = "0%";
  setMessage("");

  const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
  let finishedBytes = 0;
  let succeeded = 0;
  const failures = [];
  const successfulFiles = new Set();

  for (const file of selectedFiles) {
    progressText.textContent = `Subiendo ${succeeded + failures.length + 1} de ${selectedFiles.length}: ${file.name}`;
    const path = pathFor(file);
    const onProgress = bytesUploaded => {
      const percentage = totalBytes
        ? Math.round(100 * (finishedBytes + Math.min(bytesUploaded, file.size)) / totalBytes)
        : 100;
      progressBar.style.width = `${Math.min(percentage, 100)}%`;
      progressText.textContent = `Subiendo ${succeeded + failures.length + 1} de ${selectedFiles.length}: ${file.name} (${humanSize(bytesUploaded)} de ${humanSize(file.size)})`;
    };
    try {
      if (file.size >= CONFIG.resumableThreshold) {
        await uploadLargeFile(file, path, onProgress);
      } else {
        await uploadSmallFile(file, path, onProgress);
      }
      await saveMetadata(file, path);
      succeeded++;
      successfulFiles.add(file);
      forgetPath(file);
    } catch (error) {
      console.error(`Error al subir ${file.name}:`, error);
      failures.push({ file, error: error?.message || String(error) });
    }
    finishedBytes += file.size;
    progressBar.style.width = `${totalBytes ? Math.round(100 * finishedBytes / totalBytes) : 100}%`;
  }

  files = files.filter(file => !successfulFiles.has(file));
  busy = false;
  input.disabled = false;
  uploaderName.disabled = false;
  updateSelection();

  if (failures.length) {
    const firstError = failures[0].error;
    const limitHint = /maximum|exceed|size|large|limit|413|quota|payload/i.test(firstError)
      ? " Supabase puede estar limitando el tamaño permitido por archivo o el espacio disponible."
      : "";
    setMessage(`${succeeded} archivo(s) subidos correctamente. ${failures.length} pendientes de reintentar. Primer error: ${firstError}.${limitHint}`, true);
    progressText.textContent = `Terminada esta tanda: ${succeeded} correctos, ${failures.length} pendientes.`;
    uploadButton.textContent = "Reintentar pendientes";
  } else {
    setMessage(`¡Muchas gracias! Hemos recibido ${succeeded} foto(s) y vídeo(s). ❤️`);
    progressText.textContent = `Subida completada: ${succeeded} archivo(s).`;
    uploadButton.textContent = "Subir recuerdos";
  }
});
