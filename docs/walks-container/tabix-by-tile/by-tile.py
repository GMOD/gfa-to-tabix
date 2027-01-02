"""Writes rows.bed as own.bed.gz, each row at the stretch it covers, and as tile.bed.gz, arranged by tile."""
import bisect, shutil, struct, subprocess, zlib

lines = [l for l in open('rows.bed', 'rb').read().split(b'\n') if l]
cells = [l.split(b'\t', 3) for l in lines]
starts = sorted({int(c[1]) for c in cells if c[3].startswith(b'ref\t')})
tiles = [max(0, bisect.bisect_right(starts, int(c[1])) - 1) for c in cells]

def block(data):
    squeeze = zlib.compressobj(6, zlib.DEFLATED, -15)
    body = squeeze.compress(data) + squeeze.flush()
    return struct.pack('<4BI2BH2BHH', 31, 139, 8, 4, 0, 0, 255, 6, 66, 67, 2, len(body) + 25) + body + struct.pack('<II', zlib.crc32(data), len(data))

# the row's tile as its stretch, and its own start and end as the last two columns. A tile starts at a node, so a few hundred
# bases off the 64 kb grid that the index's leaf bins are on
with open('tile.bed.gz', 'wb') as out:
    for tile in range(len(starts)):
        at = round(starts[tile] / 65536) * 65536
        first, last = bisect.bisect_left(tiles, tile), bisect.bisect_right(tiles, tile)
        text = b''.join(b'\t'.join([c[0], b'%d' % at, b'%d' % (at + 65536), c[3], c[1], c[2]]) + b'\n' for c in cells[first:last])
        for i in range(0, len(text), 65280): out.write(block(text[i:i + 65280]))
    out.write(bytes.fromhex('1f8b08040000000000ff0600424302001b0003000000000000000000'))
with open('own.bed.gz', 'wb') as out: subprocess.run(['bgzip', '-c', 'rows.bed'], stdout=out, check=True)
subprocess.run('tabix -f -0 -s1 -b2 -e3 own.bed.gz && tabix -f -C -m16 -0 -s1 -b2 -e3 tile.bed.gz', shell=True, check=True)

# the reader with the changed clampChunkEnds
shutil.rmtree('changed', ignore_errors=True)
shutil.copytree('node_modules/@gmod/tabix/esm', 'changed/esm')
open('changed/package.json', 'w').write('{"type": "module"}')
util = open('changed/esm/util.js').read()
head = '    for (const c of chunks) {\n        const max = c.maxv.blockPosition;\n'
assert util.count(head) == 1
open('changed/esm/util.js', 'w').write(util.replace(head, head + '        if (c.maxv.dataPosition === 0) { c.endPosition = max; continue; }\n'))
