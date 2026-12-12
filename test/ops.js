// Zestaw operacji na Date; wynik jako JSON. Uruchamiany natywnie (TZ=cel) i w emulacji.
module.exports = `(() => {
  const out = [];
  const R = (label, f) => { let v; try { v = f(); } catch (e) { v = 'THROW ' + e.name; } out.push(label + ' => ' + (typeof v === 'number' && v !== v ? 'NaN' : JSON.stringify(v))); };
  const stamps = [0, 1e12, 1794421349932, -1e11, 86400000 * 365.25 * 80, 951782400000];
  // okolice zmian czasu 2026 (USA: 8.03 i 1.11; UE: 29.03 i 25.10; Australia: 5.04 i 4.10)
  for (const base of [Date.UTC(2026,2,8), Date.UTC(2026,10,1), Date.UTC(2026,2,29), Date.UTC(2026,9,25), Date.UTC(2026,3,4), Date.UTC(2026,9,3)])
    for (let h = 0; h < 40; h += 0.5) stamps.push(base + h * 3600000);
  for (const t of stamps) {
    const d = new Date(t);
    R('get ' + t, () => [d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds(), d.getTimezoneOffset(), d.getYear()]);
    R('str ' + t, () => d.toString().replace(/ \\(.*\\)$/, ''));
    R('dstr ' + t, () => d.toDateString());
    R('tstr ' + t, () => d.toTimeString().replace(/ \\(.*\\)$/, ''));
    R('setH ' + t, () => { const x = new Date(t); return [x.setHours(2, 30), x.getTime()]; });
    R('setD ' + t, () => { const x = new Date(t); x.setDate(x.getDate() + 1); return x.getTime(); });
    R('setM ' + t, () => { const x = new Date(t); x.setMonth(13, 31); return x.getTime(); });
    R('setY ' + t, () => { const x = new Date(t); x.setFullYear(2030); return x.getTime(); });
    R('setMin ' + t, () => { const x = new Date(t); x.setMinutes(90, 61, 1500); return x.getTime(); });
    R('setS ' + t, () => { const x = new Date(t); x.setSeconds(-1); return x.getTime(); });
    R('setMs ' + t, () => { const x = new Date(t); x.setMilliseconds(1234); return x.getTime(); });
    R('midnight ' + t, () => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
    R('loc ' + t, () => d.toLocaleString('en-GB') + '|' + d.toLocaleDateString('en-GB') + '|' + d.toLocaleTimeString('en-GB'));
  }
  for (let m = 0; m < 12; m++) for (const h of [0, 1, 2, 2.5, 3, 12, 23])
    R('ctor 2026-' + m + ' ' + h, () => [new Date(2026, m, 1, Math.floor(h), (h % 1) * 60).getTime(), new Date(2026, m, 8, h | 0, 30).getTime(), new Date(2026, m, 29, h | 0).getTime()]);
  R('ctor gap US', () => new Date(2026, 2, 8, 2, 30).getTime());
  R('ctor fold US', () => new Date(2026, 10, 1, 1, 30).getTime());
  R('ctor gap EU', () => new Date(2026, 2, 29, 2, 30).getTime());
  R('ctor fold EU', () => new Date(2026, 9, 25, 2, 30).getTime());
  R('ctor y99', () => new Date(99, 0).getTime());
  R('ctor 7 args', () => new Date(2026, 5, 15, 10, 20, 30, 400).getTime());
  R('ctor NaN', () => new Date(NaN, 1).getTime());
  R('ctor big', () => new Date(275760, 8, 13).getTime());
  R('ctor neg', () => new Date(-1, 0, 1).getTime());
  for (const s of ['2026-11-11', '2026-11-11T10:00', '2026-11-11T10:00:00', '2026-11-11T10:00:00Z', '2026-11-11T10:00:00+02:00', '2026-11-11T10:00:00.123-0700',
                   'Nov 11, 2026', 'Nov 11, 2026 10:00', 'Nov 11 2026 10:00:00 GMT+0100', 'Wed, 11 Nov 2026 14:23:20 GMT', '11/11/2026', '11/11/2026 10:00 PM', '2026-03-08T02:30:00', '2026-11-01T01:30:00',
                   '2026-11', '2026', 'Wed Nov 11 2026 11:22:29 GMT-0700 (Mountain Standard Time)', 'July 4, 2026 12:00 UTC', '2026/07/04 08:00', 'garbage']) {
    R('parse ' + s, () => Date.parse(s));
    R('new ' + s, () => new Date(s).getTime());
  }
  R('typeof Date()', () => typeof Date());
  R('Date() fmt', () => /^[A-Z][a-z]{2} [A-Z][a-z]{2} \\d\\d \\d{4} \\d\\d:\\d\\d:\\d\\d GMT[+-]\\d{4}/.test(Date()));
  R('new Date(Date) ', () => new Date(new Date(5)).getTime());
  R('invalid', () => { const x = new Date(NaN); return [x.getHours(), x.getTimezoneOffset(), x.toString(), x.setHours(1), x.setFullYear(2020), x.getTime()]; });
  R('bad this get', () => Date.prototype.getHours.call({}));
  R('bad this set', () => Date.prototype.setHours.call({}, 1));
  R('bad this str', () => Date.prototype.toString.call({}));
  R('inst', () => [new Date() instanceof Date, Date.prototype.constructor === Date, Date.length, Date.name, typeof Date.now(), Date.UTC(2026, 0)]);
  R('subclass', () => { class X extends Date {} const x = new X(2026, 0, 1, 5); return [x instanceof X, x.getHours(), x.getTime()]; });
  R('native-look', () => [Date.prototype.getHours.toString(), Date.prototype.setHours.length, Date.prototype.setFullYear.length, Date.parse.toString(), Date.toString(), Date.prototype.getHours.name]);
  R('prim', () => { const d = new Date(1e12); return [(d + '').replace(/ \\(.*\\)$/, ''), +d, JSON.stringify(d)]; });
  R('intl', () => [Intl.DateTimeFormat().resolvedOptions().timeZone, new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'long' }).format(new Date(1e12))]);
  return out;
})()`;
