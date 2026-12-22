export interface ExtractedCover {
  data: Buffer;
  mime: string;
  ext: string;
}

export interface ExtractedAudioMeta {
  title?: string;
  artist?: string;
  cover?: ExtractedCover;
}

function readSynchsafe(buf: Buffer, offset: number): number {
  return (
    ((buf[offset] & 0x7f) << 21) |
    ((buf[offset + 1] & 0x7f) << 14) |
    ((buf[offset + 2] & 0x7f) << 7) |
    (buf[offset + 3] & 0x7f)
  );
}

function mimeToExt(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  return 'jpg';
}

function detectImageByMagic(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  if (buf.length >= 6 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { mime: 'image/gif', ext: 'gif' };
  }
  return null;
}

function decodeId3Text(encoding: number, payload: Buffer): string {
  if (payload.length === 0) return '';
  let text = '';
  if (encoding === 0) {
    text = payload.toString('latin1');
  } else if (encoding === 3) {
    text = payload.toString('utf8');
  } else if (encoding === 1) {
    if (payload.length >= 2 && payload[0] === 0xff && payload[1] === 0xfe) {
      text = payload.subarray(2).toString('utf16le');
    } else if (payload.length >= 2 && payload[0] === 0xfe && payload[1] === 0xff) {
      const body = payload.subarray(2);
      const swapped = Buffer.allocUnsafe(body.length - (body.length % 2));
      for (let i = 0; i + 1 < body.length; i += 2) {
        swapped[i] = body[i + 1];
        swapped[i + 1] = body[i];
      }
      text = swapped.toString('utf16le');
    } else {
      text = payload.toString('utf16le');
    }
  } else if (encoding === 2) {
    const swapped = Buffer.allocUnsafe(payload.length - (payload.length % 2));
    for (let i = 0; i + 1 < payload.length; i += 2) {
      swapped[i] = payload[i + 1];
      swapped[i + 1] = payload[i];
    }
    text = swapped.toString('utf16le');
  } else {
    text = payload.toString('utf8');
  }
  return text.replace(/\0+$/g, '').trim();
}

function findImageStartByMagic(buf: Buffer, from = 0): { offset: number; mime: string; ext: string } | null {
  for (let i = from; i < Math.min(buf.length - 4, from + 256); i++) {
    if (buf[i] === 0xff && buf[i + 1] === 0xd8 && buf[i + 2] === 0xff) {
      return { offset: i, mime: 'image/jpeg', ext: 'jpg' };
    }
    if (
      buf[i] === 0x89 &&
      buf[i + 1] === 0x50 &&
      buf[i + 2] === 0x4e &&
      buf[i + 3] === 0x47
    ) {
      return { offset: i, mime: 'image/png', ext: 'png' };
    }
  }
  return null;
}

