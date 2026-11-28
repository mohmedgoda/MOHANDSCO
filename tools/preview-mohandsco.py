"""Presentation-only localhost preview. Upstream executable content is quarantined, not run."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,unquote
import re
ROOT=Path(__file__).resolve().parents[1]
class Preview(SimpleHTTPRequestHandler):
 extensions_map=dict(SimpleHTTPRequestHandler.extensions_map,**{'.woff':'font/woff'})
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT),**kw)
 def log_message(self,*a):pass
 def do_GET(self):
  path=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
  p=(ROOT/path).resolve()
  if not p.is_relative_to(ROOT) or '.git' in p.parts or p.suffix.lower() in {'.bin','.elf','.exe','.dll','.manifest'} or (p.suffix=='.js' and path not in {'mohandsco/device.js','mohandsco/identity.js','mohandsco/landing.js'}):self.send_error(403,'Preview quarantines engine resources');return
  if p.suffix.lower()!='.html':return super().do_GET()
  if not p.is_file():self.send_error(404);return
  source=p.read_text(encoding='utf-8')
  if path!='index.html':
   source=re.sub(r'<script\b[^>]*>[\s\S]*?</script\s*>','',source,flags=re.I)
   source=re.sub(r'\s+on\w+\s*=\s*(?:"[^"]*"|\x27[^\x27]*\x27|[^\s>]+)','',source,flags=re.I)
   source=re.sub(r'\s+manifest\s*=\s*(?:"[^"]*"|\x27[^\x27]*\x27|[^\s>]+)','',source,flags=re.I)
   source=source.replace('</head>','<script defer src="/mohandsco/device.js"></script><script defer src="/mohandsco/identity.js"></script></head>')
  source=source.replace('</body>','<p style="position:relative;text-align:center;color:#84eaff;background:#071329;padding:8px;font:14px Tahoma">معاينة الهوية فقط — سكربتات المصدر ومحركه غير مُشغّلة هنا.</p></body>')
  data=source.encode('utf-8');self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-MOHANDSCO-Preview','presentation-only; original execution quarantined');self.end_headers();self.wfile.write(data)
if __name__=='__main__':
 s=ThreadingHTTPServer(('127.0.0.1',8149),Preview);print('Presentation-only preview http://127.0.0.1:8149/index.html ; upstream engine execution disabled',flush=True)
 try:s.serve_forever()
 except KeyboardInterrupt:pass
 finally:s.server_close()
