# usage: python3 -I label.py LIST.json OUT.tsv. Labels made by eye from contact sheets BEFORE looking at model output.
# C = hand touching/under the chin (the app's "hand on your chin"), K = hand on cheek / mouth / temple rather than chin.
# Everything else (groups, tiny faces, art, near-duplicates, nudity, no hand at the face) is left out.
import json, sys
C = "001 004 006 009 010 018 019 021 022 025 026 027 030 032 034 047 051 053 055 057 059 062 064 065 066 067 068 069 073 075 076 079 083 084 085 087 089 096 100 103 106 107 108 109 111 112 115 116 117 118 119 120 122 124 126 127 129 131 133 135 137 139 141 143 152"
K = "016 020 029 035 036 041 043 058 070 077 097 104 110 123 125 128 130 134 136 145 146 147 148 149 150 151"
lst = json.load(open(sys.argv[1]))
with open(sys.argv[2], "w") as f:
    f.write("index\tlabel\tlicence\ttitle\n")
    for i, lab in sorted([(n, "C") for n in C.split()] + [(n, "K") for n in K.split()]):
        x = lst[int(i)]; f.write(f"{i}\t{lab}\t{x['licence']}\t{x['title']}\n")
