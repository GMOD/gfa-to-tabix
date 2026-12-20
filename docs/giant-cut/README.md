# Cutting giant components: the measurement behind ADR 0020

Whether a component moved by `--max-component` could be split, by cutting
links between parts that attach to the reference far apart, into pieces
small and narrow enough to draw. Taken 2026-12-19 on ada; the decision is
[ADR 0020](../adr/0020-giant-components-are-not-cut.md).

- `scripts/`: a standalone Rust program, `gc`, that reads a GFA with
  integer segment ids and P lines on stdin. It finds the components of
  `src/anchor.rs`'s anchored layout, then cuts each one over the size
  limit at each distance D. `run.sh` is the run as made, with ada's paths
- `results/chrY.jsonl`, `results/chr22.jsonl`: one `graph` row, a
  `component` row per moved component with its reference links clustered,
  and a `cut` row per component and D with the pieces' sizes and spans

```bash
cargo build --release --manifest-path docs/giant-cut/scripts/Cargo.toml
zstd -dc 20251014_hprc25272.p98-k311.chr22.gfa.zst \
  | docs/giant-cut/scripts/target/release/gc pggb_chr22 'GRCh38#' chr22.jsonl \
      10000,100000,1000000 10000
```

The graphs are HPRC release 2's pggb chromosomes,
`$s3/pggb/gfas/by-chromosome/20251014_hprc25272.p98-k311.<chr>.gfa.zst`,
as in [ADR 0001](../adr/0001-step-placement.md). The run took about 90 s.
