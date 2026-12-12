"""Run after npm run build with Python Playwright and Chromium. Google is mocked."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def test_app():
    html = (Path(__file__).resolve().parents[1] / 'dist/index.html').read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
        p = browser.new_page()
        p.set_default_timeout(4500)
        errors, versions, snapshots = [], [], {}
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('dialog', lambda d: d.accept())
        url = 'https://example.test/tus-ideas-3d/'
        p.route(url, lambda r: r.fulfill(body=html, content_type='text/html'))
        p.route('https://accounts.google.com/gsi/client', lambda r: r.fulfill(
            content_type='application/javascript',
            body="window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'test'})})}}}"))

        def drive(route):
            req = route.request
            if req.method == 'POST':
                assert 'multipart/related' in req.headers['content-type']
                obj = json.loads(req.post_data.split('\r\n\r\n')[-1].split('\r\n--')[0])
                key = str(len(versions)+1)
                snapshots[key] = obj
                versions.insert(0, dict(id=key, size=100, createdTime='2026-12-01T12:00:00Z'))
                route.fulfill(json={'id': key})
            elif 'alt=media' in req.url:
                route.fulfill(json=snapshots[req.url.split('?')[0].split('/')[-1]])
            else:
                route.fulfill(json={'files': versions})

        p.route('https://www.googleapis.com/**', drive)
        p.goto(url)

        def nav(key):
            p.click('[data-view='+key+']')

        def click(label):
            p.get_by_role('button', name=label, exact=True).first.click()

        for tab in 'calculator clients catalog budgets inventory orders settings'.split():
            nav(tab)
            assert p.locator('#'+tab).is_visible()
        nav('clients')
        p.fill('#aClient', 'Prueba')
        click('Guardar y usar en presupuesto')
        nav('calculator')
        for key, val in dict(cName='Vaso', cQty='2', cGrams='70', cHours='2', cExtras='1000').items():
            p.fill('#'+key, val)
        click('Calcular costo')
        p.locator('#calcResult button').first.click()
        p.fill('.mat-name', 'Azul')
        click('Guardar presupuesto')
        for label in ['PDF', 'Generar recibo X']:
            with p.expect_download() as out:
                click(label)
            assert out.value.path().read_bytes().startswith(b'%PDF')
        p.reload()
        nav('budgets')
        assert 'Prueba' in p.locator('#budgetHistory').inner_text()
        nav('settings')
        p.locator('summary', has_text='Google Drive').click()
        p.fill('#oauth','123-test.apps.googleusercontent.com')
        click('Preparar conexión')
        click('Conectar con Google')
        click('Subir versión local')
        p.get_by_text('Versión guardada en Drive.').wait_for()
        assert snapshots['1']['budgets'][0]['client']=='Prueba'
        snapshots['1']['budgets'][0]['client']='Restaurado'
        click('Restaurar')
        nav('budgets')
        p.locator('#budgetHistory',has_text='Restaurado').wait_for()
        p.set_viewport_size({'width':390,'height':844})
        for tab in 'home calculator catalog orders clients inventory settings budgets'.split():
            nav(tab)
            print(tab,p.evaluate('document.documentElement.scrollWidth'))
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    test_app()
