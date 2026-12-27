# Rscript cut.R <lib> <name> <region> <fold> <haplotypes>: saves one folded cut and its time
a <- commandArgs(TRUE); suppressMessages(library(ggtubemap, lib.loc = a[1])); here <- dirname(sub("--file=", "", grep("--file=", commandArgs(), value = TRUE)))
walks <- "https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz"
t <- system.time(g <- suppressMessages(suppressWarnings(read_gfa(walks, region = a[3], fold = as.numeric(a[4]), haplotypes = if (a[5] != "all") strsplit(a[5], ",")[[1]]))))
saveRDS(g, file.path(here, paste0(a[2], ".rds"))); cat(sprintf("%s: %.1fs, cpu %.1fs, %d nodes, %d tracks, %d steps, %d branches\n", a[2], t[[3]], sum(t[1:2]), nrow(g$nodes), length(g$tracks), sum(lengths(lapply(g$tracks, `[[`, "sequence"))), nrow(g$branches)))
