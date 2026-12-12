const vm = require('vm'), fs = require('fs'), assert = require('assert');
const C = require('../src/countries.js');
// Accept-Language zgodny z domyślnymi Firefoksa
assert.strictEqual(C.ilsAcceptLanguage(['de','en-US','en']), 'de,en-US;q=0.7,en;q=0.3');
assert.strictEqual(C.ilsAcceptLanguage(['fr','fr-FR','en-US','en']), 'fr,fr-FR;q=0.8,en-US;q=0.5,en;q=0.3');
assert.strictEqual(C.ilsAcceptLanguage(['en-US','en']), 'en-US,en;q=0.5');
assert.strictEqual(C.ilsCountryCode('Germany'), 'DE');
assert.strictEqual(C.ilsCountryCode('USA'), 'US');
assert.strictEqual(C.ilsCountryCode('se'), 'SE');
for (const [cc, l] of Object.entries(C.ILS_LANGS)) { new Intl.DateTimeFormat(l); assert(C.ILS_TZ[cc], 'brak tz ' + cc); new Intl.DateTimeFormat('en',{timeZone:C.ILS_TZ[cc]}); }

// background: parse + decide (z atrapą browser)
global.browser = { i18n:{getMessage:(k)=>k}, runtime:{ getURL:()=> 'moz-extension://x/', onMessage:{addListener(){}} }, webRequest:{onBeforeSendHeaders:{addListener(){}}},
  tabs:{onRemoved:{addListener(){}}}, storage:{local:{get:async()=>({}), set:async()=>{}}}, contentScripts:{register:async()=>({unregister:async()=>{}})},
  browserAction:{setBadgeText:async()=>{},setBadgeBackgroundColor:async()=>{},setTitle:async()=>{}} };
Object.assign(global, C);
global.fetch = async () => { throw new Error('offline'); };
const B = require('../src/background.js');
assert.deepStrictEqual(B.parseGeneric({ip:'1.2.3.4', country:'Sweden', mullvad_exit_ip:true, mullvad_exit_ip_hostname:'se-sto-wg-001'}).country, 'SE');
assert.strictEqual(B.parseGeneric({ip:'1.2.3.4', country:'DE', timezone:'Europe/Berlin'}).tz, 'Europe/Berlin');
assert.strictEqual(B.parseGeneric({success:true, country_code:'NL', timezone:{id:'Europe/Amsterdam'}}).tz, 'Europe/Amsterdam');
assert.strictEqual(B.parseGeneric({countryCode:'JP', timeZones:['Asia/Tokyo']}).tz, 'Asia/Tokyo');
assert.strictEqual(B.parseGeneric({success:false}), null);
const r = (c,tz)=>({ok:true,country:c,tz});
let d = B.decide([r('DE','Europe/Berlin'), r('DE'), r('NL'), {ok:false}]);
assert(d.decided && d.country==='DE' && d.tz==='Europe/Berlin', JSON.stringify(d));
assert(!B.decide([r('DE'), r('DE'), {ok:false},{ok:false}]).decided);
assert(!B.decide([r('DE'), r('NL'), r('SE')]).decided);
assert(!B.decide([r('DE'), r('DE'), r('NL'), r('NL')]).decided);
console.log('background/countries OK');

