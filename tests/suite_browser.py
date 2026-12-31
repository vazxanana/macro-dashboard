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
    if path=='welcome/earth.json':return route.fulfill(path=str(OUT/path),content_type='application/json')
    if path.startswith('assets/'):
        file = (OUT / path).resolve()
        if OUT in file.parents and file.is_file():
            return route.fulfill(path=str(file),content_type={'mjs':'text/javascript','css':'text/css','svg':'image/svg+xml'}.get(file.suffix[1:],'application/octet-stream'))
    if path == 'md/bars':
        import math
        tf = parse_qs(url.query)['tf'][0]
        step = {'1m':60,'15m':900,'1h':3600,'4h':14400,'1d':86400}[tf]
        closes = [100 + math.sin(i/4) for i in range(501)]
        return route.fulfill(json={'bars':[dict(time=NOW-(500-i)*step+(12*step if "from" in parse_qs(url.query) and int(parse_qs(url.query)["from"][0])>=NOW else 0),open=a,close=b,high=max(a,b)+.1,low=min(a,b)-.1,volume=i+1)
            for i,(a,b) in enumerate(zip(closes,closes[1:]))]})
    if path == 'cdata/macro/market-news.json':
        return route.fulfill(json={'markets':{'xau':[dict(at=NOW-12000,title='Fixture tariff statement',link='https://desk.test/fixture')]}})
    if path == 'cdata/macro/cache.json':
        return route.fulfill(json={'fred':{name:[['2026-01-02',v],['2026-01-03',v+0.1]] for name,v in [('DGS2',4),('ECB2Y',2),('VXVCLS',20),('VIXCLS',18)]},'cal':[dict(at=NOW-12000,country='USD',impact='High',actual='2.5%',forecast='2%',title='CPI'),*[dict(at=NOW+i,country='USD',impact='High',title='Jobs') for i in (7200,7500)]]})
    if path == 'cdata/macro/us-economy.json':
        return route.fulfill(path=str(OUT.parent / 'tests/fixtures/us-economy.json'),content_type='application/json')
    return route.fulfill(json={'ok':False})


