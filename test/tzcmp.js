// node tzcmp.js native  -> wynik natywny (ustaw TZ=cel)
// node tzcmp.js emu ZONE -> wynik z page.js emulującym ZONE (ustaw TZ=inna strefa)
const vm = require('vm'), fs = require('fs');
const ops = require('./ops.js');
if (process.argv[2] === 'native') { console.log(JSON.stringify(vm.runInNewContext(ops))); process.exit(0); }
const zone = process.argv[3];
const ctx = vm.createContext({});
vm.runInContext(`
  var Navigator = class { get language(){ return 'en-US'; } get languages(){ return Object.freeze(['en-US','en']); } };
  var navigator = new Navigator();
  var listeners = {};
  function addEventListener(t,f){ (listeners[t] ||= []).push(f); }
  function removeEventListener(t,f){ listeners[t] = (listeners[t]||[]).filter(x=>x!==f); }
  function dispatchEvent(e){ (listeners[e.type]||[]).slice().forEach(f=>f(e)); return true; }
  var CustomEvent = class { constructor(t,o){ this.type=t; this.detail=o&&o.detail; } };
  var window = globalThis; var acks = []; addEventListener('__ils_ack_5c1e', e => acks.push(e.detail));
`, ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/page.js', 'utf8'), ctx);
vm.runInContext(`dispatchEvent(new CustomEvent('__ils_cfg_5c1e', {detail: JSON.stringify({enabled:true, languages:['en-US','en'], timezone:${JSON.stringify(zone)}})}))`, ctx);
const ack = vm.runInContext('acks.join()', ctx);
if (ack !== 'ok:main') { console.error('ACK', ack); process.exit(1); }
console.log(JSON.stringify(vm.runInContext(ops, ctx)));
process.exit(0);
