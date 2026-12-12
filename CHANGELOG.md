# Changelog

## 1.2.1
- Removed ipapi.co, which now rejects every request (HTTP 403). Nine services remain.
- Popup shows part of the service response when no country is found.
- Response parser also reads `cc` and a nested `location` object.

## 1.2.0
- Interface in 11 languages: English, Polski, Deutsch, Français, Español, Italiano, Português (Brasil), Русский, 日本語, 简体中文, 한국어.

## 1.1.0
- Interface language selector in the popup.
- Per-site switch ("Enabled on this site"), remembered across restarts; covers subdomains.
- New icon.

## 1.0.8
- First public release on addons.mozilla.org (same code as 1.0.7).

## 1.0.7
- Full time zone emulation for the `Date` API (getters, setters, constructor, `Date.parse`, DST transitions).
- Removed speed.cloudflare.com (blocked requests).
- Popup layout for Firefox for Android.

## 1.0.5 – 1.0.6
- Anti-bot verification frames (Cloudflare Turnstile, hCaptcha, reCAPTCHA, Arkose) are left untouched, including `about:blank` frames they create.
- Per-site exclusion from the popup.

## 1.0.3
- Popup checks what the page really sees.
- Fallback injection when the main-world content script is unavailable.
- IP change detection compares each source separately (IPv4/IPv6).

## 1.0.1 – 1.0.2
- More IP services; English/Polish interface; GPL-3.0 license.

## 1.0.0
- Initial version.
