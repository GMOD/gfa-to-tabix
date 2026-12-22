#!/usr/bin/env python3
"""hero.py docs/hero.svg: draws the README's opening picture, a schematic in the
style and colours of @gmod/gfa-tabix's docs/hero.svg."""
import sys
X0,W,N=110,170,4
o=[]
a=o.append
a('''<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
<title>gfa-to-tabix stores a pangenome graph in order along the genome</title>
<rect width="900" height="420" rx="12" fill="#ffffff"/>
<text x="450" y="52" font-size="21" fill="#1f2328" font-weight="600" text-anchor="middle">gfa-to-tabix stores a pangenome graph in order along the genome</text>''')
hit=2; FX,FW=230,110
top,bot,fy,fh=90,250,322,44
# funnels
for i in range(N):
    x=X0+i*W; f=FX+i*FW
    if i!=hit: a(f'<path d="M{x},{bot} L{f},{fy} L{f+FW},{fy} L{x+W},{bot} Z" fill="#f6f8fa"/>')
x=X0+hit*W; f=FX+hit*FW
a(f'<rect x="{X0}" y="{top}" width="{N*W}" height="{bot-top}" rx="12" fill="#f6f8fa"/>')
a(f'<path d="M{x},{bot} L{f},{fy} L{f+FW},{fy} L{x+W},{bot} Z" fill="#fff1d6"/>')
a(f'<rect x="{x}" y="{top}" width="{W}" height="{bot-top}" fill="#fff1d6" stroke="#9a6700" stroke-width="2"/>')
cy=180
for i in range(N):
    a(f'<rect x="{X0+i*W+20}" y="{cy-30}" width="{W-40}" height="60" rx="4" fill="#e6eaef" stroke="#c3cad3"/>')
E=X0+N*W
# detour inside the lit stretch, between the halves of its node
o.pop(); o.pop()
for (l,w) in ((X0+hit*W+12,46),(X0+hit*W+W-58,46)):
    a(f'<rect x="{l}" y="{cy-30}" width="{w}" height="60" rx="4" fill="#e6eaef" stroke="#c3cad3"/>')
a(f'<rect x="{X0+3*W+20}" y="{cy-30}" width="{W-40}" height="60" rx="4" fill="#e6eaef" stroke="#c3cad3"/>')
m=X0+hit*W+W/2
a(f'<rect x="{m-26}" y="105" width="52" height="28" rx="4" fill="#ddeaff" stroke="#0969da" stroke-width="1.5"/>')
s,e=X0+8,E-8
a(f'<path d="M{s},{cy-14} L{m-34},{cy-14} C{m-22},{cy-14} {m-32},119 {m-20},119 L{m+20},119 C{m+32},119 {m+22},{cy-14} {m+34},{cy-14} L{e},{cy-14}" fill="none" stroke="#0969da" stroke-width="4" stroke-linecap="round"/>')
a(f'<path d="M{s},{cy} L{e},{cy}" fill="none" stroke="#8c959f" stroke-width="4" stroke-linecap="round"/>')
r1,r2=X0+W-20,X0+2*W+12
r1,r2=X0+W-24,X0+2*W+16
a(f'<path d="M{s},{cy+14} L{r1},{cy+14} C{r1+35},{cy+66} {r2-35},{cy+66} {r2},{cy+14} L{e},{cy+14}" fill="none" stroke="#cf222e" stroke-width="4" stroke-linecap="round"/>')
for i in range(N):
    f=FX+i*FW; h=i==hit
    a(f'<rect x="{f+2}" y="{fy}" width="{FW-4}" height="{fh}" rx="4" fill="{"#9a6700" if h else "#e6eaef"}" stroke="{"#9a6700" if h else "#c3cad3"}"/>')
a(f'<text x="{X0-14}" y="{cy+5}" font-size="15" fill="#59636e" text-anchor="end">graph</text>')
a(f'<text x="{FX-14}" y="{fy+fh/2+5}" font-size="15" fill="#59636e" text-anchor="end">file</text>')
a(f'<text x="{FX+hit*FW+FW/2}" y="{fy+fh+24}" font-size="15" fill="#9a6700" font-weight="600" text-anchor="middle">fetch only this part</text>')
a('</svg>')
open(sys.argv[1],'w').write('\n'.join(o)+'\n')