function parseId3v2(buf: Buffer): ExtractedAudioMeta {
  const result: ExtractedAudioMeta = {};
  if (buf.length < 10 || buf.toString('ascii', 0, 3) !== 'ID3') return result;

  const version = buf[3];
  const flags = buf[5];
  const tagSize = readSynchsafe(buf, 6);
  const tagEnd = Math.min(buf.length, 10 + tagSize);

  let pos = 10;
  // Skip extended header if present (v2.3 / v2.4)
  if ((flags & 0x40) !== 0 && version >= 3 && pos + 4 <= tagEnd) {
    const extSize =
      version === 4 ? readSynchsafe(buf, pos) : buf.readUInt32BE(pos);
    pos += version === 4 ? extSize : 4 + extSize;
  }

  while (pos < tagEnd) {
    if (version === 2) {
      if (pos + 6 > tagEnd) break;
      const frameId = buf.toString('ascii', pos, pos + 3);
      if (frameId === '\0\0\0') break;
      const frameSize = (buf[pos + 3] << 16) | (buf[pos + 4] << 8) | buf[pos + 5];
      pos += 6;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const frameData = buf.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'TT2' && !result.title) {
        result.title = decodeId3Text(frameData[0], frameData.subarray(1)) || undefined;
      } else if (frameId === 'TP1' && !result.artist) {
        result.artist = decodeId3Text(frameData[0], frameData.subarray(1)) || undefined;
      } else if (frameId === 'PIC' && !result.cover && frameData.length > 6) {
        const encoding = frameData[0];
        const fmt = frameData.toString('ascii', 1, 4).toLowerCase();
        // Skip pic type byte at index 4 and null-terminated description
        let idx = 5;
        if (encoding === 1 || encoding === 2) {
          while (idx + 1 < frameData.length && !(frameData[idx] === 0 && frameData[idx + 1] === 0)) {
            idx += 2;
          }
          idx += 2;
        } else {
          const nul = frameData.indexOf(0, idx);
          idx = nul >= 0 ? nul + 1 : frameData.length;
        }
        let imgData = frameData.subarray(idx);
        let info = detectImageByMagic(imgData);
        if (!info) {
          const found = findImageStartByMagic(frameData, 5);
          if (found) {
            imgData = frameData.subarray(found.offset);
            info = { mime: found.mime, ext: found.ext };
          }
        }
        if (imgData.length > 64) {
          const mime = info?.mime ?? (fmt === 'png' ? 'image/png' : 'image/jpeg');
          result.cover = { data: imgData, mime, ext: info?.ext ?? mimeToExt(mime) };
        }
      }
    } else {
      if (pos + 10 > tagEnd) break;
      const frameId = buf.toString('ascii', pos, pos + 4);
      if (frameId === '\0\0\0\0') break;
      const frameSize =
        version === 4 ? readSynchsafe(buf, pos + 4) : buf.readUInt32BE(pos + 4);
      pos += 10;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const frameData = buf.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'TIT2' && !result.title) {
        result.title = decodeId3Text(frameData[0], frameData.subarray(1)) || undefined;
      } else if (frameId === 'TPE1' && !result.artist) {
        result.artist = decodeId3Text(frameData[0], frameData.subarray(1)) || undefined;
      } else if (frameId === 'APIC' && !result.cover && frameData.length > 4) {
        const encoding = frameData[0];
        const mimeEnd = frameData.indexOf(0, 1);
        if (mimeEnd > 0 && mimeEnd + 2 < frameData.length) {
          const rawMime = frameData.toString('ascii', 1, mimeEnd).trim();
          // Skip picture type byte at mimeEnd + 1
          let descPos = mimeEnd + 2;
          if (encoding === 1 || encoding === 2) {
            while (
              descPos + 1 < frameData.length &&
              !(frameData[descPos] === 0 && frameData[descPos + 1] === 0)
            ) {
              descPos += 2;
            }
            descPos += 2;
          } else {
            const nul = frameData.indexOf(0, descPos);
            descPos = nul >= 0 ? nul + 1 : frameData.length;
          }
          let imgData = frameData.subarray(descPos);
          let info = detectImageByMagic(imgData);
          if (!info) {
            const found = findImageStartByMagic(frameData, mimeEnd + 2);
            if (found) {
              imgData = frameData.subarray(found.offset);
              info = { mime: found.mime, ext: found.ext };
            }
          }
          if (imgData.length > 64) {
            const mime = info?.mime ?? (rawMime.includes('/') ? rawMime : 'image/jpeg');
            result.cover = { data: imgData, mime, ext: info?.ext ?? mimeToExt(mime) };
          }
        }
      }
    }
  }

  return result;
}

