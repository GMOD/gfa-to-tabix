---
name: abridge-budgets-grow-with-haplotypes
description: Make the walk writer's default abridge budgets grow with the haplotype count, as scale-past-464.md's scaled case does (539 MB against 1.89 GB at 5,000 haplotypes); decided 2026-11-21, not started.
metadata:
  repo: gfa-to-tabix
---

# Abridge budgets that grow with the haplotype count

`docs/placement/scale-past-464.md` found that the default abridge budgets,
not the format, drive a walk file's growth past HPRC's 464 haplotypes. Its
`scaled` case, budgets scaled to the haplotype count, keeps the file and the
table a reader fetches first far smaller at 5,000. The owner chose this over
per-group units on 2026-11-21 (9c4e8da).

- Make the writer's defaults follow the `scaled` case.
- Show that nothing changes at 464 haplotypes: rebuild the hosted HPRC walk
  files and compare bytes.
- Then release gfa-to-tabix.

## When

After the walks release path (`../handoffs/walks-release-path.md`), as the
next writer change. It pays off only past HPRC's 464 haplotypes, and on
the hosted files it should change no byte.

A review of graph-theory proposals on 2026-12-19 found this the one lever
on the file's growth with a measured, large effect and no format change;
a GBWT-style encoding was rejected in its favour
([ADR 0021](../../docs/adr/0021-format-8-keeps-its-tiles-row-order-and-rows.md)).
