// Header images are converted once by scripts/import-header-image.mjs and committed; the build only reads them.
import fs from 'node:fs';

export function readHeaderImages(root=new URL('./',import.meta.url)){
  const manifest=JSON.parse(fs.readFileSync(new URL('header-images.json',root),'utf8'));
  const excluded=JSON.parse(fs.readFileSync(new URL('header-image-excludes.json',root),'utf8'));
  return new Map(Object.entries(manifest).filter(([id])=>!Object.hasOwn(excluded,id)));
}

// Drops EXIF, XMP, ICC, IPTC and comment segments; only the JFIF header and picture data remain.
export function stripJpegMetadata(bytes){
  if(bytes.readUInt16BE(0)!==0xffd8)throw new Error('Not a JPEG.');
  const parts=[bytes.subarray(0,2)];
  let offset=2;
  while(offset<bytes.length){
    if(bytes[offset]!==0xff)throw new Error('Broken JPEG marker.');
    const marker=bytes[offset+1];
    if(marker===0xda){parts.push(bytes.subarray(offset));return Buffer.concat(parts);}
    const end=offset+2+bytes.readUInt16BE(offset+2);
    if(!((marker>=0xe1&&marker<=0xef)||marker===0xfe))parts.push(bytes.subarray(offset,end));
    offset=end;
  }
  throw new Error('JPEG has no image data.');
}

export function jpegMarkers(bytes){
  const markers=[];
  for(let offset=2;offset<bytes.length&&bytes[offset]===0xff;offset+=2+bytes.readUInt16BE(offset+2)){
    markers.push(bytes[offset+1]);
    if(bytes[offset+1]===0xda)break;
  }
  return markers;
}
