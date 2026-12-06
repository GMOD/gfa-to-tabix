# ADR 0018: The directory states each reference sequence's length on a `#length` line

- **Status:** accepted, 2026-12-06
- **Decides:**
  - format 8 gains a later addition: a `#length seq bp` line in the
    `.idx` directory, one per reference sequence, directly after that
    sequence's own `seq offset length` line, in file order
  - `bp` is the end the sequence's table states on its
    `#unit seq 0 <length> table .` line. A file has a `#length` line for
    every sequence or for none
  - a reader that knows the line takes a sequence's length from it, and
    from the table's `#unit` line in a file that has none
  - the data file does not change, the format stays 8, and no tag marks
    the addition
- **Rejects:** a tag on the sequence's directory line; a header line
  listing the lengths; leaving it to readers
- **Applies** [ADR 0011](0011-format-7-is-frozen.md)'s trigger, scope and
  burden through [ADR 0016](0016-format-8-is-frozen.md)'s route for later
  additions: a reader ignores a directory line that starts with `#` and a
  word it doesn't know ([Later additions](../walks-format.md#later-additions))

## Context

- **A sequence's length is in its table alone.** A reader that shows one
  sequence reads its table anyway. A reader that lists every reference
  sequence with its length, as pantubemap's Paths panel does, has to
  fetch every table
- **On the hosted GRCh38 file that is 196 range requests, about 2.1 MB
  and 4.7 s,** as graph-walks measured it, before the panel can list a
  length ([issues log](../issues-log.md), 2026-12-06)
- **SAM's `@SQ LN` is the precedent:** a sequence's length stated where a
  reader lists the sequences

## Decision

```
#walks  format:i:8  tile:i:65536  …  bytes:i:<data file length>
#header  0  <length>
GRCh38#0#chr1  <offset>  <length>
#length  GRCh38#0#chr1  <bp>
GRCh38#0#chr10  <offset>  <length>
#length  GRCh38#0#chr10  <bp>
```

gfa-to-tabix writes the `#length` line in `UnitFile::table`, from the
same value it writes the table's `#unit` line from, so the two cannot
disagree. A format 8 reader that predates the line skips it.

## What ADR 0011's rules say

- **Trigger.** A consumer working against a hosted file: pantubemap's
  Paths panel on the hosted GRCh38 file
- **Scope.** Measured on that file by graph-walks
- **Burden.** Shipping unchanged leaves one request per sequence to list
  the lengths; the addition changes no byte of the data file and no
  meaning of a row, and readers that don't know it read the file as they
  did
- **Checker evidence.** The writer's unit test
  `each_sequence_line_is_followed_by_the_length_its_table_states` failed
  with the writer broken to state the length plus 1, to leave the line
  out, to misspell its first word and to put it before the sequence's
  line. `verify7.py` and `spec8.py` fail broken/length-disagrees and
  broken/length-misplaced, and pass a file with no `#length` lines

## Alternatives rejected
<!-- record -->

- **A tag on the sequence's directory line.** Format 8 readers refuse a
  directory line of a sequence with more than three fields, so it breaks
  every reader in use
- **A header line listing the lengths.** The same fact, but it lives in
  the data file's header unit, so the data file changes and a lister
  still fetches the header unit
- **Leaving it to readers.** A reader can read each table's first line
  alone, but that is still one request per sequence

## Consequences
<!-- record -->

- **The hosted file the paper cites keeps its bytes.** It has no
  `#length` lines, and readers fall back to its tables. Only files
  written from now on carry them, so the file that triggered this keeps
  its cost: @gmod/gfa-tabix 12.3.0 reads every table at once with
  nearby ranges merged, 25 requests on that file in place of 196
- **No three reviews were run,** as for the tags of
  [ADR 0015](0015-walk-files-name-their-graph.md): the addition changes
  no row's meaning and no byte of the data file, keeps the format number,
  and is one the later-additions rule already lets every reader skip
- **`verify7.py` and `spec8.py` hold the line to the table** where a file
  has them: one directly after each sequence's line, its `bp` the table's
  stated end
