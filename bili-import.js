const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

// Bilibili desktop caches often prefix fragmented MP4 streams with nine ASCII zeroes.
function importCaches(root, destination) {
  const tracks = [], errors = [];
  fs.mkdirSync(destination, { recursive: true });
  function visit(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch (error) { errors.push(`${dir}: ${error.message}`); return; }
    const audio = entries.filter(e => e.isFile() && (e.name.toLowerCase() === 'audio.m4s' || /-302\d+\.m4s$/i.test(e.name)));
    // Multiple quality variants represent the same song; prefer the largest file.
    if (audio.length) {
      try {
        audio.sort ( (a, b) => fs.statSync(path.join(dir, b.name)).size - fs.statSync(path.join(dir, a.name)).size );
        const source = path.join(dir, audio[0].name);
        const input = fs.readFileSync(source);
        const offset = input.subarray(0, 9).toString('ascii') === '000000000' ? 9 : 0;
        if (input.length < offset + 12 || input.subarray(offset + 4, offset + 8).toString('ascii') !== 'ftyp') throw new Error('不支持的缓存格式');
        let meta = {};
        try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'videoInfo.json'), 'utf8')); } catch (_) {}
        const id = crypto.createHash('sha256').update(source.toLowerCase()).digest('hex').slice(0, 24);
        const output = path.join(destination, `${id}.m4a`);
        // Write a complete temporary copy first; never change the source cache.
        const temporary = path.join(destination, `${id}-${process.pid}.tmp`);
        try { fs.writeFileSync(temporary, input.subarray(offset)); fs.renameSync(temporary, output); }
        finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
        const cover = path.join(dir, 'image.jpg');
        tracks.push({ id: output, path: output, url: pathToFileURL(output).href, title: meta.title || path.basename(dir), artist: meta.uname || '未知艺术家', album: meta.groupTitle || 'B站缓存', coverUrl: fs.existsSync(cover) ? pathToFileURL(cover).href : '' });
      } catch (error) { errors.push(`${dir}: ${error.message}`); }
    }
    for (const entry of entries) if (entry.isDirectory()) visit(path.join(dir, entry.name));
  }
  visit(root);
  return { tracks, errors };
}
module.exports = { importCaches };
