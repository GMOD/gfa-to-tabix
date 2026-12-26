"""rows.py <evidence>: puts the .checked. file's two rows in hosted-files.tsv in place of the .parted. one's, by what the hosted urls answer"""
import hashlib, re, sys, urllib.request
R = "/home/cdiesh/src/jb2hubs/.claude/worktrees/bovine-gaps/website/pangenome-config/"
U = "https://jbrowse.org/demos/bovine_pangenome/bovine-arsucd12-minigraph."
evidence, gfasha, bedsha, day = sys.argv[1:]
def ask(u):
    r = urllib.request.urlopen(u); b = r.read()
    return str(len(b)), r.headers["Last-Modified"], hashlib.sha256(b).hexdigest()
out = []
for l in open(R + "hosted-files.tsv"):
    c = l.rstrip("\n").split("\t")
    if ".parted.bosTau9" in l or ".checked.bosTau9" in l:
        idx = c[1].endswith(".idx")
        c[1] = U + "checked.bosTau9.walks.gz" + (".idx" if idx else "")
        c[2:5] = ask(c[1])
        c[5] = ("walks.gfa.gz, the published paths of ada:/mnt/sdb/cdiesh/bovineWalks/build/walks.gfa.gz (sha256 6fd9d66ebfa470160f2f95aec6319569564807f2c315b5e868dad8f1a956879a) "
                f"ended at each change that the assembly doesn't bear out, sha256 {gfasha} ; gaps.walks.bed sha256 {bedsha} ; the eleven assemblies by accession in the hosted bovine-arsucd12-minigraph.checked.bosTau9.README.txt")
        c[7] = "gaps.py, map.py, joins.py, ../judgeChanges.py and cut.py of website/pangenome-config/bovineWalks ; gfa-to-tabix walks.gfa.gz --walks --refs bosTau9 --gaps gaps.walks.bed -o bovine-arsucd12-minigraph"
        c[9] = U + "lengths.bosTau9.walks.gz" + (".idx" if idx else "")
        c[10] = ("written beside bovine-arsucd12-minigraph.checked.bosTau9.walks.gz by the same command" if idx else evidence) + f"; bytes, last_modified and sha256 from an HTTP read of the hosted url on {day}"
        l = "\t".join(c) + "\n"
    out.append(l)
open(R + "hosted-files.tsv", "w").writelines(out)
for f in "bovine-arsucd12.json", "hosted-files-exceptions.tsv":
    s = open(R + f).read(); n = s.replace("minigraph.parted.bosTau9", "minigraph.checked.bosTau9").replace("the .parted. file", "the .checked. file")
    open(R + f, "w").write(n); print(f, n != s)
