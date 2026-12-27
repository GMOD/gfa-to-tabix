import { comp, show, key } from './ce.mjs'
const N = l => Object.entries(l).map(([name,sequenceLength])=>({name,sequenceLength}))
const T = (ref, ...w) => [{name:'R#0#c',sequence:ref.split(' ')}, ...w.map((s,i)=>({name:`H${i}#1#c`,haplotype:`H${i}#1`,sequence:s.split(' ')}))]
let n
n = N({a:50000,d1:5000,m1:2,d2:900,m2:2,d3:4200,b:50000})
show('A deletion in pieces 5000/2/900/2/4200 at 10 kb', comp(n, T('a d1 m1 d2 m2 d3 b','a m1 m2 b'), 10000))
n = N({a:50000,m:2,b:50000,x:9200,y:900})
show('B insertion 9200, 2 bp ref, 900 at 10 kb', comp(n, T('a m b','a x m y b'), 10000))
n = N({a:50000,d1:6000,m1:2,d2:900,m2:2,d3:6000,b:50000})
show('C deletion 6000/2/900/2/6000 at 10 kb', comp(n, T('a d1 m1 d2 m2 d3 b','a m1 m2 b'), 10000))
n = N({a:50000,r:60000,b:50000,i:700})
show('D small inversion 700 in 9.6kb insertion', comp(N({a:50000,i:700,b:50000,x:4800,y:4600}), T('a i b','a x -i y b'), 10000))
