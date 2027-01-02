"""What each design loads before the first region: the .csi of a whole genome's tiles, against the walk file's .idx, header and table.

tabix makes the .csi, from a file that has each tile of the hosted walk file at its 64 kb square and at its compressed size, as
one row of filler. The index holds positions and offsets, not rows, so the filler doesn't change it: 'check' compares it
with tile.bed.gz.csi, made from the real rows by by-tile.py."""
import concurrent.futures, gzip, os, re, struct, subprocess, sys, urllib.request, zlib

WALKS = 'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz'
EOF = bytes.fromhex('1f8b08040000000000ff0600424302001b0003000000000000000000')

def get(url, at=None, n=None):
    headers = {} if at is None else {'Range': f'bytes={at}-{at + n - 1}'}
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=40) as answer: return answer.read()

def stored(data):  # a BGZF block that is not compressed, 31 bytes longer than its data
    body = struct.pack('<BHH', 1, len(data), len(data) ^ 0xffff) + data
    return struct.pack('<4BI2BH2BHH', 31, 139, 8, 4, 0, 0, 255, 6, 66, 67, 2, len(body) + 25) + body + struct.pack('<II', zlib.crc32(data), len(data))

def index(name, tiles):
    with open(name, 'wb') as out:
        for seq, start, size in tiles:
            at = round(start / 65536) * 65536
            head = f'{seq}\t{at}\t{at + 65536}\t'.encode()
            blocks = -(-size // 65311)
            row = head + b'A' * max(0, size - 31 * blocks - len(head) - 1) + b'\n'
            for i in range(0, len(row), 65280): out.write(stored(row[i:i + 65280]))
        out.write(EOF)
    subprocess.run(['tabix', '-f', '-C', '-m16', '-0', '-s1', '-b2', '-e3', name], check=True)
    os.remove(name)
    return os.path.getsize(f'{name}.csi')

idx = get(f'{WALKS}.idx')
lines = [l.split('\t') for l in idx.decode().splitlines()]
header = next(int(l[2]) for l in lines if l[0] == '#header')
seqs = [(l[0], int(l[1]), int(l[2])) for l in lines if not l[0].startswith('#')]
with concurrent.futures.ThreadPoolExecutor(8) as pool: tables = list(pool.map(lambda s: gzip.decompress(get(WALKS, *s[1:])).decode(), seqs))
tiles = [(c[1], int(c[2]), int(c[7])) for t in tables for c in (l.split('\t') for l in t.splitlines()) if c[0] == '#entry' and c[4] == 'tile']

if sys.argv[1:] == ['check']:
    near = [t for t in tiles if t[0] == 'GRCh38#0#chr1' and 16e6 < t[1] + 65536 and t[1] < 34e6]
    print('filler', index('check.bed.gz', near), 'real rows', os.path.getsize('tile.bed.gz.csi'), 'tiles', len(near))
else:
    csi = index('genome.bed.gz', tiles)
    print('loaded before the first region\tbytes')
    print(f'tabix .csi, any chromosome, {len(tiles)} tiles\t{csi}')
    for name in ('chr1', 'chr22'):
        table = next(n for s, _, n in seqs if s == f'GRCh38#0#{name}')
        print(f'walk file, {name}: .idx {len(idx)} + header {header} + table {table}\t{len(idx) + header + table}')
    print(f'walk file, all {len(seqs)} sequences\t{len(idx) + header + sum(n for *_, n in seqs)}')
