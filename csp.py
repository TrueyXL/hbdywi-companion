#!/usr/bin/env python3
"""Run after editing public/index.html: writes CSP + referrer meta tags."""
import re, pathlib
csp = ("default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://script.google.com https://script.googleusercontent.com https://*.supabase.co wss://*.supabase.co; "
       "manifest-src 'self'; worker-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-src 'none'; upgrade-insecure-requests")
tags = '<meta http-equiv="Content-Security-Policy" content="%s">\n<meta name="referrer" content="strict-origin-when-cross-origin">' % csp
for p in [pathlib.Path(__file__).with_name('public') / n for n in ('index.html', 'install.html')]:
  s = p.read_text()
  s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n<meta name="referrer"[^>]*>\n?', '', s)
  s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + tags, 1)
  p.write_text(s); print('CSP written', p.name)
