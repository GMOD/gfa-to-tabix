#!/usr/bin/env python3
"""coarse-as-walks.py <in.coarse.gz> <out.walks.gz>: a coarse file under a walk file's first line, for the
checks that read a walk file. For tests alone: a reader of the copy can fold it under its floor. The header
unit is padded to the bytes it had with empty deflate blocks, so that no offset moves and all else is as written."""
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
stated = [b'tile', b'revisited', b'graph', b'leftout', b'nRuns']
tags[b'graph'] = b'Z:' + b'0' * 16
if tags[b'nRuns'] == b'i:0':
    del tags[b'nRuns']
line = b'\t'.join([b'#walks', b'format:i:8'] + [name + b':' + tags[name] for name in stated if name in tags])


def bgzf(text, size):
    for level in range(9, 0, -1):
        c = zlib.compressobj(level, zlib.DEFLATED, -15)
        body = c.compress(text) + c.flush()
        # an empty block is 5 or 6 bytes
        pad = size - (18 + len(body) + 8)
        for sixes in range(5):
            if pad >= 6 * sixes and (pad - 6 * sixes) % 5 == 0:
                body = b'\2\0\0\0\xff\xff' * sixes + b'\0\0\0\xff\xff' * ((pad - 6 * sixes) // 5) + body
                return (b'\x1f\x8b\x08\x04\0\0\0\0\0\xff\6\0BC\2\0' + struct.pack('<H', size - 1) + body
                        + struct.pack('<II', zlib.crc32(text), len(text)))
    raise SystemExit(f'the header does not fit the {size} bytes it had')


data[offset:offset + length] = bgzf(line + b'\n' + rest, length)
open(out, 'wb').write(data)
index[0] = line.decode() + f'\tbytes:i:{len(data)}'
open(out + '.idx', 'w').write('\n'.join(index))
