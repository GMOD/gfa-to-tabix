# Draws RHD from the hosted human walk file in ggbandage and ggtubemap, for the film's last scene:
#   Rscript viewer-figures.R <ggbandage checkout> <ggtubemap checkout> <shots dir>
suppressMessages(library(ggplot2))
args <- commandArgs(TRUE)
walks <- "https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz"
genes <- "https://jbrowse.org/demos/haplotubemap/grch38-refseq-genes.bed.gz"
rhd <- "chr1:25,240,000-25,360,000"
haplotypes <- c("HG00097#1", "HG00099#1") # the second skips RHD
bare <- theme(legend.position = "none", plot.caption = element_blank())
save <- function(name, plot, width, height, dpi)
  ggsave(file.path(args[3], name), plot + bare, width = width, height = height, dpi = dpi, bg = "white", device = ragg::agg_png)

devtools::load_all(args[1], quiet = TRUE)
save("tool-ggbandage.png", autoplot(bandage_layout(walks, region = rhd, haplotypes = haplotypes, genes = genes, width = 760, height = 330)), 7.6, 3.3, 220)
devtools::load_all(args[2], quiet = TRUE)
save("tool-ggtubemap.png", autoplot(tubemap_layout(read_gfa(walks, region = rhd, fold = 5000, haplotypes = haplotypes), genes = genes)), 5.2, 1.9, 320)
