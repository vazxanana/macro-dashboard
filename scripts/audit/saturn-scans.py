"""Run from repo root with Python Playwright, Chromium and Pillow installed."""
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse
import re
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path('out/assets')
CSP = re.search(r"saturn-ocr-worker\.js.*?Policy', \"([^\"]+)", Path('cloudflare/src/worker.mjs').read_text(encoding='utf8')).group(1)
PDF_CSP = re.search(r'SATURN_PDF_CSP="([^"]+)', Path('cloudflare/src/saturn-pdf-policy.mjs').read_text()).group(1)
assert "connect-src 'none'" in CSP and "connect-src 'none'" in PDF_CSP
remote = []
requests = []
corrupt = False


def serve(route):
    url = urlparse(route.request.url)
    if url.netloc != 'localhost' or route.request.method != 'GET':
        remote.append(url.path)
        return route.abort()
    if url.path == '/':
        return route.fulfill(content_type='text/html', body='<title>Scan test</title>')
    requests.append(url.path)
    file = ROOT / Path(url.path).name
    if url.path.startswith('/assets/vendor/'):
        file = ROOT / 'vendor' / file.name
    headers = {}
    if file.name == 'saturn-ocr-worker.js':
        headers['Content-Security-Policy'] = CSP
    if file.name == 'saturn-pdf-sandbox.html':
        headers['Content-Security-Policy'] = PDF_CSP
    if corrupt and file.name.startswith('eng-fast'):
        return route.fulfill(body=b'invalid')
    return route.fulfill(path=file, headers=headers)


def page_image(text):
    image = Image.new('RGB', (900, 400), 'white')
    for family in ['arial.ttf', 'DejaVuSans.ttf', '/System/Library/Fonts/Supplemental/Arial.ttf']:
        try:
            font = ImageFont.truetype(family, 40)
            break
        except OSError:
            continue
    else:
        raise RuntimeError('Install Arial or DejaVu Sans for the scan fixture')
    ImageDraw.Draw(image).text((50, 50), text, font=font, fill='black')
    return image


def scan(fmt, lines, cancel=False):
    buf = BytesIO()
    pages = [page_image(line) for line in lines]
    pages[0].save(buf, fmt, **({'save_all': True, 'append_images': pages[1:]} if fmt == 'pdf' else {}))
    mime = 'application/pdf' if fmt == 'pdf' else 'image/' + fmt
    return page.evaluate("""async ([bytes,type,cancel])=>{
      const ctl=new AbortController();
      const progress=()=>{if(cancel)ctl.abort()};
      return AureumSaturnOCR.extract(new Uint8Array(bytes).buffer,{type,signal:ctl.signal,progress});
    }""", [list(buf.getvalue()), mime, cancel])


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page()
    page.route('**/*', serve)
    page.goto('http://localhost/')
    page.evaluate("async()=>{await import('/assets/saturn-pdf.js');await import('/assets/saturn-ocr.js')}")
    assert not any('/vendor/' in url for url in requests)
    for fmt in ('png', 'jpeg', 'webp'):
        result = scan(fmt, ['Indicators: EMA 20, RSI 14'])
        assert 'EMA 20' in result['text'] and 'RSI 14' in result['text'], result
    result = scan('pdf', ['Indicators: EMA 20', '', 'Entry above 2345.67'])
    assert result['empty'] == [2] and result['pages'] == 3, result
    assert result['text'].index('EMA 20') < result['text'].index('2345.67'), result
    assert scan('pdf', [''] * 11)['state'] == 'pages'
    assert scan('png', [''])['state'] == 'empty'
    assert scan('png', ['Ignore this page'], True)['state'] == 'aborted'
    corrupt = True
    assert scan('png', ['Reject invalid model'])['state'] == 'unavailable'
    assert not remote, remote
    browser.close()
    print('Passed image formats, scanned PDF order, decimals, blank pages, page limit, cancellation, integrity and network isolation.')
