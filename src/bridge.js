'use strict';
/* Skrypt w świecie ISOLATED. Dostaje konfigurację synchronicznie (__ILS_CFG, wstrzykiwane
 * przez contentScripts.register) i przekazuje ją do page.js (świat MAIN) przez zdarzenia.
 * Kolejność uruchomienia obu skryptów nie ma znaczenia – każdy „woła” drugiego. */
(() => {
  /* global __ILS_CFG */
  const cfg = (typeof __ILS_CFG !== 'undefined') ? __ILS_CFG : null;
  if (!cfg || !cfg.enabled) return;

  // Wyjątki (np. ramki weryfikacji anty-botowej): niczego nie podmieniamy.
  // Ramki about:blank / srcdoc nie mają własnego hosta – bierzemy host strony, która je utworzyła.
  const host = (() => {
    if (location.hostname) return location.hostname;
    try { const o = window.origin; if (o && o !== 'null') return new URL(o).hostname; } catch (e) { /* ignore */ }
    try {
      let w = window;
      while (w !== w.parent) { w = w.parent; if (w.location.hostname) return w.location.hostname; }
    } catch (e) { /* ramka z innej domeny */ }
    return '';
  })();
  if (host && Array.isArray(cfg.exclude) && cfg.exclude.some(h => host === h || host.endsWith('.' + h))) {
    if (window === window.top) browser.runtime.sendMessage({ type: 'injected', status: 'excluded' }).catch(() => {});
    return;
  }

  const EV_REQ = '__ils_req_5c1e', EV_CFG = '__ils_cfg_5c1e', EV_ACK = '__ils_ack_5c1e';
  const payload = JSON.stringify({ enabled: true, languages: cfg.languages, timezone: cfg.timezone });
  let status = null;

  const send = () => { window.dispatchEvent(new CustomEvent(EV_CFG, { detail: payload })); };
  const onAck = (e) => {
    status = (typeof e.detail === 'string') ? e.detail : 'ok';
    window.removeEventListener(EV_ACK, onAck, true);
    window.removeEventListener(EV_REQ, send, true);
  };
  window.addEventListener(EV_ACK, onAck, true);
  window.addEventListener(EV_REQ, send, true);
  send();

  // Odczyt wartości, które faktycznie widzi strona (przez wrappedJSObject = świat strony).
  const probe = () => {
    try {
      const w = window.wrappedJSObject;
      const ro = w.Intl.DateTimeFormat().resolvedOptions();
      return { lang: String(w.navigator.language), locale: String(ro.locale), tz: String(ro.timeZone) };
    } catch (e) { return null; }
  };

  if (window === window.top) {
    const report = () => {
      browser.runtime.sendMessage({ type: 'injected', status: status || 'noreply', seen: probe() }).catch(() => {});
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', report, { once: true });
    else report();
  }
})();
