#!/bin/bash
# s.sh <port> <json>   |  s.sh <port> @file.js [depth]  (evaluate a JS file in the scout daemon)
if [[ "$2" == @* ]]; then node -e 'const fs=require("fs");process.stdout.write(JSON.stringify({eval:fs.readFileSync(process.argv[1],"utf8").replace(/DEPTH/g,process.argv[2]||"3")}))' "${2#@}" "$3" | curl -s -m 3000 localhost:$1 -d @- | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.eval??j.error)})'
else curl -s -m 3000 localhost:$1 -d "$2"; fi
