"""Offline command centre checks. Run python tests/suite_browser.py with Playwright Chromium."""
from datetime import datetime, timezone
import json
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'out'
ORIGIN = 'https://desk.test'
ACCOUNT = dict(u='fixture', name='Preview', role='viewer', perms={})
NOW = int(datetime.now(timezone.utc).timestamp()) // 3600 * 3600


def intercept(route, member, requests):
    req = route.request
    url = urlsplit(req.url)
    if url.hostname != 'desk.test' or req.method != 'GET':
        return route.abort()
    path = url.path.lstrip('/')
    requests.append(path)
    if path == '':
        return route.fulfill(body='<html data-desk-skin="dark"><head><link rel="stylesheet" href="/assets/mx-site-theme.css">'
            '<script>window.MS_ACCT=' + json.dumps(member) + ';window.mxLook=window.MS_ACCT?{}:null;</script>'
            '<script type="module" src="/assets/aureum-suite.mjs"></script></head><body></body></html>',content_type='text/html')
    if path.startswith('assets/'):
        file = (OUT / path).resolve()
        if OUT in file.parents and file.is_file():
            return route.fulfill(path=str(file),content_type={'mjs':'text/javascript','css':'text/css','svg':'image/svg+xml'}.get(file.suffix[1:],'application/octet-stream'))
    if path == 'md/bars':
        import math
        tf = parse_qs(url.query)['tf'][0]
        step = {'1m':60,'15m':900,'1h':3600,'4h':14400,'1d':86400}[tf]
        closes = [100 + math.sin(i/4) for i in range(501)]
        return route.fulfill(json={'bars':[dict(time=NOW-(500-i)*step,open=a,close=b,high=max(a,b)+.1,low=min(a,b)-.1,volume=i+1)
            for i,(a,b) in enumerate(zip(closes,closes[1:]))]})
    if path == 'cdata/macro/cache.json':
        return route.fulfill(json={'cal':[dict(at=NOW-12000,country='USD',impact='High',actual='2.5%',forecast='2%',title='CPI')]})
    if path == 'cdata/macro/us-economy.json':
        return route.fulfill(path=str(OUT.parent / 'tests/fixtures/us-economy.json'),content_type='application/json')
    return route.fulfill(json={'ok':False})


def check(browser, width, member):
    page = browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce',service_workers='block')
    page.set_default_timeout(7000)
    errors, requests = [], []
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('**/*',lambda route:intercept(route,member,requests))
    page.goto(ORIGIN)
    if not member or member['role']=='public':
        assert page.locator('au-suite').count()==0
        assert not any(k.startswith('cdata') or k.startswith('md/') for k in requests)
        page.close()
        return
    def find(selector):
        return page.locator('au-suite').locator(selector).first
    def click(selector):
        find(selector).click()
    def tool(i):
        click(f'nav [data-act="page:{i}"]')
    def fit():
        assert find('main').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    click('#pill')
    find('#calendarBox [data-at], #calendarBox h2').wait_for()
    fit()
    assert ('cdata/obsidian/home.json' in requests)==(member['role']=='owner')
    tool(1)
    find('#scan select[name=filter]').select_option('z')
    click('#scan button')
    tool(3)
    find('#strength article').wait_for()
    assert find('.network').locator('line').count()>0
    fit()
    tool(4)
    find('#strategy [name=fast]').fill('4')
    find('#strategy [name=slow]').fill('10')
    click('#strategy button')
    click('[data-act=discover]')
    assert 'Allocation test' in find('#challenger').inner_text()
    assert 'Exit' not in find('#paperStage').inner_text()
    find('#paperFrame input').press('End')
    assert 'Exit' in find('#paperStage').inner_text()
    click('[data-act=bookmark]')
    tool(7)
    find('main svg').wait_for()
    click('[data-act="forgetChart:0"]')
    tool(5)
    find('#ledger').fill('utc,symbol,strategy,r,minutes,rule\n2026-01-01T15:00Z,Gold,PrivateTag,1,30,yes\n2026-01-02T15:00Z,Gold,PrivateTag,-1,10,no')
    click('[data-act=import]')
    find('#whatif [name=rule]').select_option('yes')
    click('#whatif button')
    assert '1 of 2' in find('#analysis').inner_text()
    fit()
    tool(9)
    find('[data-act="event:0"]').wait_for()
    assert '0.500 pp' in find('main').inner_text()
    tool(10)
    click('[data-act=demoFunds]')
    assert '15,732.80' in find('#accounts').inner_text()
    tool(11)
    find('main table').wait_for()
    assert '4.31%' in find('main').inner_text()
    tool(12)
    click('[data-act="lesson:0"]')
    click('[data-act="answer:0"]')
    assert 'Correct' in find('main output').inner_text()
    tool(14)
    find('#overlay svg').wait_for()
    fit()
    tool(15)
    find('#fills').fill(find('main pre').inner_text())
    click('#exposure button')
    assert 'Risk budget' in find('#exposureResult').inner_text()
    tool(8)
    click('[data-act="star:1"]')
    find('#dock button').wait_for()
    click('header [data-act=privacy]')
    find('#mask[open]').wait_for()
    click('[data-act=reveal]')
    tool(13)
    with page.expect_download() as d:
        click('[data-act=exportProfile]')
    body = d.value.path().read_text(encoding='utf8')
    assert 'PrivateTag' not in body and 'Paper1' not in body
    assert not errors,errors
    print('Passed',width,member['role'],flush=True)
    page.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch()
        check(browser,1440,None)
        check(browser,390,dict(ACCOUNT,role='public'))
        check(browser,1440,dict(ACCOUNT,role='owner'))
        check(browser,390,ACCOUNT)
        browser.close()
