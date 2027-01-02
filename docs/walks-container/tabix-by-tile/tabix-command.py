"""The bytes that the tabix command reads from each file, by strace, for the windows of measure.mjs."""
import re, subprocess

seed, windows = 7, []
for _ in range(100):
    seed = seed * 48271 % 2147483647
    start = int(18e6 + seed / 2147483647 * 13e6)
    windows.append((start, start + 1000))

def read(name, window):
    subprocess.run(['strace', '-f', '-e', 'trace=openat,read,pread64', '-o', 'strace.out', 'tabix', name,
                    f'GRCh38#0#chr1:{window[0] + 1}-{window[1]}'], stdout=subprocess.DEVNULL, check=True)
    files, total = set(), 0
    for line in open('strace.out'):
        if opened := re.search(r'openat\(.*"(.*?)".*= (\d+)$', line):
            (files.add if opened[1].endswith(name) else files.discard)(opened[2])
        elif (got := re.search(r'(?:read|pread64)\((\d+),.*= (\d+)$', line)) and got[1] in files:
            total += int(got[2])
    return total

print('file\tRHD bytes\t1 kb median bytes')
for name in ('own.bed.gz', 'tile.bed.gz'):
    print(name, read(name, (25_265_418, 25_335_744)), sorted(read(name, w) for w in windows)[50], sep='\t')
