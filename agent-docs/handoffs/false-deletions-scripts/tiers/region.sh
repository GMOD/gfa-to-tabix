#!/bin/bash
# region.sh <tier> <seq:lo-hi> : rows of a tier there, briefly
tabix "$1" "$2" | cut -f1-14 | cut -c1-260
