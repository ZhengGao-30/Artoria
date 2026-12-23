"""Shared by the scripts in this folder: a server for the site under /Artoria/, as on GitHub Pages, and one hidden browser."""
import contextlib
import functools
import http.server
import os
import sys
import threading

import psutil
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT = os.environ.get('OUT') or os.path.join(ROOT, 'work', 'out')  # pictures of a check; not part of the site
KNIGHTS = ['claude', 'gemini', 'grok', 'deepseek', 'kimi', 'gpt']
STOPS = ['top', 'say', *KNIGHTS, 'app', 'team', 'accounts', 'phone', 'get', 'foot']


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2'}

    def send_head(self):
        if not self.path.startswith('/Artoria/') or '/work/' in self.path:
            self.send_error(404)
            return None
        self.path = self.path[len('/Artoria'):]
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *_):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses connections when a page asks for all its pictures at once

    def handle_error(self, request, client_address):
        pass  # the browser hung up, for example when a page was closed in the middle of a picture


def serve(port=0):
    server = Server(('127.0.0.1', port), functools.partial(Handler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_port}/Artoria/'


@contextlib.contextmanager
def browser(low=False):
    """One hidden Chrome. Its processes are closed at the end, whatever happened."""
    os.makedirs(OUT, exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8')
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_low_power_gpu' if low else '--force_high_performance_gpu'])
        b.site = serve()
        try:
            yield b
        finally:
            sys.stdout.flush()
            for q in psutil.Process().children(recursive=True):
                with contextlib.suppress(Exception):
                    q.kill()
            if sys.exc_info()[0] is None:
                os._exit(0)
            import traceback
            traceback.print_exc()
            os._exit(1)


def open_page(b, lang, size, still=False, dpr=None, hash='', wait=True, query=''):
    """A new page of one language at WxH. pg.problems collects script errors, warnings and files that did not load."""
    w, h = map(int, size.split('x'))
    phone = w < 800
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr or (2 if phone else 1), is_mobile=phone, has_touch=phone)
    pg = c.new_page()
    pg.set_default_timeout(15000)
    bad = pg.problems = []
    pg.on('console', lambda m: bad.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: bad.append(f'script: {e}'))
    pg.on('requestfailed', lambda r: bad.append(f'failed: {r.url}') if 'ERR_ABORTED' not in str(r.failure) else None)
    pg.on('response', lambda r: bad.append(f'{r.status}: {r.url}') if r.status >= 400 else None)
    pg.goto(b.site + ('en/' if lang == 'en' else '') + ('?still' if still else '?fix') + query + (f'#{hash}' if hash else ''))
    if still:
        pg.wait_for_timeout(300)
    else:
        try:
            pg.wait_for_function("document.documentElement.classList.contains('ready')")
        except Exception:
            print('the table did not start:', pg.evaluate("[document.documentElement.className,document.visibilityState,performance.getEntriesByType('resource').filter(r=>!r.responseEnd||r.duration>2000).map(r=>r.name.split('/').pop()+' '+(r.duration|0)).join(),performance.getEntriesByType('resource').length,performance.now()|0].join(' | ')"), bad)
            raise
        if wait:
            pg.wait_for_function("__t.t3.boards[__t.t3.boardKind]&&__t.t3.clones?.length===4&&__t.S.intro>=1")
    return pg


JUMP = """name=>{if(name==='foot'){scrollTo({top:document.body.scrollHeight,behavior:'instant'});return}const live=document.documentElement.classList.contains('live'),k=['claude','gemini','grok','deepseek','kimi','gpt'].indexOf(name),app=name==='team'?'app':name;
  const s=document.getElementById(k>=0&&live?'knights':app),r=s.offsetHeight-innerHeight,top=s.getBoundingClientRect().top+scrollY;
  scrollTo({top:top+(live?(k>=0?r*(k+.5)/6:name==='top'?0:r*.35):0),behavior:'instant'});
  const turned=document.getElementById('app').classList.contains('turned'); if((name==='team')!==turned&&(name==='team'||name==='app'))document.getElementById('turn').click();
  if(live){const t=__t;t.read();t.S.T=t.tgt.T;t.S.vT=0;t.S.ang=t.tgt.ang;t.S.vAng=0;t.S.intro=1;for(const q of t.t3.all()){q.pitch=q.vp=q.roll=q.vr=q.twist=q.vt=q.bow=q.run=0;q.landed=true;if('turn' in q){q.turn=q.turnTo;q.vturn=0}}
    for(let j=0;j<80;j++)t.t3.step(1/60);t.draw();for(const q of t.t3.all()){q.pitch=q.vp=0;q.landed=true}t.draw();t.wake()}}"""


def jump(pg, name, ms=900):
    """Go to a stop with every spring at rest. `team` is the back of the board."""
    pg.evaluate(JUMP, name)
    pg.wait_for_timeout(ms)


def picture(pg, name, quality=88):
    path = os.path.join(OUT, name + '.jpg')
    pg.screenshot(path=path, type='jpeg', quality=quality)
    return path