// page.js w osobnym realmie
const ctx = vm.createContext({});
vm.runInContext(`
  var Navigator = class { get language(){ if(!(this instanceof Navigator)) throw new TypeError('Illegal'); return 'pl'; } get languages(){ return Object.freeze(['pl','en-US','en']); } }
  var navigator = new Navigator();
  var HTMLIFrameElement = class { get contentWindow(){ return null; } get contentDocument(){ return null; } }
  var listeners = {};
  function addEventListener(t,f){ (listeners[t] ||= []).push(f); }
  function removeEventListener(t,f){ listeners[t] = (listeners[t]||[]).filter(x=>x!==f); }
  function dispatchEvent(e){ (listeners[e.type]||[]).slice().forEach(f=>f(e)); return true; }
  var CustomEvent = class { constructor(t,o){ this.type=t; this.detail=o&&o.detail; } }
  var window = globalThis;
  var acks = []; addEventListener('__ils_ack_5c1e', e => acks.push(e.detail));
`, ctx);
const nativeLangGetterStr = vm.runInContext(`Function.prototype.toString.call(Object.getOwnPropertyDescriptor(Navigator.prototype,'language').get)`, ctx);
const nativeDTFStr = vm.runInContext(`Function.prototype.toString.call(Intl.DateTimeFormat)`, ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/page.js','utf8'), ctx);
vm.runInContext(`dispatchEvent(new CustomEvent('__ils_cfg_5c1e', {detail: JSON.stringify({enabled:true, languages:['de','en-US','en'], timezone:'America/New_York'})}))`, ctx);
const out = vm.runInContext(`({
  acks,
  lang: navigator.language, langs: navigator.languages.join(','), same: navigator.languages === navigator.languages, frozen: Object.isFrozen(navigator.languages),
  dtf: new Intl.DateTimeFormat().resolvedOptions(), dtfCall: Intl.DateTimeFormat().resolvedOptions().locale,
  nf: new Intl.NumberFormat().resolvedOptions().locale, num: (1234567.891).toLocaleString(),
  explicit: new Intl.DateTimeFormat('ja', {timeZone:'Asia/Tokyo'}).resolvedOptions(),
  inst: new Intl.DateTimeFormat() instanceof Intl.DateTimeFormat, ctor: Intl.DateTimeFormat.prototype.constructor === Intl.DateTimeFormat,
  dn: new Intl.DisplayNames(undefined, {type:'region'}).of('PL'),
  tzo: new Date('2026-07-01T12:00:00Z').getTimezoneOffset(), tzoW: new Date('2026-01-01T12:00:00Z').getTimezoneOffset(),
  str: new Date('2026-07-01T12:00:00Z').toString(), dstr: new Date('2026-07-01T02:00:00Z').toDateString(),
  tstr: new Date('2026-01-01T12:00:00Z').toTimeString(), inval: new Date(NaN).toString(), dateFn: typeof Date(),
  dateInst: new Date() instanceof Date, dateNow: typeof Date.now(), dateCtor: Date.prototype.constructor === Date,
  loc: new Date('2026-07-01T12:00:00Z').toLocaleString(), locWithOpt: new Date('2026-07-01T12:00:00Z').toLocaleTimeString(undefined,{hour:'2-digit'}),
  getterStr: Function.prototype.toString.call(Object.getOwnPropertyDescriptor(Navigator.prototype,'language').get),
  dtfStr: Function.prototype.toString.call(Intl.DateTimeFormat), tsStr: Function.prototype.toString.toString(),
  tzoStr: Date.prototype.getTimezoneOffset.toString(), lcLen: String.prototype.localeCompare.length,
  name: Date.prototype.toString.name, ownStr: (function foo(){ return 1 }).toString(),
  sub: (()=>{ class X extends Intl.DateTimeFormat {}; return new X().resolvedOptions().locale })(),
  badThis: (()=>{ try { Object.getOwnPropertyDescriptor(Navigator.prototype,'language').get.call({}); return 'no-throw'; } catch(e){ return 'throws'; } })(),
})`, ctx);
console.log(JSON.stringify(out, null, 1));
assert.strictEqual(JSON.stringify(out.acks), '["ok:main"]');
assert.strictEqual(out.lang, 'de'); assert.strictEqual(out.langs, 'de,en-US,en'); assert(out.same && out.frozen);
assert.strictEqual(out.dtf.locale, 'de'); assert.strictEqual(out.dtf.timeZone, 'America/New_York'); assert.strictEqual(out.dtfCall,'de');
assert.strictEqual(out.nf, 'de'); assert.strictEqual(out.num, '1.234.567,891');
assert.strictEqual(out.explicit.locale, 'ja'); assert.strictEqual(out.explicit.timeZone, 'Asia/Tokyo');
assert(out.inst && out.ctor && out.dateInst && out.dateCtor);
assert.strictEqual(out.tzo, 240); assert.strictEqual(out.tzoW, 300);
assert(out.str.startsWith('Wed Jul 01 2026 08:00:00 GMT-0400 ('), out.str);
assert.strictEqual(out.dstr, 'Tue Jun 30 2026');
assert(out.tstr.startsWith('07:00:00 GMT-0500'));
assert.strictEqual(out.inval, 'Invalid Date'); assert.strictEqual(out.dateFn, 'string');
assert.strictEqual(out.getterStr, nativeLangGetterStr); assert.strictEqual(out.dtfStr, nativeDTFStr);
assert(out.tsStr.includes('[native code]') && out.tzoStr.includes('[native code]'));
assert.strictEqual(out.lcLen, 1); assert.strictEqual(out.name, 'toString'); assert(out.ownStr.includes('return 1'));
assert.strictEqual(out.sub, 'de'); assert.strictEqual(out.badThis, 'throws');
console.log('page.js OK');
process.exit(0);
