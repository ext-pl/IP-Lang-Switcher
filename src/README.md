# IP Lang Switcher

Firefox extension that makes the language a website sees match the country of your current IP address (for example, when you use a VPN). The browser's own interface language is not changed.

## What it changes
- `Accept-Language` request header (same format Firefox itself uses, e.g. `de,en-US;q=0.7,en;q=0.3`)
- `navigator.language` / `navigator.languages`
- default locale of `Intl.*`, `toLocaleString()`, `localeCompare()`, `toLocaleUpperCase/LowerCase()`
- optionally the time zone, emulated for the whole `Date` API (getters, setters, constructor, parsing, `toString`, `getTimezoneOffset`), the `Intl` default time zone and `Temporal.Now`

## How the country is detected
The extension queries several public IP-geolocation services in parallel (am.i.mullvad.net, ipinfo.io, country.is, ipwho.is, geojs.io, freeipapi.com, Cloudflare trace, ifconfig.co, ip.sb). At least 3 must respond and one country must have at least 2 votes and a clear majority. Every 45 s it checks whether the public IP changed; if so, the detection runs again. A full check also runs every 30 minutes. The country can also be set manually in the popup.

## Exceptions
Nothing is changed inside anti-bot verification frames (Cloudflare Turnstile, hCaptcha, reCAPTCHA, Arkose), because they reject browsers with overridden functions. Any site can also be excluded from the popup.

## Privacy
No data is sent to the developer. The only network requests the extension makes are the requests to the services listed above, which by their nature see your IP address. Results are stored locally (`storage.local`) only.

## Known limitations
- Web Workers keep the real `navigator.language`.
- Script-created `about:blank` frames accessed only through `window[0]`/`frames[0]` are not covered.
- Web Workers also keep the real time zone.
- Pages already open keep old values in JavaScript until reloaded (the header changes immediately).
- `privacy.resistFingerprinting` overrides these values; keep it disabled.

## License
GPL-3.0-or-later. See `LICENSE`.
