#!/bin/bash
# caller sample url: structural variants at the places, one file each
o=out/$1.$2.tsv; [ -s $o ] && exit 0
d=tbi/$1.$2; mkdir -p $d
( cd $d && timeout 100 tabix $3 $(tr '\n' ' ' < ../../regions.txt) ) > $o.raw 2> $o.err || { echo "$1 $2 failed: $(head -c 100 $o.err)"; exit 0; }
awk -F'\t' -v OFS='\t' '{split($5,a,","); m=0; for(i in a){d=length($4)-length(a[i]); if(d<0)d=-d; if(d>m)m=d}; if(m>=500||$5~/[<\[\]]/||$8~/INV|DUP|BND/){print $1,$2,length($4),length($5),(length($5)<40?$5:"seq"),$7,substr($8,1,200),$9,$10}}' $o.raw > $o.tmp; echo "#done" >> $o.tmp; mv $o.tmp $o; rm -f $o.raw $o.err; rm -rf $d
