/* Skrypt w świecie MAIN (kontekst strony), uruchamiany na document_start przed skryptami strony.
 * Czeka na konfigurację z bridge.js i podmienia:
 *  - navigator.language / navigator.languages
 *  - domyślny locale w Intl.* i metodach toLocaleString / localeCompare
 *  - (opcjonalnie) strefę czasową: Intl, Date#getTimezoneOffset, Date#toString itd., Temporal.Now
 * Podmienione funkcje udają natywne w Function.prototype.toString. */
function ilsMain(method) {
  'use strict';
  const EV_REQ = '__ils_req_5c1e', EV_CFG = '__ils_cfg_5c1e', EV_ACK = '__ils_ack_5c1e';
  const top = window;
  const addEL = top.addEventListener.bind(top);
  const removeEL = top.removeEventListener.bind(top);
  const dispatch = top.dispatchEvent.bind(top);
  const CE = top.CustomEvent;
  const jsonParse = JSON.parse;

  const apply = Reflect.apply;
  const construct = Reflect.construct;
  const objCreate = Object.create;
  const patchedWindows = new WeakSet();
  const wsHas = WeakSet.prototype.has, wsAdd = WeakSet.prototype.add;

  function patchWindow(w, cfg) {
    if (!w || apply(wsHas, patchedWindows, [w])) return true;
    apply(wsAdd, patchedWindows, [w]);

    const langs = Array.isArray(cfg.languages) ? cfg.languages.filter(x => typeof x === 'string' && x) : [];
    if (!langs.length) return false;

    const O = w.Object;
    const defProp = O.defineProperty, getDesc = O.getOwnPropertyDescriptor;
    const FP = w.Function.prototype;
    const OrigDTF = w.Intl.DateTimeFormat;
    const ftp = OrigDTF.prototype.formatToParts;
    const resolved = OrigDTF.prototype.resolvedOptions;

    let TZ = null;
    if (typeof cfg.timezone === 'string' && cfg.timezone) {
      try { new OrigDTF('en-US', { timeZone: cfg.timezone }); TZ = cfg.timezone; } catch (e) { TZ = null; }
    }
    let uiLocale = 'en-US';
    try { uiLocale = apply(resolved, new OrigDTF(), []).locale; } catch (e) { /* ignore */ }

    // Jeśli wszystko już się zgadza (np. okno już podmienione), nic nie rób.
    try {
      const n = w.navigator;
      const ro = apply(resolved, new OrigDTF(), []);
      const want = apply(resolved, new OrigDTF(langs), []).locale;
      if (n.language === langs[0] && n.languages && n.languages.join(',') === langs.join(',') &&
          ro.locale === want && (!TZ || ro.timeZone === TZ)) {
        return true;
      }
    } catch (e) { /* ignore */ }

    /* --- maskowanie toString --- */
    const disguise = new w.WeakMap();
    const wmGet = w.WeakMap.prototype.get, wmSet = w.WeakMap.prototype.set;
    const hide = (fake, orig) => { apply(wmSet, disguise, [fake, orig]); };
    const origFnToString = FP.toString;
    const fakeFnToString = ({
      toString() {
        const t = apply(wmGet, disguise, [this]);
        return apply(origFnToString, t === undefined ? this : t, []);
      }
    }).toString;
    hide(fakeFnToString, origFnToString);
    defProp(FP, 'toString', { value: fakeFnToString, writable: true, enumerable: false, configurable: true });

    const setLen = (fn, len) => { try { defProp(fn, 'length', { value: len, configurable: true }); } catch (e) { /* ignore */ } };

    function patchGetter(proto, prop, impl) {
      if (!proto) return;
      const d = getDesc(proto, prop);
      if (!d || typeof d.get !== 'function') return;
      const orig = d.get;
      const fake = getDesc({ get [prop]() { return apply(impl, this, [orig]); } }, prop).get;
      hide(fake, orig);
      defProp(proto, prop, { get: fake, set: d.set, enumerable: d.enumerable, configurable: d.configurable });
    }

    function patchMethod(obj, name, impl) {
      if (!obj) return null;
      const d = getDesc(obj, name);
      if (!d || typeof d.value !== 'function') return null;
      const orig = d.value;
      const fake = ({ [name](...args) { return impl(orig, this, args); } })[name];
      setLen(fake, orig.length);
      hide(fake, orig);
      defProp(obj, name, { value: fake, writable: d.writable, enumerable: d.enumerable, configurable: d.configurable });
      return fake;
    }

    function replaceCtor(holder, name, handler) {
      const T = holder[name];
      if (typeof T !== 'function') return null;
      const P = new w.Proxy(T, handler);
      hide(P, T);
      const d = getDesc(holder, name);
      defProp(holder, name, { value: P, writable: d.writable, enumerable: d.enumerable, configurable: d.configurable });
      try {
        const pd = getDesc(T.prototype, 'constructor');
        if (pd && pd.value === T) defProp(T.prototype, 'constructor', { value: P, writable: pd.writable, enumerable: pd.enumerable, configurable: pd.configurable });
      } catch (e) { /* ignore */ }
      return P;
    }

    /* --- języki --- */
    const langsFrozen = O.freeze(w.Array.from(langs));
    const fixLoc = (args, i) => { if (args[i] === undefined) args[i] = langsFrozen; return args; };
    const fixTz = (args, i) => {
      if (!TZ) return args;
      const o = args[i];
      if (o === undefined) {
        args[i] = { timeZone: TZ };
      } else if (o !== null && (typeof o === 'object' || typeof o === 'function')) {
        let has;
        try { has = o.timeZone !== undefined; } catch (e) { return args; }
        if (!has) {
          const n = objCreate(o);
          defProp(n, 'timeZone', { value: TZ, enumerable: true, writable: true, configurable: true });
          args[i] = n;
        }
      }
      return args;
    };

    const NavProto = w.Navigator && w.Navigator.prototype;
    patchGetter(NavProto, 'language', function (orig) { apply(orig, this, []); return langs[0]; });
    patchGetter(NavProto, 'languages', function (orig) { apply(orig, this, []); return langsFrozen; });

    for (const name of ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat',
                        'ListFormat', 'DisplayNames', 'Segmenter', 'DurationFormat']) {
      const isDTF = name === 'DateTimeFormat';
      const fix = (a) => { fixLoc(a, 0); if (isDTF) fixTz(a, 1); return a; };
      replaceCtor(w.Intl, name, {
        apply(t, thisArg, args) { return apply(t, thisArg, fix(args)); },
        construct(t, args, nt) { return construct(t, fix(args), nt); }
      });
    }

    const DP = w.Date.prototype;
    for (const m of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) {
      patchMethod(DP, m, (orig, self, a) => apply(orig, self, fixTz(fixLoc(a, 0), 1)));
    }
    patchMethod(w.Number.prototype, 'toLocaleString', (orig, self, a) => apply(orig, self, fixLoc(a, 0)));
    if (w.BigInt) patchMethod(w.BigInt.prototype, 'toLocaleString', (orig, self, a) => apply(orig, self, fixLoc(a, 0)));
    patchMethod(w.String.prototype, 'localeCompare', (orig, self, a) => apply(orig, self, fixLoc(a, 1)));
    patchMethod(w.String.prototype, 'toLocaleUpperCase', (orig, self, a) => apply(orig, self, fixLoc(a, 0)));
    patchMethod(w.String.prototype, 'toLocaleLowerCase', (orig, self, a) => apply(orig, self, fixLoc(a, 0)));

    const Temporal = w.Temporal;
    if (Temporal) {
      for (const cls of ['PlainDate', 'PlainTime', 'PlainDateTime', 'PlainYearMonth', 'PlainMonthDay', 'ZonedDateTime', 'Duration']) {
        if (Temporal[cls]) patchMethod(Temporal[cls].prototype, 'toLocaleString', (orig, self, a) => apply(orig, self, fixLoc(a, 0)));
      }
      if (Temporal.Instant) patchMethod(Temporal.Instant.prototype, 'toLocaleString', (orig, self, a) => apply(orig, self, fixTz(fixLoc(a, 0), 1)));
    }

    /* --- strefa czasowa: pełna emulacja czasu lokalnego w strefie TZ --- */
    if (TZ) {
      const OrigDate = w.Date;
      const getTime = DP.getTime, setTime = DP.setTime;
      const dateUTC = OrigDate.UTC, origParse = OrigDate.parse;
      const sysOffset = DP.getTimezoneOffset;
      const mfloor = Math.floor;
      const M = 60000, DAY = 86400000;
      const partsFmt = new OrigDTF('en-US', {
        timeZone: TZ, hourCycle: 'h23', era: 'short',
        year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
      });
      const nameFmt = new OrigDTF(uiLocale, { timeZone: TZ, timeZoneName: 'long' });
      const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const U = {};
      for (const k of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) {
        U['get' + k] = DP['getUTC' + k];
        if (k !== 'Day') U['set' + k] = DP['setUTC' + k];
      }

      // przesunięcie strefy TZ (minuty na wschód od UTC) dla chwili t; pamięć podręczna co 15 min
      const offCache = new w.Map();
      const mapGet = w.Map.prototype.get, mapSet = w.Map.prototype.set, mapClear = w.Map.prototype.clear;
      let cacheSize = 0;
      const off = (t) => {
        const key = mfloor(t / 900000);
        let o = apply(mapGet, offCache, [key]);
        if (o !== undefined) return o;
        const arr = apply(ftp, partsFmt, [t]);
        const p = {};
        for (let i = 0; i < arr.length; i++) p[arr[i].type] = arr[i].value;
        let year = +p.year;
        if (p.era && p.era !== 'AD' && p.era !== 'A') year = 1 - year;
        const tmp = new OrigDate(0);
        apply(U.setFullYear, tmp, [year, +p.month - 1, +p.day]);
        apply(U.setHours, tmp, [+p.hour, +p.minute, +p.second, 0]);
        const tt = t - (((t % 1000) + 1000) % 1000);
        o = (apply(getTime, tmp, []) - tt) / M;   // bez zaokrąglania: historyczne strefy mają przesunięcia z sekundami
        if (cacheSize > 4000) { apply(mapClear, offCache, []); cacheSize = 0; }
        apply(mapSet, offCache, [key, o]); cacheSize++;
        return o;
      };
      const safeOff = (t) => { try { return off(t); } catch (e) { return 0; } };

      // UTC -> „czas ścienny” w TZ (ms liczone tak, jakby to było UTC)
      const toWall = (t) => t + safeOff(t) * M;
      // „czas ścienny” w TZ -> UTC (zgodnie ze specyfikacją: przy powtórzonej godzinie wcześniejsza
      // chwila, przy nieistniejącej – przesunięcie sprzed zmiany czasu)
      const fromWall = (lt) => {
        if (lt !== lt || lt > 8.64e15 + DAY || lt < -8.64e15 - DAY) return NaN;
        const oP = safeOff(lt - DAY), oN = safeOff(lt + DAY);
        const tP = lt - oP * M;
        if (oP === oN) return tP;
        if (safeOff(tP) === oP) return tP;
        const tN = lt - oN * M;
        if (safeOff(tN) === oN) return tN;
        return tP;
      };
      const wallDate = (self) => {           // rzuca TypeError, jeśli this nie jest datą
        const t = apply(getTime, self, []);
        return t !== t ? null : new OrigDate(toWall(t));
      };

      /* gettery */
      for (const k of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds']) {
        const g = U['get' + k];
        patchMethod(DP, 'get' + k, (orig, self) => { const d = wallDate(self); return d ? apply(g, d, []) : NaN; });
      }
      patchMethod(DP, 'getYear', (orig, self) => { const d = wallDate(self); return d ? apply(U.getFullYear, d, []) - 1900 : NaN; });
      patchMethod(DP, 'getTimezoneOffset', (orig, self) => {
        const t = apply(getTime, self, []);
        if (t !== t) return NaN;
        const o = safeOff(t);
        return o === 0 ? 0 : -o;
      });

      /* settery */
      for (const k of ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) {
        const s = U['set' + k];
        patchMethod(DP, 'set' + k, (orig, self, a) => {
          const t = apply(getTime, self, []);
          let d;
          if (t !== t) {
            if (k !== 'FullYear') return apply(orig, self, a);   // natywnie: zwraca NaN po przeliczeniu argumentów
            d = new OrigDate(0);
          } else {
            d = new OrigDate(toWall(t));
          }
          const lt = apply(s, d, a);
          return apply(setTime, self, [fromWall(lt)]);
        });
      }

      /* formatowanie */
      const tzName = (t) => {
        try {
          const arr = apply(ftp, nameFmt, [t]);
          for (let i = 0; i < arr.length; i++) if (arr[i].type === 'timeZoneName') return arr[i].value;
        } catch (e) { /* ignore */ }
        return TZ;
      };
      const pad = (n, l) => { let s = '' + (n < 0 ? -n : n); while (s.length < (l || 2)) s = '0' + s; return (n < 0 ? '-' : '') + s; };
      const gmt = (o) => { const a = mfloor(o < 0 ? -o : o); return 'GMT' + (o < 0 ? '-' : '+') + pad(mfloor(a / 60)) + pad(a % 60); };
      const datePart = (d) => DAYS[apply(U.getDay, d, [])] + ' ' + MON[apply(U.getMonth, d, [])] + ' ' +
        pad(apply(U.getDate, d, [])) + ' ' + pad(apply(U.getFullYear, d, []), 4);
      const timePart = (d, t) => pad(apply(U.getHours, d, [])) + ':' + pad(apply(U.getMinutes, d, [])) + ':' +
        pad(apply(U.getSeconds, d, [])) + ' ' + gmt(safeOff(t)) + ' (' + tzName(t) + ')';

      const fakeToString = patchMethod(DP, 'toString', (orig, self) => {
        const d = wallDate(self);
        return d ? datePart(d) + ' ' + timePart(d, apply(getTime, self, [])) : 'Invalid Date';
      });
      patchMethod(DP, 'toDateString', (orig, self) => { const d = wallDate(self); return d ? datePart(d) : 'Invalid Date'; });
      patchMethod(DP, 'toTimeString', (orig, self) => {
        const d = wallDate(self);
        return d ? timePart(d, apply(getTime, self, [])) : 'Invalid Date';
      });

      /* parsowanie: napisy bez podanej strefy są czasem lokalnym */
      const RE_DATE_ONLY = /^\s*[+-]?\d{4,6}(?:-\d{2}(?:-\d{2})?)?\s*$/;
      const RE_ZONED = /(?:\d:\d{2}(?::\d{2}(?:[.,]\d+)?)?\s*(?:Z|[+-]\d{2}(?::?\d{2})?)|\b(?:GMT|UTC|UT|Z)(?:[+-]\d{1,2}(?::?\d{2})?)?|\b[ECMP][SD]T)\s*(?:\([^)]*\))?\s*$/i;
      const reTest = w.RegExp.prototype.test;
      const parseStr = (str) => {
        const t = origParse(str);
        if (t !== t) return t;
        if (apply(reTest, RE_DATE_ONLY, [str]) || apply(reTest, RE_ZONED, [str])) return t;
        // Czas ścienny odczytujemy niezależnie od strefy systemowej: ten sam napis parsowany jako UTC.
        let wall = origParse(str + 'Z');
        if (wall !== wall) wall = origParse(str + ' UTC');
        // ostateczność: natywny wynik (liczony w strefie systemowej) przeliczony na czas ścienny
        if (wall !== wall) wall = t - apply(sysOffset, new OrigDate(t), []) * M;
        return fromWall(wall);
      };
      patchMethod(OrigDate, 'parse', (orig, self, a) => {
        const s = a[0];
        if (typeof s !== 'string') return apply(orig, self, a);
        return parseStr(s);
      });

      /* konstruktor */
      replaceCtor(w, 'Date', {
        apply() { return apply(fakeToString, new OrigDate(), []); },
        construct(t, args, nt) {
          if (args.length >= 2) return construct(t, [fromWall(apply(dateUTC, undefined, args))], nt);
          if (args.length === 1 && typeof args[0] === 'string') return construct(t, [parseStr(args[0])], nt);
          return construct(t, args, nt);
        }
      });

      if (Temporal && Temporal.Now) {
        patchMethod(Temporal.Now, 'timeZoneId', () => TZ);
        for (const m of ['zonedDateTimeISO', 'plainDateTimeISO', 'plainDateISO', 'plainTimeISO']) {
          patchMethod(Temporal.Now, m, (orig, self, a) => { if (a[0] === undefined) a[0] = TZ; return apply(orig, self, a); });
        }
      }
    }

    /* --- ramki tworzone skryptem (about:blank) – content scripty nie trafiają tam na document_start --- */
    const tryChild = (cw) => { try { if (cw && cw !== w) patchWindow(cw, cfg); } catch (e) { /* cross-origin */ } };
    for (const C of [w.HTMLIFrameElement, w.HTMLFrameElement, w.HTMLObjectElement, w.HTMLEmbedElement]) {
      if (!C) continue;
      patchGetter(C.prototype, 'contentWindow', function (orig) { const r = apply(orig, this, []); if (r) tryChild(r); return r; });
      patchGetter(C.prototype, 'contentDocument', function (orig) {
        const r = apply(orig, this, []);
        if (r) { try { tryChild(r.defaultView); } catch (e) { /* ignore */ } }
        return r;
      });
    }
    return true;
  }

  /* --- odbiór konfiguracji --- */
  let done = false;
  function onCfg(ev) {
    if (done) return;
    let cfg;
    try { cfg = jsonParse(ev.detail); } catch (e) { return; }
    if (!cfg || !cfg.enabled) return;
    done = true;
    removeEL(EV_CFG, onCfg, true);
    let res = 'ok:' + method;
    try { if (!patchWindow(top, cfg)) res = 'empty'; } catch (e) { res = 'error:' + (e && e.message || e); }
    dispatch(new CE(EV_ACK, { detail: res }));
  }
  addEL(EV_CFG, onCfg, true);
  dispatch(new CE(EV_REQ));
}

/* Uruchomienie. Jeśli Firefox zignorował "world": "MAIN" (skrypt działa w świecie ISOLATED,
 * gdzie istnieje browser.* i window.wrappedJSObject), wstrzykujemy ten sam kod do strony
 * elementem <script>. */
(function ilsBoot() {
  const isolated = typeof browser !== 'undefined' && !!(browser && browser.runtime) &&
                   typeof window.wrappedJSObject !== 'undefined';
  if (!isolated) { ilsMain('main'); return; }
  try {
    const s = document.createElement('script');
    s.textContent = '(' + ilsMain.toString() + ')("script")';
    (document.head || document.documentElement).appendChild(s);
    s.remove();
  } catch (e) { /* bridge.js zgłosi brak odpowiedzi */ }
})();
