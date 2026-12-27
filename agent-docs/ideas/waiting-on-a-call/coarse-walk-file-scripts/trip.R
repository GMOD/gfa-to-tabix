# Rscript trip.R <lib> <fine cut> <direct cut> <region>: folded cut -> GFA -> walk file -> read_gfa(fold = 10000), against the direct fold
a <- commandArgs(TRUE); suppressMessages(library(ggtubemap, lib.loc = a[1])); here <- dirname(sub("--file=", "", grep("--file=", commandArgs(), value = TRUE)))
g <- readRDS(file.path(here, paste0(a[2], ".rds"))); direct <- readRDS(file.path(here, paste0(a[3], ".rds")))
id <- setNames(seq_len(nrow(g$nodes)), g$nodes$name); len <- setNames(g$nodes$sequence_length, g$nodes$name)
s <- sprintf("S\t%d\t*\tLN:i:%.0f", id, len)
bare <- function(x) sub("^-", "", x)
walks <- unlist(lapply(g$tracks, function(t) {
  steps <- paste0(ifelse(startsWith(t$sequence, "-"), "<", ">"), id[bare(t$sequence)], collapse = "")
  bp <- sum(len[bare(t$sequence)])
  vapply(t$haplotypes %||% t$name, function(n) {
    p <- strsplit(sub("(:|\\[)[0-9]+-[0-9]+\\]?$", "", n), "#")[[1]]
    from <- g$walks$start[g$walks$walk == n]; from <- if (!is.null(t$index_of_first_base)) t$index_of_first_base else if (length(from)) min(from) else 0
    paste("W", p[1], p[2], p[3], sprintf("%.0f", from), sprintf("%.0f", from + bp), steps, sep = "\t")
  }, "")
}))
links <- unique(unlist(lapply(g$tracks, function(t) { x <- t$sequence; if (length(x) < 2) return(NULL); o <- ifelse(startsWith(x, "-"), "-", "+"); n <- id[bare(x)]; i <- seq_len(length(x) - 1); paste("L", n[i], o[i], n[i + 1], o[i + 1], "0M", sep = "\t") })))
f <- file.path(here, paste0(a[2], ".gfa")); writeLines(c("H\tVN:Z:1.1", s, links, walks), f)
out <- system2("gfa-to-tabix", c(f, "--walks", "--refs", "GRCh38", "-o", sub(".gfa$", "", f)), stdout = TRUE, stderr = TRUE); cat(tail(out, 4), sep = "\n")
w <- sub(".gfa$", ".GRCh38.walks.gz", f); cat(sprintf("walk file %.1f kB + idx %.1f kB\n", file.size(w) / 1e3, sum(file.size(paste0(w, ".idx"))) / 1e3))
invisible(tubemap_layout(tubemap_example("example-6")))
t <- system.time(r <- withCallingHandlers(read_gfa(w, region = a[4], fold = 10000), warning = function(e) { cat("WARNING", conditionMessage(e), "\n"); invokeRestart("muffleWarning") }))
key <- function(g) { b <- g$branches; who <- vapply(b$tracks, function(i) paste(sort(unlist(lapply(g$tracks[i], function(t) sub("#[^#]*$", "", t$haplotypes)))), collapse = ","), ""); data.frame(kind = b$kind, form = b$form, start = b$ref_start, end = b$ref_end, ins = b$inserted_bp, del = b$deleted_bp, who = who) }
x <- key(direct); y <- key(r); k <- function(d) do.call(paste, d)
cat(sprintf("%s: coarse read %.2fs (cpu %.2f); direct %d branches, coarse %d, identical %d\n", a[2], t[[3]], sum(t[1:2]), nrow(x), nrow(y), sum(k(x) %in% k(y))))
cat("only direct:\n"); print(x[!k(x) %in% k(y), ], row.names = FALSE); cat("only coarse:\n"); print(y[!k(y) %in% k(x), ], row.names = FALSE)
