# Rscript windows.R <lib> <part>: windows inside the 5 Mb coarse walk file, against direct folds of the same windows from the hosted file
a <- commandArgs(TRUE); suppressMessages(library(ggtubemap, lib.loc = a[1])); here <- dirname(sub("--file=", "", grep("--file=", commandArgs(), value = TRUE)))
hosted <- "https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz"; coarse <- file.path(here, "mhc-1k.GRCh38.walks.gz")
h <- c("CHM13#0", "HG002#1", "HG002#2", "HG00097#1")
# whole variants, windows with an edge inside one (C4 at 31.984-32.017, DRB at 32.487-32.511 and 32.536), and none
w <- list(a = list(c("chr6:31,970,000-32,050,000", 1000), c("chr6:31,990,000-32,050,000", 1000), c("chr6:32,400,000-32,700,000", 5000)),
          b = list(c("chr6:32,500,000-32,600,000", 1000), c("chr6:32,500,000-32,600,000", 5000), c("chr6:30,000,000-30,400,000", 2000)),
          c = list(c("chr6:32,000,000-33,000,000", 10000), c("chr6:32,000,000-33,000,000", 2000), c("chr6:29,800,000-30,000,000", 1000)))[[a[2]]]
key <- function(g) { b <- g$branches; if (!nrow(b)) return(character()); who <- vapply(b$tracks, function(i) paste(sort(unlist(lapply(g$tracks[i], function(t) sub("#[^#]*$", "", t$haplotypes)))), collapse = ","), ""); sprintf("%-10s %-12s %d-%d +%d -%d %s", b$kind, b$form, b$ref_start, b$ref_end, b$inserted_bp, b$deleted_bp, who) }
for (q in w) {
  read <- function(p) { t <- system.time(g <- suppressMessages(suppressWarnings(read_gfa(p, region = q[1], fold = as.numeric(q[2]), haplotypes = h)))); list(key(g), t[[3]]) }
  d <- read(hosted); x <- read(coarse)
  cat(sprintf("%s fold %s: direct %d in %.1fs, coarse %d in %.2fs, identical %d\n", q[1], q[2], length(d[[1]]), d[[2]], length(x[[1]]), x[[2]], sum(d[[1]] %in% x[[1]])))
  for (l in setdiff(d[[1]], x[[1]])) cat("  direct only: ", l, "\n"); for (l in setdiff(x[[1]], d[[1]])) cat("  coarse only: ", l, "\n")
}