def check(browser, width, member):
    page = browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce',service_workers='block')
    page.set_default_timeout(7000)
    errors, requests = [], []
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('**/*',lambda route:intercept(route,member,requests))
    page.add_init_script('''Object.defineProperty(window,"speechSynthesis",{value:{
        getVoices:()=>[{localService:true,lang:'en-US'}],speak:x=>window.brief=x.text,cancel:()=>window.brief=null}})
        window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}''')
    page.add_init_script('''window.MS_EDGE_DESKS={rows:k=>[
        {endT:Date.now()/1000-500,R:k==='obsidianx'?1.26:-0.55},
        {endT:Date.now()/1000-70*86400,R:61},{endT:null,R:null}]}''')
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
    lens="el=>getComputedStyle(el,'::before').filter"
    assert find('.hero').evaluate(lens)=='none'
    page.evaluate("document.documentElement.dataset.deskSkin='glass'")
    assert 'orbitRefraction' in find('.hero').evaluate(lens)
    page.evaluate("document.documentElement.dataset.deskSkin='dark'")
    assert ('cdata/obsidian/home.json' in requests)==(member['role']=='owner')
    if member['role']=='owner':
        xy=find('#xy').inner_text()
        assert '1.26%' in xy and '-0.55%' in xy and '61.00%' not in xy
    else:
        assert find('#xy').count()==0
    page.get_by_text('Read briefing',exact=True).click()
    assert 'Aureum morning briefing' in page.evaluate('window.brief')
    click('#workspace-tools [data-act=mini]')
    find('.miniPrice strong').wait_for()
    if width==1440:
        if find('[data-act=pip]').count():
            click('[data-act=pip]')
            page.wait_for_function('documentPictureInPicture.window?.document.querySelector("strong")')
            click('header [data-act=privacy]')
            page.wait_for_function('!documentPictureInPicture.window')
            click('[data-act=reveal]')
            print('Native picture in picture passed')
        with page.expect_popup() as popup:
            click('[data-act=detach]')
        popup.value.locator('strong').wait_for()
        with popup.value.expect_event('close'):
            click('[data-act=dismiss]')
    else:
        click('[data-act=dismiss]')
    tool(1)
    assert page.evaluate('window.brief') is None
    find('#scan select[name=filter]').select_option('z')
    click('#scan button')
    assert 'Above 20-bar mean' in find('#breadth').inner_text()
    def upload(v):
        find('#exchange').set_input_files(dict(name='sample.json',mimeType='application/json',buffer=json.dumps(v).encode()))
    with page.expect_download() as watch:
        click('[data-act=exportWatch]')
    symbols=json.loads(watch.value.path().read_bytes())
    assert set(symbols)=={'kind','version','watch','tf'}
    upload(dict(symbols,watch=['invalid']))
    find('#fileReview').filter(has_text='valid Aureum').wait_for()
    upload(dict(symbols,watch=['spx500']))
    click('[data-act=acceptImport]')
    find('#breadth').filter(has_text='S&P 500').wait_for()
    tool(3)
    find('#strength article').wait_for()
    assert find('.network').locator('line').count()>0
    fit()
    tool(4)
    find('#strategy [name=fast]').fill('4')
    find('#strategy [name=slow]').fill('10')
    click('#strategy button')
    click('[data-act=breed]')
    assert 'double cost net' in find('#lineage').inner_text()
    click('[data-act=freeze]')
    click('[data-act=checkTrial]')
    find('#trial output').filter(has_text='0 of 100').wait_for()
    page.reload()
    click('#pill')
    tool(4)
    find('#strategy [name=fast]').fill('4')
    find('#strategy [name=slow]').fill('10')
    click('#strategy button')
    find('[data-act=checkTrial]').wait_for()
    assert not find('[data-act=freeze]').count()
    click('[data-act=discover]')
    assert 'Allocation test' in find('#challenger').inner_text()
    assert 'Exit' not in find('#paperStage').inner_text()
    find('#paperFrame input').press('End')
    assert 'Exit' in find('#paperStage').inner_text()
    click('[data-act=bookmark]')
    tool(7)
    find('main svg').wait_for()
    click('[data-act="forgetChart:0"]')
    note=dict(kind='research',version=1,title='Paper review',body='<b>Notes</b>',source='https://desk.test/article')
    upload(dict(note,source='javascript:void(0)'))
    find('#fileReview').filter(has_text='valid Aureum').wait_for()
    upload(note)
    find('[data-act=acceptImport]').wait_for()
    assert find('#fileReview b').count()==0
    click('[data-act=acceptImport]')
    with page.expect_download() as exported:
        click('[data-act="shareNote:0"]')
    assert json.loads(exported.value.path().read_bytes())==note
    tool(5)
    find('#ledger').fill('utc,symbol,strategy,r,minutes,rule\n2026-01-01T15:00Z,Gold,PrivateTag,1,30,yes\n2026-01-02T15:00Z,Gold,PrivateTag,-1,10,no')
    click('[data-act=import]')
    find('#whatif [name=rule]').select_option('yes')
    click('#whatif button')
    assert '1 of 2' in find('#analysis').inner_text()
    fit()
    find('#ledger').fill('utc,symbol,strategy,r,minutes,rule\n'+'\n'.join(f'2026-0{1+i//20}-{1+i%20:02d}T15:00Z,Gold,PrivateTag,-1,10,yes' for i in range(40)))
    click('[data-act=import]')
    assert '39.00' in find('#reviewTrade').inner_text() or '39' in find('#reviewTrade').inner_text()
    find('#debrief select').select_option('0')
    assert 'Previous mean' in find('#reviewTrade').inner_text()
    find('#backtestLedger textarea').fill('utc,symbol,strategy,r,minutes,rule\n2026-01-02T15:00Z,Gold,PrivateTag,1,30,yes')
    click('#backtestLedger button')
    assert '-2.00R' in find('#differences').inner_text()
    assert find('#heat').locator('article').count()==2
    for text in ['Trader DNA','Strategy DNA','Review for retirement','Gold · 40/40']:
        assert text in find('#analysis').inner_text(),text
    fit()
    tool(9)
    find('[data-act="event:0"]').wait_for()
    assert '0.500 pp' in find('main').inner_text()
    assert 'Cluster' in find('#eventRisk').inner_text()
    assert 'Trade' in find('#geo').inner_text()
    page.route('**/cdata/macro/cache.json',lambda route:route.fulfill(json={'cal':[dict(at=NOW-12000,country='USD',impact='High',actual='3.5%',forecast='2%',title='CPI')]}))
    click('main [data-act=refresh]')
    find('#revisionLog table').wait_for()
    assert '3.5%' in find('#revisionLog').inner_text()
    click('[data-act="impact:0"]')
    page.get_by_text('News impact ·').wait_for()
    assert '×' in page.get_by_text('News impact ·').inner_text()
    click('[data-act="event:0"]')
    find('#reaction table').wait_for()
    assert find('#reaction').locator('tbody tr').count()==3
    tool(10)
    click('[data-act=demoFunds]')
    assert '15,732.80' in find('#accounts').inner_text()
    positions=find('#markPositions textarea')
    headings=positions.input_value()
    positions.fill(headings+'\nUnknown,Gold,10,100,105,1')
    click('#markPositions button')
    assert 'Check alias' in find('#markPositions + output').inner_text()
    positions.fill(headings+'\nPaper1,Gold,10,100,105,1')
    find('#markPositions [name=overnight]').fill('8')
    click('#markPositions button')
    assert '15,782.80' in find('#paperSnapshot').inner_text()
    tool(0)
    assert '42.00' in find('#paperSnapshot').inner_text()
    fit()
    tool(10)
    click('[data-act=clearFunds]')
    tool(0)
    find('#workspace-tools').wait_for()
    assert find('#paperSnapshot').count()==0
    page.unroute('**/cdata/macro/cache.json')
    click('main [data-act=refresh]')
    find('#workspace-tools').wait_for()
    tool(11)
    find('main table').wait_for()
    assert '4.31%' in find('main').inner_text()
    assert '200.00 bp' in find('main').inner_text()
    assert '2.00 points' in find('main').inner_text()
    tool(12)
    for i,answers in enumerate([['0.2','0.08','-0.04'],['10','20','25']]):
        click(f'[data-act="workshop:{i}"]')
        find('#solve input').fill('999')
        click('#solve button')
        assert 'Try again' in find('#case').inner_text()
        for n,answer in enumerate(answers):
            find('#solve input').fill(answer)
            click('#solve button')
            if n<2:
                click('[data-act=nextStep]')
        assert 'Case complete' in find('#case').inner_text()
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
    assert '90.00%' in find('#liquidity').inner_text()
    assert '-0.90' in find('#exposureResult').inner_text()
    fit()
    tool(16)
    click('[data-act=showChart]')
    find('#progress').filter(has_text='UTC').wait_for()
    box=find('#pad').bounding_box()
    page.mouse.move(box['x']+30,box['y']+40)
    page.mouse.down()
    page.mouse.move(box['x']+120,box['y']+75,steps=6)
    page.mouse.up()
    assert find('#timeline').input_value()=='1'
    click('[data-act=undo]')
    assert find('#timeline').input_value()=='0'
    click('[data-act=redo]')
    assert find('#timeline').input_value()=='1'
    with page.expect_download() as png:
        click('[data-act=saveBoard]')
    assert png.value.path().read_bytes()[1:4]==b'PNG'
    fit()
    saved=[]
    def responses(route):
        if route.request.method=='POST':
            v=route.request.post_data_json
            if v['action']=='save':
                assert v['consent']
                saved.append(dict(v,changed=NOW*1000))
            else:
                saved.clear()
        route.fulfill(json=dict(mine=saved,groups=[dict(topic='benchmark',market='xau',n=5,positive=3,negative=1,average=.2)],inbox=saved))
    page.route('**/api/suite-response',responses)
    tool(20)
    find('[data-act=syncResponses]').wait_for()
    for topic in ['feedback','survey','cancellation','sentiment','benchmark']:
        find('[name=topic]').select_option(topic)
        if find('#respond textarea').count():
            find('#respond textarea').fill('<b>Test</b>')
        click('#respond button')
        assert not saved
        find('#respond [name=consent]').check()
        click('#respond button')
        find('[data-act="withdraw:0"]').wait_for()
        assert saved[0]['topic']==topic
        assert '0.20R' in find('#responses').inner_text()
        assert bool(find('#ownerInbox').count())==(member['role']=='owner')
        assert not find('#responses td b').count()
        fit()
        click('[data-act="withdraw:0"]')
        find('#responseStatus').filter(has_text='withdrawn').wait_for()
    tool(19)
    def stock(k,last):
        return dict(name=k+'.csv',mimeType='text/csv',buffer=('date,open,high,low,close,volume\n2026-01-02,100,100,100,100,0\n2026-01-05,100,110,90,'+str(last)+',0').encode())
    find('#equities').set_input_files([stock('NVDA',110),stock('MSFT',95)])
    find('#contributions table').wait_for()
    assert '15.00 pp' in find('#stockReport').inner_text()
    find('#weights textarea').fill('NVDA,60\nMSFT,40')
    click('#weights button')
    assert '4.00%' in find('#contributions').inner_text() and '0.5200' in find('#contributions').inner_text()
    find('#weights textarea').fill('MSFT,30')
    click('#weights button')
    assert '100%' in find('#contributions').inner_text()
    find('#equities').set_input_files([stock('NVDA',0)])
    find('#stockStatus').filter(has_text='retained').wait_for()
    import os
    if os.getenv('AUREUM_STOCK_TEST'):
        find('#equities').set_input_files([str(f) for f in Path(os.environ['AUREUM_STOCK_TEST']).resolve().glob('*.csv')])
        find('#stockStatus').filter(has_text='Loaded 19').wait_for(timeout=16000)
        print(find('#stockReport').inner_text()[:460],flush=True)
    fit()
    click('[data-act=clearEquity]')
    assert not find('#weights').count()
    room=dict(title='Paper group',id='g',members=['fixture','tester'],revision=1,posts=[dict(id='p',by='tester',at=NOW*1000,note='<b>Paper thesis</b>',category='Research',count=0,voted=False)],board=None,round=dict(question='Up?',deadline=(NOW+7200)*1000,picks=[],settled=False))
    def circle(route):
        if route.request.method=='GET':
            return route.fulfill(json={'rooms':[room]})
        v=route.request.post_data_json
        if v['action']=='post':
            room['posts'].insert(0,dict(id='q',by='fixture',at=NOW*1000,note=v['note'],category=v['category'],count=0,voted=False))
        if v['action']=='helpful':
            room['posts'][0].update(count=1,voted=True)
        if v['action']=='predict':
            room['round']['picks']=[dict(by='fixture',prob=v['prob'])]
        if v['action']=='board':
            room['board']=dict(v['board'],by='fixture',at=NOW*1000)
        room['revision']+=1
        route.fulfill(json=room)
    page.route('**/api/suite-circle',circle)
    tool(21)
    click('[data-act="room:0"]')
    find('#roomPost').wait_for()
    assert bool(find('[data-act=roomDelete]').count())==(member['role']=='owner')
    assert not find('#circle pre b').count()
    click('[data-act="helpful:0"]')
    find('#circle').filter(has_text='Undo helpful').wait_for()
    find('#roomPost [name=category]').select_option('Mentor question')
    find('#roomPost textarea').fill('Review close')
    click('#roomPost button')
    find('#circle pre').filter(has_text='Review close').wait_for()
    find('#predict input').fill('62')
    click('#predict button')
    find('#predict button').filter(has_text='Update').wait_for()
    assert room['round']['picks'][0]['prob']==62
    fit()
    page.once('dialog',lambda dialog:dialog.accept())
    click('[data-act=publishBoard]')
    find('[data-act=copyBoard]').wait_for()
    page.once('dialog',lambda dialog:dialog.accept())
    click('[data-act=copyBoard]')
    assert find('#timeline').input_value()=='1'
    study_calls=[]
    def assistant(route):
        q=route.request.post_data_json
        study_calls.append(q)
        if q['do']=='why':
            return route.fulfill(json={'items':[dict(t=NOW-3600,text='Fixture release')]})
        route.fulfill(json=dict(text='Fixture answer for '+q['mode']))
    page.route('**/api/ai-tools',assistant)
    tool(22)
    click('#reason button')
    find('#nearby table').wait_for()
    if member['role']=='owner':
        find('#remember textarea').fill('Short examples')
        click('#remember button')
        for mode in ['weekly','sentiment','debate','tutor']:
            find('#prepareStudy [name=mode]').select_option(mode)
            find('#prepareStudy textarea').fill('Discuss paper trading')
            find('#prepareStudy [name=goals]').check()
            click('#prepareStudy button')
            find('[data-act=sendStudy]').wait_for()
            preview=find('#studyPreview pre').inner_text()
            assert 'Short examples' in preview and 'PrivateTag' not in preview
            if mode=='weekly':
                assert 'Net R' in preview
            click('[data-act=sendStudy]')
            find('#answer').filter(has_text='Fixture answer for '+mode).wait_for()
            assert study_calls[-1]['context']==preview
        click('[data-act=forgetGoals]')
        assert 'Short examples' not in page.evaluate('JSON.stringify(localStorage)')
    else:
        assert find('#prepareStudy').count()==0
    fit()
    ops=dict(logins=[dict(id=2,stamp=NOW*1000,method='Passkey',access=dict(role='viewer',ai=True)),dict(id=1,stamp=(NOW-600)*1000,method='Password',access=dict(role='viewer',ai=False))],rules=dict(version=0,circles=True,community=True,notice='Maintenance window'),audit=[])
    page.route('**/api/suite-ops*',lambda route:route.fulfill(json=ops))
    page.route('**/api/suite-ops?online=1',lambda route:route.fulfill(json=dict(active=7)))
    live=dict(now=NOW*1000,since=(NOW-29*86400)*1000,visits=dict(total=24,regions=[dict(region='PT',hits=21)]),funnel=dict(requests=40,verified=30,approved=15),members=dict(viewers=9,reviewers=2),billing=None)
    page.route('**/api/suite-ops?analytics=1',lambda route:route.fulfill(json=live))
    keys=[dict(id='mock',name='Test phone',at='2026-01-01',used=None)]
    def device(route):
        if route.request.method=='POST':
            assert route.request.post_data_json['id']=='mock'
            keys.clear()
        route.fulfill(json=dict(passkeys=keys))
    page.route('**/api/passkey',device)
    tool(23)
    find('[data-act=reviewLogins]').wait_for()
    assert 'Maintenance window' in find('main').inner_text() and 'false' in find('main').inner_text()
    assert bool(find('#ops').count())==(member['role']=='owner')
    click('[data-act=reviewLogins]')
    find('main').filter(has_text='0 unreviewed').wait_for()
    click('[data-act=listDevices]')
    find('#devices table').wait_for()
    fit()
    page.once('dialog',lambda dialog:dialog.accept())
    click('[data-act="removeKey:0"]')
    find('#devices').filter(has_text='No registered').wait_for()
    tool(25)
    for k,data,expected in [
        ('earnings','ACME,2,1.8,100,103','3.00%'),
        ('etf','East,-100\n2026-01-03,West,20','-80.00'),
        ('gold','Gold,210','210.00'),
        ('reserves','Bank,-40','-40.00'),
        ('liquidity','Bank,100,1.1','110.00'),
        ('futures','CL,2026-02-20,60\n2026-01-03,CL,2026-03-20,61.5','1.50'),
        ('options','SPX,2026-02-20,6000,400,300','0.75'),
        ('shanghai','AM,700,7,3100','10.35'),
        ('breadth','A,100,110\n2026-01-03,B,100,105','2')]:
        find('[name=sourceType]').select_option(k)
        find('#dataset [name=source]').fill('Paper sample')
        header=find('#fileHeader').inner_text()
        find('#dataset textarea').fill(header+'\n2026-01-03,'+data)
        click('#dataset button')
        assert expected in find('#findings').inner_text(),(k,find('#findings').inner_text())
    find('#dataset textarea').fill(header+'\n2026-01-02,A,100,110\n2026-01-02,A,100,110')
    click('#dataset button')
    assert 'Check row' in find('#findings').inner_text()
    find('#dataset textarea').fill(header+'\n2026-02-30,A,100,110')
    click('#dataset button')
    assert 'Check row' in find('#findings').inner_text()
    for i,word in enumerate(['earlier','later']):
        find(f'[name=date{i}]').fill(f'2026-01-0{i+1}')
        find(f'[name=text{i}]').fill('Unchanged. New wording '+word+'.')
    click('#statements button')
    assert 'Unchanged' not in find('#wording').inner_text()
    assert 'New wording later' in find('#wording').inner_text()
    fit()
    malformed=dict(options=dict(source='test',rows='wrong columns'))
    find('#marketPack').set_input_files(dict(name='bad.json',mimeType='application/json',buffer=json.dumps(malformed).encode()))
    find('#packStatus').filter(has_text='No changes made').wait_for()
    if os.getenv('AUREUM_INPUT_TEST'):
        folder=Path(os.environ['AUREUM_INPUT_TEST']).resolve()
        find('#marketPack').set_input_files(str(folder/'aureum-inputs.json'))
        find('#packStatus').filter(has_text='9 datasets loaded').wait_for()
        for kind,marker in [('options','476 rows'),('futures','4 rows'),('etf','168 rows'),('gold','1,057.41'),('shanghai','14:15'),('liquidity','9 rows'),('reserves','3 rows'),('earnings','IBM'),('breadth','101 rows')]:
            find('[name=sourceType]').select_option(kind)
            report=find('#findings').inner_text()
            assert marker in report,(kind,report[:200])
            assert find('#findings table').count()
            fit()
        click('[data-act=forgetPack]')
        assert not find('#findings').inner_text()
        tool(19)
        files=[str(f) for f in Path(os.environ['AUREUM_INPUT_STOCKS']).resolve().glob('*.csv')]
        find('#equities').set_input_files(files+[str(folder/'AMZN.csv')])
        find('#stockStatus').filter(has_text='Loaded 20').wait_for(timeout=25000)
        assert 'Magnificent Seven · 7/7' in find('#stockReport').inner_text()
        fit()
        print('All market imports verified',width,flush=True)
    tool(24)
    find('#globe svg').wait_for()
    find('#asof').press('Home')
    assert '51 / 500' in find('#asofLabel').inner_text()
    click('[data-act=earlier]')
    assert '51 / 500' in find('#asofLabel').inner_text()
    click('[data-act=later]')
    assert '52 / 500' in find('#asofLabel').inner_text()
    find('#spin').press('End')
    find('[name=shadowTarget]').fill('6')
    assert 'Shadow' in find('#shadowStats').inner_text()
    click('[data-act=latest]')
    assert '500 / 500' in find('#asofLabel').inner_text()
    fit()
    page.route('**/api/login',lambda route:route.fulfill(json={'codes':['FAKE-RECOVERY-FIXTURE']}))
    tool(23)
    find('#recoverySet').wait_for()
    if member['role']=='owner':
        head='region,latitude,longitude,visitors,registered,activated,starting,added,lost,ending,mrr_usd'
        find('#liveAnalytics path[data-land][d]').wait_for(state='attached')
        report=find('#liveAnalytics').inner_text()
        assert find('#liveAnalytics [data-online] strong').inner_text()=='7'
        assert 'Portugal' in report and '37.50%' in report and 'Paid plans are closed' in report,report
        live.update(visits=dict(total=1,regions=[]),funnel=None,members=None)
        click('[data-act=updateMetrics]')
        find('#liveAnalytics [data-live]:has-text("No mapped country")').wait_for()
        assert 'Portugal' not in find('#liveAnalytics').inner_text()
        click('#manualAnalytics summary')
        assert 'No reports loaded' in find('#ownerEmpty').inner_text()
        assert not find('#metricsReport').inner_text()
        find('#ownerStats [name=period]').fill('Paper sample')
        find('#ownerStats textarea').fill(head+'\nNorth,40,-70,100,30,20,10,3,1,12,120')
        click('#ownerStats button')
        assert '66.67%' in find('#metricsReport').inner_text()
        assert find('#metricsReport circle').count()==1
        find('#ownerStats textarea').fill(head+'\nNorth,40,-70,2,1,1,10,3,1,12,120')
        click('#ownerStats button')
        assert 'Check regional' in find('#metricsReport').inner_text()
        for mode,header,row,bad,expect in [
            ('map','region,latitude,longitude,visitors','North,40,-70,100','North,91,-70,100','Visitor map'),
            ('subscriptions','starting,added,lost,ending,mrr_usd','10,2,1,11,110.25','10,2,1,9,110.25','110.25'),
            ('funnel','visitors,registered,activated','100,30,20','100,30,31','66.67%')
        ]:
            find('#ownerMode').select_option(mode)
            assert not find('#metricsReport').inner_text() and not find('#ownerStats textarea').input_value()
            assert find('#ownerHeader').inner_text()==header
            assert find('#ownerEmpty').is_visible()
            assert {'map':'No visitor locations','funnel':'No conversion data','subscriptions':'No subscription records'}[mode] in find('#ownerEmpty').inner_text()
            with page.expect_download() as template:
                click('[data-act=ownerTemplate]')
            assert template.value.path().read_text().strip()==header
            find('#ownerFile').set_input_files(dict(name='counts.csv',mimeType='text/csv',buffer=(header+'\r\n'+row).encode()))
            find('#ownerStats [name=period]').fill('Example period')
            find('#ownerStats textarea:not(:placeholder-shown)').wait_for()
            assert row in find('#ownerStats textarea').input_value()
            click('#ownerStats button')
            result=find('#metricsReport').inner_text()
            assert expect in result, result
            assert find('#ownerEmpty').is_hidden()
            if mode=='map':find('#metricsReport path[data-land][d]').wait_for(state='attached')
            if mode=='subscriptions':
                assert 'Net change' in result
                find('#ownerStats textarea').fill(header+'\n0,0,0,0,99')
                click('#ownerStats button')
                assert 'Check' in find('#metricsReport').inner_text()
            assert ('MRR USD' in result)==(mode=='subscriptions')
            assert ('Conversion funnel' in result)==(mode=='funnel')
            assert find('#metricsReport circle').count()==int(mode=='map')
            find('#ownerStats textarea').fill(header+'\n'+bad)
            click('#ownerStats button')
            assert 'Check' in find('#metricsReport').inner_text()
        find('#ownerStats textarea').fill('visitors,registered,activated\n0,0,0')
        click('#ownerStats button')
        assert '—' in find('#metricsReport').inner_text()
        click('[data-act=eraseAnalytics]')
        assert not find('#metricsReport').inner_text() and not find('#ownerStats textarea').input_value()

    else:
        assert not find('#liveAnalytics,#ownerStats,#ownerEmpty,#ownerFile,[data-act=ownerTemplate]').count()
    click('#tipButton')
    assert 'passkeys' in find('.suiteTip').inner_text()
    click('.suiteTip button')
    find('#recoverySet input').fill('fixture')
    page.once('dialog',lambda dialog:dialog.accept())
    click('#recoverySet button')
    find('#codeStatus pre').wait_for()
    assert not find('#recoverySet input').input_value()
    assert 'FAKE-RECOVERY-FIXTURE' not in page.evaluate('JSON.stringify(localStorage)')
    click('[data-act=hideCodes]')
    assert not find('#codeStatus').inner_text()
    page.evaluate('''()=>{
      navigator.mediaDevices.getDisplayMedia=async opts=>{
        if(opts.audio!==false)throw Error('unexpected audio')
        const c=document.createElement('canvas'),g=c.getContext('2d')
        const stream=c.captureStream(10),t=stream.getVideoTracks()[0]
        t.getSettings=()=>({displaySurface:'browser'})
        const id=setInterval(()=>{g.fillStyle='red';g.fillRect(0,0,Date.now()%200,90);if(t.readyState==='ended')clearInterval(id)},80)
        return stream
      }
    }''')
    tool(26)
    click('[data-act=startFilm]')
    find('[data-act=finishFilm]').wait_for()
    tool(18)
    find('#breadth').wait_for()
    page.wait_for_timeout(550)
    tool(26)
    click('[data-act=finishFilm]')
    find('#screening video').wait_for()
    click('[data-act="seekFilm:0"]')
    page.wait_for_function("document.querySelector('au-suite').shadowRoot.querySelector('video').videoWidth>0")
    click('[data-act=eraseFilm]')
    assert not find('#screening video').count()
    tool(18)
    find('#breadth').wait_for()
    assert 'Journal' in find('main').inner_text()
    fit()
    tool(17)
    find('#decision [name=tf]').select_option('1h')
    find('#decision textarea').fill('PrivateForecast')
    click('#decision button')
    assert not find('#decisionList').inner_text()
    find('#decision [name=consent]').check()
    click('#decision button')
    find('#decisionList svg').wait_for()
    assert 'PrivateForecast' not in page.evaluate('JSON.stringify(localStorage)')
    click('[data-act=reviewDecision]')
    find('#afterStatus').filter(has_text='0 of 10').wait_for()
    page.evaluate('()=>{const n=Date.now();Date.now=()=>n+12*3600000}')
    click('[data-act=reviewDecision]')
    find('[data-act=afterSvg]').wait_for()
    assert 'Brier score' in find('#decisionList').inner_text()
    for name in ['beforeSvg','afterSvg','saveDecision']:
        with page.expect_download() as record:
            click('[data-act='+name+']')
        data=record.value.path().read_text(encoding='utf8')
        if name=='saveDecision':
            assert len(json.loads(data)['after'])==10
        else:
            assert '<svg' in data and 'var(' not in data
    fit()
    click('[data-act=clearDecision]')
    assert not find('#decisionList').inner_text()
    tool(8)
    click('[data-act="star:1"]')
    find('#dock button').wait_for()
    click('header [data-act=privacy]')
    find('#mask[open]').wait_for()
    click('[data-act=reveal]')
    tool(13)
    assert 'Journal' in find('#places').inner_text()
    if member['role']=='owner':
        assert 'Users' in find('#places').inner_text()
        assert 'Users' not in find('#menuPreview').inner_text()
        find('#simulateAccess [name=role]').select_option('reviewer')
        assert 'Desks' in find('#menuPreview').inner_text()
        find('#simulateAccess [name=obsidian]').select_option('yes')
        assert 'Obsidian' in find('#menuPreview').inner_text()
        assert 'Desks' not in find('#menuPreview').inner_text()
        find('#announcement [name=subject]').fill('Preview')
        find('#announcement textarea').fill('<i>Private draft</i>')
        assert find('#draftText i').count()==0
        with page.expect_download() as draft:
            click('#announcement button')
        assert 'Private draft' in draft.value.path().read_text()
    else:
        assert find('#announcement').count()==0
        assert find('#simulateAccess').count()==0
    fit()
    with page.expect_download() as d:
        click('[data-act=exportProfile]')
    body = d.value.path().read_text(encoding='utf8')
    assert 'PrivateTag' not in body and 'Paper1' not in body
    tool(23)
    page.route('**/api/logout',lambda route:route.fulfill(json={'ok':True}))
    page.once('dialog',lambda dialog:dialog.accept())
    click('[data-act=lockNow]')
    page.wait_for_url('**/?signout=1')
    assert not errors,errors
    print('Passed',width,member['role'],flush=True)
    page.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch()
        check(browser,1440,None)
        check(browser,390,dict(ACCOUNT,role='public'))
        check(browser,1440,dict(ACCOUNT,role='owner',u='owner'))
        check(browser,390,ACCOUNT)
        browser.close()
