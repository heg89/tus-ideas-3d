"""Run after npm run build with Python Playwright and Chromium."""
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
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        dialogs = []
        cancel = False
        def respond(d):
            dialogs.append(d.message)
            if cancel:
                d.dismiss()
            elif d.type == 'prompt':
                d.accept('2')
            else:
                d.accept()
        p.on('dialog', respond)
        url = 'https://example.test/tus-ideas-3d/'
        p.route(url, lambda r: r.fulfill(body=html, content_type='text/html'))
        p.goto(url)

        def nav(key):
            if key in ('inventory', 'catalog', 'clients'):
                assert p.locator('#nav-extras').is_hidden()
                p.get_by_role('button', name='Agregados').click()
                assert p.locator('#nav-extras button').count() == 3
            p.click('[data-view='+key+']')
            assert p.locator('#nav-extras').is_hidden()

        def click(label):
            p.get_by_role('button', name=label, exact=True).first.click()

        for tab in 'calculator clients catalog budgets inventory orders settings'.split():
            nav(tab)
            assert p.locator('#'+tab).is_visible()
        assert p.locator('.budget-line').count()==0
        nav('clients')
        p.fill('#aClient', 'Prueba')
        click('Guardar y usar en presupuesto')
        nav('calculator')
        for key, val in dict(cName='Vaso', cQty='2', cGrams='70', cHours='2', cExtras='1000').items():
            p.fill('#'+key, val)
        click('Calcular costo')
        p.locator('#calcResult button').first.click()
        p.fill('.mat-name', 'Azul')
        click('Guardar en catálogo')
        click('＋ Agregar artículo')
        p.locator('.line-name').last.fill('Llavero')
        p.locator('.line-price').last.fill('2000')
        p.fill('#bDate', '2025-03-17')
        estimate = p.locator('#budgetConsumption').text_content()
        click('Guardar presupuesto')
        assert p.locator('#budgetHistory details > div').first.text_content() == estimate
        assert p.locator('.budget-line').count()==0
        click('Editar presupuesto')
        assert p.locator('#bDate').is_editable() is False
        assert 'Llavero' in p.locator('#missingHours').inner_text()
        assert p.locator('#budgetConsumption').text_content() == estimate
        click('Guardar cambios')
        p.locator('#cancelQuote').wait_for(state='hidden')
        assert p.locator('.quoteEntry').count()==1
        for label in ['PDF', 'Generar recibo X']:
            with p.expect_download() as out:
                click(label)
            assert out.value.path().read_bytes().startswith(b'%PDF')
        p.reload()
        nav('budgets')
        assert p.locator('#budgetHistory details > div').first.text_content() == estimate
        assert 'Prueba' in p.locator('#budgetHistory').inner_text()
        nav('settings')
        assert 'Google Drive' not in p.locator('#settings').inner_text()
        assert not p.locator('#oauth, #driveAccess, #driveHint').count()
        with p.expect_download() as backup:
            click('Exportar copia de seguridad')
        obj = json.loads(backup.value.path().read_text())
        assert obj['budgets'][0]['client'] == 'Prueba'
        obj['budgets'][0]['client'] = 'Restaurado'
        p.set_input_files('#importFile', dict(name='copia.json', mimeType='application/json',
                                             buffer=json.dumps(obj).encode()))
        nav('budgets')
        p.locator('#budgetHistory', has_text='Restaurado').wait_for()
        click('Confirmar pedido')
        click('Abrir seguimiento')
        assert p.locator('.item-name').count()==2
        assert p.locator('.paystrip').count()==1
        p.click('.order-payment summary')
        p.fill('input[name=cash]','100.25')
        p.fill('input[name=transfer]','200')
        click('Guardar cobro')
        assert 'Señado' in p.locator('.paystrip').inner_text()
        click('Editar pedido')
        assert p.input_value('#bDate')=='2025-03-17'
        p.locator('.line-toggle').first.click()
        p.locator('.line-qty').first.fill('3')
        p.locator('.quote-hours').last.fill('1')
        assert p.locator('#missingHours').is_hidden()
        click('Guardar cambios')
        p.locator('#orders').wait_for()
        assert p.locator('#orderList > .item').count()==1
        p.click('.order-payment summary')
        assert p.input_value('input[name=cash]')=='100.25'
        p.fill('input[name=transfer]','99999999')
        assert p.locator('.order-payment button[type=submit]').is_disabled()
        p.fill('input[name=transfer]','200')
        total=float(p.locator('input[name=cash]').get_attribute('max'))
        for due in [1, 0.01]:
            p.fill('input[name=transfer]',f'{total-100.25-due:.2f}')
            badge=p.locator('output .order-due')
            assert badge.inner_text().startswith('Resta')
            assert badge.evaluate('e=>getComputedStyle(e).backgroundColor')=='rgba(255, 94, 94, 0.1)'
            assert badge.evaluate('e=>getComputedStyle(e).color')=='rgb(255, 146, 146)'
            assert badge.evaluate('e=>getComputedStyle(e).borderTopColor')=='rgb(255, 170, 170)'
            assert badge.bounding_box()['height']<32
        click('Completar por transferencia')
        assert p.locator('output .order-due.cleared').count()==1
        click('Guardar cobro')
        assert 'Pagado' in p.locator('.paystrip').inner_text()
        assert p.locator('.paystrip > .order-due.cleared').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgba(64, 210, 138, 0.1)'
        assert p.locator('.paystrip > .order-due.cleared').evaluate('e=>getComputedStyle(e).borderTopColor')=='rgb(151, 233, 190)'
        assert p.locator('#orderList > .prepaid').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgba(34, 197, 113, 0.19)'
        def amounts(section):
            chips = p.locator(section+' .amountChip')
            assert chips.locator('span').all_text_contents()==['Gastos','Ahorro','Ganancia']
            return chips.locator('strong').all_text_contents()
        saved = amounts('#budgetHistory')
        for selector in ['#budgetHistory details', '#orderList details:not(.order-payment)']:
            detail = p.locator(selector).first
            assert 'Desgaste de impresoras' in detail.text_content()
            assert 'Margen de error' in detail.text_content()
            assert detail.locator('b').last.text_content() == saved[0]
        assert 'Pendiente' not in saved and amounts('#orderList') == saved
        files = {}
        sections = dict(clients='clients', catalog='models', inventory='stock',
                        budgets='budgets', orders='orders', settings='settings')
        for tab, key in sections.items():
            nav(tab)
            with p.expect_download() as part:
                p.locator('#'+tab+' .section-transfer button').last.click()
            files[key] = part.value.path().read_bytes()
            assert json.loads(files[key])['records'], key
        assert 'Etapas opcionales' not in p.locator('#orderList').inner_text()
        nav('budgets')
        p.locator('#budgetHistory .danger').first.click()
        p.reload()
        nav('orders')
        assert amounts('#orderList') == saved
        code = obj['budgets'][0]['number']
        for label in ['PDF cotización', 'Recibo X']:
            with p.expect_download() as doc:
                click(label)
            assert doc.value.suggested_filename.endswith(code + '.pdf')
            assert doc.value.path().read_bytes().startswith(b'%PDF')
        def snapshot():
            nav('settings')
            with p.expect_download() as backup:
                click('Exportar copia de seguridad')
            return json.loads(backup.value.path().read_text())
        sample = snapshot()
        sample['orders'][0].pop('breakdown')
        sample['stock'][0]['qty'] = 50
        other = dict(sample['orders'][0], id='other', budgetId='otherBudget', number='OTHER123')
        sample['orders'].append(other)
        sample['stock'][0]['reserved'] = 420
        p.set_input_files('#importFile', dict(name='test.json', mimeType='application/json',
                                             buffer=json.dumps(sample).encode()))
        nav('orders')
        assert p.locator('#orderList .quoteAmounts').count()==2
        assert p.locator('#orderList .quoteAmounts').first.locator('strong').all_text_contents()==saved
        cancel = True
        click('Cerrar pedido')
        assert 'Ignorar el faltante' in dialogs[-1]
        assert p.locator('#orderList .closed').count()==0
        cancel = False
        click('Cerrar pedido')
        p.reload()
        nav('orders')
        assert amounts('#orderList .closed') == saved
        closed = snapshot()
        assert closed['stock'][0]['qty']==0 and closed['stock'][0]['reserved']==210
        assert closed['orders'][0]['status']=='Terminado'
        assert closed['orders'][0]['payment']==sample['orders'][0]['payment']
        assert closed['orders'][0]['needs'][0]['deducted']==50
        nav('orders')
        click('Eliminar pedido')
        restored_stock = snapshot()['stock'][0]
        assert restored_stock['qty']==50 and restored_stock['reserved']==210
        source = p
        p = browser.new_page(viewport={'width':390,'height':844})
        p.set_default_timeout(3500)
        p.route(url, lambda r: r.fulfill(body=html, content_type='text/html'))
        p.on('pageerror',lambda e:errors.append(str(e)))
        messages=[]
        def accept(dialog):
            messages.append(dialog.message)
            dialog.accept()
        p.on('dialog',accept)
        p.goto(url)
        nav('clients')
        clickfile=lambda key,payload:p.set_input_files('#transfer-'+key,dict(name='datos.json',mimeType='application/json',buffer=payload))
        clickfile('clients',files['models'])
        p.wait_for_timeout(100)
        assert any('no corresponde' in m for m in messages),messages
        p.fill('#aClient','Local')
        click('Guardar cliente')
        for tab,key in list(sections.items())+[('orders','orders')]:
            nav(tab)
            clickfile(key,files[key])
            try:
                p.locator('#'+tab+' .section-transfer').get_by_text('Importación completada.').wait_for()
            except Exception:
                print(tab,messages,errors)
                raise
            p.reload()
        nav('settings')
        with p.expect_download() as saved:
            click('Exportar copia de seguridad')
        restored = json.loads(saved.value.path().read_text())
        assert len(restored['clients'])==2
        assert len(restored['orders'])==len(restored['budgets'])==len(restored['models'])==1
        assert restored['orders'][0]['number']==restored['budgets'][0]['number']==code
        assert restored['orders'][0]['lines'][0]['qty']==restored['budgets'][0]['lines'][0]['qty']==3
        assert next(s for s in restored['stock'] if s['name']=='Azul')['reserved']==210
        payment=restored['orders'][0]['payment']
        assert payment['cash']==10025 and payment['transfer']>20000
        assert restored['budgets'][0]['status']=='Pedido confirmado'
        p.set_viewport_size({'width':390,'height':844})
        for tab in 'home calculator catalog orders clients inventory settings budgets'.split():
            nav(tab)
            print(tab,p.evaluate('document.documentElement.scrollWidth'))
        nav('inventory')
        for color, brand in [('Negro','Zeta'), ('Rojo','Alfa'), ('Blanco','alfa')]:
            p.click('#newStock summary')
            p.fill('#sName',color)
            p.fill('#sBrand',brand)
            p.fill('#sQty','1')
            p.click('#newStock button')
        assert not p.locator('#inventory details[open]').count()
        p.click('#stockTable > .stock-group:first-child > summary')
        brands = p.locator('.stock-brand > summary:visible')
        assert brands.all_text_contents() == ['Alfa · 2','Zeta · 1','Sin marca · 1'], brands.all_text_contents()
        brands.first.click()
        assert p.locator('.stock-brand div.item:visible').count()==2
        assert p.locator('.stock-brand div.item:visible b').first.inner_text().startswith('Blanco')
        assert p.evaluate('document.documentElement.scrollWidth') <= 390
        p.fill('.stock-brand input[name=rate]:visible','32100')
        click('Aplicar a toda la marca')
        assert not p.locator('#inventory details[open]').count()
        p.click('#newStock summary')
        p.fill('#sName','Verde')
        p.fill('#sBrand','ALFA')
        assert p.input_value('#sKg')=='32100'
        p.fill('#sQty','1')
        p.click('#newStock button')
        p.reload()
        nav('inventory')
        p.click('#stockTable > .stock-group:first-child > summary')
        brands.first.click()
        cards = p.locator('.stock-brand[open] .stock-card')
        assert not cards.locator('input[name=brand],input[name=kgPrice]').count()
        assert all('/kg' not in heading for heading in cards.locator('.stock-heading').all_text_contents())
        cards.first.locator('summary').click()
        cards.first.locator('input[name=count]').fill('4')
        cards.first.get_by_text('Guardar cambios').click()
        nav('settings')
        with p.expect_download() as saved:
            click('Exportar copia de seguridad')
        stock = json.loads(saved.value.path().read_text())['stock']
        alfa = [s for s in stock if (s.get('brand') or '').lower()=='alfa']
        assert len(alfa)==3 and all(s['kgPrice']==32100 for s in alfa)
        assert next(s for s in alfa if s['base']=='Blanco')['qty']==4000
        assert all(s.get('kgPrice')!=32100 for s in stock if s not in alfa)
        nav('inventory')
        p.click('#stockTable > .stock-group:first-child > summary')
        brands.first.click()
        for width in [390, 1366]:
            p.set_viewport_size({'width':width,'height':900})
            assert cards.count()==3
            assert cards.evaluate_all('els=>els.every((e,i)=>parseFloat(getComputedStyle(e).borderRadius)>0 && (!i || e.getBoundingClientRect().top>els[i-1].getBoundingClientRect().bottom))')
            assert p.evaluate('document.documentElement.scrollWidth') <= width
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    test_app()