function parseMp4Boxes(
  buf: Buffer,
  start: number,
  end: number,
  result: ExtractedAudioMeta,
) {
  let pos = start;
  while (pos + 8 <= end) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    let headerLen = 8;
    if (size === 1) {
      if (pos + 16 > end) break;
      const hi = buf.readUInt32BE(pos + 8);
      const lo = buf.readUInt32BE(pos + 12);
      size = hi * 0x100000000 + lo;
      headerLen = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < headerLen || pos + size > end) break;

    const bodyStart = pos + headerLen;
    const bodyEnd = pos + size;

    if (type === 'moov' || type === 'udta' || type === 'ilst') {
      parseMp4Boxes(buf, bodyStart, bodyEnd, result);
    } else if (type === 'meta') {
      // meta box has 4-byte version + flags prefix
      parseMp4Boxes(buf, bodyStart + 4, bodyEnd, result);
    } else if (type === 'covr' || type === '\xa9nam' || type === '\xa9ART') {
      let cPos = bodyStart;
      while (cPos + 8 <= bodyEnd) {
        const cSize = buf.readUInt32BE(cPos);
        const cType = buf.toString('latin1', cPos + 4, cPos + 8);
        if (cSize < 16 || cPos + cSize > bodyEnd) break;
        if (cType === 'data') {
          const dataType = buf.readUInt32BE(cPos + 8);
          // 4-byte type + 4-byte locale after 'data' header
          const payload = buf.subarray(cPos + 16, cPos + cSize);
          if (type === 'covr' && !result.cover && payload.length > 64) {
            const magic = detectImageByMagic(payload);
            const mime =
              magic?.mime ?? (dataType === 14 ? 'image/png' : 'image/jpeg');
            result.cover = {
              data: payload,
              mime,
              ext: magic?.ext ?? mimeToExt(mime),
            };
          } else if (type === '\xa9nam' && !result.title && payload.length > 0) {
            result.title = payload.toString('utf8').trim() || undefined;
          } else if (type === '\xa9ART' && !result.artist && payload.length > 0) {
            result.artist = payload.toString('utf8').trim() || undefined;
          }
        }
        cPos += cSize;
      }
    }

    pos += size;
  }
}

function parseFlac(buf: Buffer): ExtractedAudioMeta {
  const result: ExtractedAudioMeta = {};
  if (buf.length < 8 || buf.toString('ascii', 0, 4) !== 'fLaC') return result;

  let pos = 4;
  while (pos + 4 <= buf.length) {
    const header = buf[pos];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const blockLen = (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3];
    pos += 4;
    if (pos + blockLen > buf.length) break;
    const block = buf.subarray(pos, pos + blockLen);
    pos += blockLen;

    if (blockType === 4 && block.length >= 8) {
      // VORBIS_COMMENT
      const vendorLen = block.readUInt32LE(0);
      let cPos = 4 + vendorLen;
      if (cPos + 4 <= block.length) {
        const count = block.readUInt32LE(cPos);
        cPos += 4;
        for (let i = 0; i < count && cPos + 4 <= block.length; i++) {
          const len = block.readUInt32LE(cPos);
          cPos += 4;
          if (cPos + len > block.length) break;
          const entry = block.toString('utf8', cPos, cPos + len);
          cPos += len;
          const eq = entry.indexOf('=');
          if (eq <= 0) continue;
          const key = entry.slice(0, eq).toUpperCase();
          const val = entry.slice(eq + 1).trim();
          if (key === 'TITLE' && !result.title && val) result.title = val;
          if (key === 'ARTIST' && !result.artist && val) result.artist = val;
        }
      }
    } else if (blockType === 6 && !result.cover && block.length > 32) {
      // PICTURE
      let p = 4; // skip picture type
      const mimeLen = block.readUInt32BE(p);
      p += 4;
      if (p + mimeLen + 4 > block.length) continue;
      const mime = block.toString('ascii', p, p + mimeLen) || 'image/jpeg';
      p += mimeLen;
      const descLen = block.readUInt32BE(p);
      p += 4 + descLen + 16; // skip description + width/height/depth/colors
      if (p + 4 > block.length) continue;
      const imgLen = block.readUInt32BE(p);
      p += 4;
      if (imgLen > 64 && p + imgLen <= block.length) {
        const data = block.subarray(p, p + imgLen);
        const magic = detectImageByMagic(data);
        result.cover = {
          data,
          mime: magic?.mime ?? mime,
          ext: magic?.ext ?? mimeToExt(mime),
        };
      }
    }

    if (isLast) break;
  }

  return result;
}

export function extractAudioMetadata(buf: Buffer): ExtractedAudioMeta {
  if (buf.length < 12) return {};
  if (buf.toString('ascii', 0, 3) === 'ID3') {
    return parseId3v2(buf);
  }
  if (buf.toString('ascii', 0, 4) === 'fLaC') {
    return parseFlac(buf);
  }
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const meta: ExtractedAudioMeta = {};
    parseMp4Boxes(buf, 0, buf.length, meta);
    return meta;
  }
  return {};
}
