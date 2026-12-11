---
name: jb2hubs-cattle-anchor-base
description: Cattle's vg-built callset keeps the VCF anchor base in REF, so jb2hubs never names a cattle gain an insertion (changeKind needs a 0 bp REF) and KIT's 6.9 kb ancestral sequence draws as a "longer" tick; trimming the anchor base when the sidecar is built would bring "insertion" back where it is true.
metadata:
  repo: jb2hubs
---

# Cattle's REF keeps its anchor base

- Since callset-truth, a callset change is an insertion only at a 0 bp REF;
  cattle's sidecar REF includes the VCF anchor base, so none is
- Safe as is (it says nothing false); trim the anchor base at sidecar
  build, check the other datasets' sidecars do the same, and rebuild
