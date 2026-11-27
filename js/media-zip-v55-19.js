/* ZIP64 sin compresión: conserva los bytes originales, sin dependencias externas. */
(function(root){
'use strict';
const enc=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?(0xedb88320^(n>>>1)):(n>>>1);return n>>>0;});
function record(size,fill){const b=new Uint8Array(size),v=new DataView(b.buffer);fill({u16:(o,x)=>v.setUint16(o,x,true),u32:(o,x)=>v.setUint32(o,x,true),u64:(o,x)=>v.setBigUint64(o,BigInt(x),true),put:(o,x)=>b.set(x,o)});return b;}
async function writeWeddingZip(items, getResponse, write, progress=()=>{}){
 let offset=0n;const central=[];
 async function out(b){await write(b);offset+=BigInt(b.byteLength);}
 for(let i=0;i<items.length;i++){
  const item=items[i];progress(i,items.length,item);
  const response=await getResponse(item);if(!response.ok||!response.body)throw new Error(`No se pudo descargar ${item.original_name} (${response.status})`);
  const name=enc.encode(`${String(i+1).padStart(5,'0')}-${String(item.original_name||'archivo').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,220)}`);
  const start=offset;let size=0n,crc=0xffffffff;
  await out(record(30+name.length+20,r=>{r.u32(0,0x04034b50);r.u16(4,45);r.u16(6,0x808);r.u16(12,0x21);r.u32(18,0xffffffff);r.u32(22,0xffffffff);r.u16(26,name.length);r.u16(28,20);r.put(30,name);r.u16(30+name.length,1);r.u16(32+name.length,16);}));
  const reader=response.body.getReader();
  try{while(true){const {done,value}=await reader.read();if(done)break;for(const b of value)crc=crcTable[(crc^b)&255]^(crc>>>8);size+=BigInt(value.byteLength);await out(value);}}catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  crc=(crc^0xffffffff)>>>0;
  await out(record(24,r=>{r.u32(0,0x08074b50);r.u32(4,crc);r.u64(8,size);r.u64(16,size);}));
  central.push(record(46+name.length+28,r=>{r.u32(0,0x02014b50);r.u16(4,45);r.u16(6,45);r.u16(8,0x808);r.u16(14,0x21);r.u32(16,crc);r.u32(20,0xffffffff);r.u32(24,0xffffffff);r.u16(28,name.length);r.u16(30,28);r.u32(42,0xffffffff);r.put(46,name);const x=46+name.length;r.u16(x,1);r.u16(x+2,24);r.u64(x+4,size);r.u64(x+12,size);r.u64(x+20,start);}));
 }
 const start=offset;for(const c of central)await out(c);const size=offset-start, end=offset;
 await out(record(56,r=>{r.u32(0,0x06064b50);r.u64(4,44);r.u16(12,45);r.u16(14,45);r.u64(24,items.length);r.u64(32,items.length);r.u64(40,size);r.u64(48,start);}));
 await out(record(20,r=>{r.u32(0,0x07064b50);r.u64(8,end);r.u32(16,1);}));
 await out(record(22,r=>{r.u32(0,0x06054b50);r.u16(8,0xffff);r.u16(10,0xffff);r.u32(12,0xffffffff);r.u32(16,0xffffffff);}));
}
async function exportWeddingZip({list,url,status}){
 const filename='David-Raquel-fotos-videos.zip';let writable=null,parts=[],buffered=0;const maxMemory=512*1024*1024;
 try{
  if(typeof root.showSaveFilePicker==='function'){
   const handle=await root.showSaveFilePicker({suggestedName:filename,types:[{description:'Archivo ZIP',accept:{'application/zip':['.zip']}}]});writable=await handle.createWritable();
  }
  status('Consultando todos los archivos…');const items=await list();if(!items.length)throw new Error('No hay archivos para descargar.');
  if(!writable&&items.reduce((n,x)=>n+Number(x.size_bytes||0),0)>maxMemory)throw new Error('El álbum supera 512 MB. Usa Chrome o Edge en un ordenador para guardar el ZIP directamente en disco.');
  await writeWeddingZip(items,async item=>fetch(await url(item),{cache:'no-store'}),async bytes=>{if(writable)await writable.write(bytes);else{buffered+=bytes.byteLength;if(buffered>maxMemory)throw new Error('El ZIP supera la memoria permitida. Usa Chrome o Edge en un ordenador.');parts.push(bytes);}},(i,n,item)=>status(`Descargando ${i+1} de ${n}: ${item.original_name}. Mantén abierta esta página.`));
  if(writable){await writable.close();writable=null;status(`ZIP guardado con ${items.length} archivos.`);}else{const blob=new Blob(parts,{type:'application/zip'});const objectUrl=URL.createObjectURL(blob);const a=document.createElement('a');a.href=objectUrl;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);status(`ZIP preparado con ${items.length} archivos. Comprueba las descargas del navegador.`);}
 }catch(e){if(writable)await writable.abort().catch(()=>{});throw e;}
}
root.exportWeddingZip=exportWeddingZip;root.writeWeddingZip=writeWeddingZip;
})(globalThis);
