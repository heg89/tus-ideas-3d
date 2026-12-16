from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for width in [390, 1366]:
        ctx = browser.new_context(viewport={'width': width, 'height': 850})
        page = ctx.new_page()
        page.set_default_timeout(5000)
        page.on("console",lambda m:print(m.text[:150]))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('!!navigator.serviceWorker.controller')
        page.get_by_role('button', name='Agregados').click()
        page.click('[data-view=clients]')
        page.fill('#aClient','Sin conexión')
        page.get_by_role('button',name='Guardar cliente',exact=True).click()
        page.wait_for_function("document.querySelector('.pill').textContent.includes('VERSIÓN')")
        ctx.set_offline(True)
        page.reload()
        page.get_by_role('button', name='Agregados').click()
        page.click('[data-view=clients]')
        page.get_by_text('Sin conexión',exact=True).first.wait_for()
        print('Offline OK',width)
        ctx.close()
    browser.close()
server.shutdown()
