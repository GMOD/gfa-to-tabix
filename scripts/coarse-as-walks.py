#!/usr/bin/env python3
"""coarse-as-walks.py <in.coarse.gz> <out.walks.gz>: a coarse file under a walk file's first line, for the
checks that read a walk file. For tests alone: a reader of the copy can fold it under its floor. The header
unit is padded to the bytes it had, so that no offset moves."""
import struct
import sys
import zlib

source, out = sys.argv[1:]
index = open(source + '.idx').read().split('\n')
_, offset, length = next(l for l in index if l.startswith('#header')).split('\t')
offset, length = int(offset), int(length)
data = bytearray(open(source, 'rb').read())
text, block = b'', bytes(data[offset:offset + length])
while block:
    d = zlib.decompressobj(31)
    text += d.decompress(block)
    block = d.unused_data
first, rest = text.split(b'\n', 1)
tags = dict(t.split(b':', 1) for t in first.split(b'\t')[1:])
assert first.startswith(b'#coarse-walks\t') and tags[b'rows'] == b'i:8', first
line = b'#walks\tformat:i:8\ttile:%s\trevisited:%s\tgraph:Z:0\tleftout:%s' % (tags[b'tile'], tags[b'revisited'], tags[b'leftout'])


def bgzf(text, size):
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    body = c.compress(text) + c.flush()
    pad = size - (18 + len(body) + 8) - 4
    assert pad >= 0, f'the header is {-pad} bytes too long'
    extra = b'BC' + struct.pack('<HH', 2, size - 1) + b'XX' + struct.pack('<H', pad) + bytes(pad)
    return b'\x1f\x8b\x08\x04\0\0\0\0\0\xff' + struct.pack('<H', len(extra)) + extra + body + struct.pack('<II', zlib.crc32(text), len(text))


data[offset:offset + length] = bgzf(line + b'\n' + rest, length)
open(out, 'wb').write(data)
index[0] = line.decode() + f'\tbytes:i:{len(data)}'
open(out + '.idx', 'w').write('\n'.join(index))
