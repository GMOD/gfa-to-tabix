// The skips a viewer draws across a break between two W lines of a contig, and how many times the
// same contig's W lines step the reference each one skips.
// usage: pigz -dc walks.gfa.gz | skips <reference sample> <runs of N.bed>
//   break  id chrom p q strand own missing path gap share times
//   main   path chrom bp      reference bp each contig steps, by reference sequence
// Listed as mouse's breaks.jsonl was: the two steps on one strand, forward, 10 kb or more of
// reference between them, under 3,600 bp of the contig between the W lines (a 400 kb view's fold).
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;
typedef long long ll;
struct Node { int len = 0, chrom = -1; ll pos = 0; };
struct Iv { int c; ll a, b; };
struct Line { ll s, e; bool ok = false; int fc, lc; bool fr, lr; Iv first, last; ll lead = 0, tail = 0; };
struct Contig { vector<Line> lines; vector<Iv> iv; };
int main(int argc, char **argv) {
  if (argc < 3) return 2;
  string ref = argv[1]; vector<string> chroms; map<string, int> chromId;
  unordered_map<string, vector<pair<ll, ll>>> gaps;
  { ifstream f(argv[2]); string l; while (getline(f, l)) { istringstream s(l); string c; ll a, b; if (s >> c >> a >> b) gaps[c].push_back({a, b}); } }
  for (auto &g : gaps) sort(g.second.begin(), g.second.end());
  vector<Node> nodes; map<string, Contig> C; char *buf = nullptr; size_t cap = 0; ssize_t k; bool others = false;
  while ((k = getline(&buf, &cap, stdin)) > 0) {
    if (buf[k - 1] == '\n') buf[--k] = 0;
    if (buf[0] == 'S') {
      char *p; size_t id = strtoull(buf + 2, &p, 10); char *seq = p + 1, *end = strchr(seq, '\t'); if (!end) end = buf + k;
      if (id >= nodes.size()) nodes.resize(max(id + 1, nodes.size() * 2));
      char *ln = strstr(end, "\tLN:i:"); nodes[id].len = ln ? atoi(ln + 6) : end - seq;
    } else if (buf[0] == 'W') {
      char *f[7], *p = buf; for (int i = 0; i < 7; i++) { f[i] = p; if (i < 6) { p = strchr(p, '\t'); *p++ = 0; } }
      if (ref == f[1]) {
        if (others) { fprintf(stderr, "a reference W line after another sample's\n"); return 1; }
        auto it = chromId.find(f[3]); if (it == chromId.end()) { it = chromId.emplace(f[3], chroms.size()).first; chroms.push_back(f[3]); }
        ll at = atoll(f[4]);
        for (char *q = f[6]; *q == '>' || *q == '<';) { size_t id = strtoull(q + 1, &q, 10); Node &n = nodes[id]; if (n.chrom < 0) { n.chrom = it->second; n.pos = at; } at += n.len; }
        continue;
      }
      others = true; Contig &c = C[string(f[1]) + "#" + f[2] + "#" + f[3]]; Line L; L.s = atoll(f[4]); L.e = atoll(f[5]); ll off = 0;
      for (char *q = f[6]; *q == '>' || *q == '<';) {
        bool rev = *q == '<'; size_t id = strtoull(q + 1, &q, 10); Node &n = nodes[id];
        if (n.chrom < 0) { off += n.len; continue; }
        Iv v{n.chrom, n.pos, n.pos + n.len};
        if (!L.ok) { L.ok = true; L.first = v; L.fr = rev; L.lead = off; }
        L.last = v; L.lr = rev; off = 0;
        if (!c.iv.empty() && c.iv.back().c == v.c && c.iv.back().b == v.a) c.iv.back().b = v.b; else c.iv.push_back(v);
      }
      L.tail = off; c.lines.push_back(L);
    }
  }
  int id = 0;
  for (auto &e : C) {
    const string &name = e.first; Contig &c = e.second;
    map<int, ll> bp; for (auto &v : c.iv) bp[v.c] += v.b - v.a;
    for (auto &b : bp) printf("main\t%s\t%s\t%lld\n", name.c_str(), chroms[b.first].c_str(), b.second);
    sort(c.lines.begin(), c.lines.end(), [](const Line &a, const Line &b) { return a.s < b.s; });
    sort(c.iv.begin(), c.iv.end(), [](const Iv &a, const Iv &b) { return a.c != b.c ? a.c < b.c : a.a < b.a; });
    auto &g = gaps[name];
    // a W line with no reference step is sequence of the contig's own between the two either side
    size_t prev = c.lines.size(); ll miss = 0, reach = 0;
    for (size_t i = 0; i < c.lines.size(); i++) {
      if (i) miss += c.lines[i].s - reach;
      reach = c.lines[i].e; if (!c.lines[i].ok) continue;
      size_t from = prev; ll gone = miss; prev = i; miss = 0; if (from == c.lines.size()) continue;
      Line &A = c.lines[from], &B = c.lines[i];
      if (A.last.c != B.first.c || A.lr != B.fr || gone >= 3600) continue;
      ll P = A.lr ? B.first.b : A.last.b, Q = A.lr ? A.last.a : B.first.a; if (Q - P < 10000) continue;
      bool gap = false; for (auto it = lower_bound(g.begin(), g.end(), make_pair(A.e - 1000000, 0LL)); it != g.end() && it->first < B.s; ++it) if (it->second > A.e) gap = true;
      // times walked over the part of the skip a window of w holds: at its left end, its right end, its middle
      auto part = [&](ll x0, ll x1) { x0 = max(x0, P); x1 = min(x1, Q); ll d = 0; for (auto &v : c.iv) if (v.c == A.last.c && v.a < x1 && v.b > x0) d += min(v.b, x1) - max(v.a, x0); return (double)d / (x1 - x0); };
      ll cov = 0, dep = 0, end = P;
      for (auto &v : c.iv) if (v.c == A.last.c && v.a < Q && v.b > P) { ll x = max(v.a, P), y = min(v.b, Q); dep += y - x; cov += max(0LL, y - max(x, end)); end = max(end, y); }
      printf("break\t%d\t%s\t%lld\t%lld\t%c\t%lld\t%lld\t%s\t%d\t%.3f\t%.3f\t%.3f\t%.3f\t%.3f\t%.3f\t%.3f\t%.3f\n", ++id, chroms[A.last.c].c_str(), P, Q, A.lr ? '-' : '+', B.s - A.e + A.tail + B.lead, gone, name.c_str(), gap, (double)cov / (Q - P), (double)dep / (Q - P), part(P, P + 50000), part(Q - 50000, Q), part(P, P + 200000), part(Q - 200000, Q), part((P + Q) / 2 - 200000, (P + Q) / 2 + 200000), part(P, P + 400000));
    }
  }
}
