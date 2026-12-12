#!/bin/bash
# porównanie emulacji z natywnym zachowaniem dla par (strefa systemu, strefa docelowa)
fail=0
cd "$(dirname "$0")"
for pair in "Europe/Warsaw America/Phoenix" "Europe/Warsaw America/New_York" "Europe/Warsaw Asia/Tokyo" "America/Los_Angeles Europe/Berlin" "Europe/Warsaw Australia/Lord_Howe" "Asia/Kolkata Europe/London" "Europe/Warsaw Asia/Kathmandu" "UTC Australia/Sydney" "Europe/Warsaw America/St_Johns" "Pacific/Auckland America/Sao_Paulo"; do
  set -- $pair
  TZ=$2 node tzcmp.js native > /tmp/n.json </dev/null
  TZ=$1 node tzcmp.js emu $2 > /tmp/e.json </dev/null
  node -e 'const n=require("/tmp/n.json"),e=require("/tmp/e.json");let bad=0;for(let i=0;i<n.length;i++){if(n[i]!==e[i]){bad++; if(bad<=6)console.log("  NATIVE",n[i],"\n  EMU   ",e[i]);}}console.log(process.argv[1],"->",process.argv[2],":",n.length-bad,"/",n.length,"zgodnych");process.exit(bad?1:0)' $1 $2 || fail=1
done
exit $fail
