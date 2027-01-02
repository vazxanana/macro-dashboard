"""Run from repo root with Python Playwright, Chromium Pillow and ReportLab installed."""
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
    assert scan('pdf', [''] * 51)['state'] == 'pages'
    long_scan = scan('pdf', ['Indicators: EMA 20'] + ['Draw: Fibonacci'] * 48 + ['Entry above 2345.67'])
    assert long_scan['pages'] == len(long_scan['parts']) == 50
    assert 'EMA 20' in long_scan['parts'][0] and '2345.67' in long_scan['parts'][49]
    assert all('Fibonacci' in part for part in long_scan['parts'][1:49])
    assert scan('png', [''])['state'] == 'empty'
    assert scan('png', ['Ignore this page'], True)['state'] == 'aborted'
    # A late scan in a report should not force recognition of its typed pages.
    from reportlab.pdfgen import canvas
    from reportlab.lib.utils import ImageReader
    buf = BytesIO()
    report = canvas.Canvas(buf)
    for i in range(10):
        report.drawString(20, 720, 'Typed level 1234.56789 on page ' + str(i + 1))
        report.showPage()
    report.drawImage(ImageReader(page_image('Indicators: EMA 20')), 20, 400, 540, 240)
    report.showPage()
    report.drawString(20, 720, 'Draw: Fibonacci')
    report.save()
    mixed = page.evaluate("""async bytes=>{
      const data=new Uint8Array(bytes).buffer, seen=[];
      const native=await AureumSaturnPDF.extract(data.slice(0));
      const result=await AureumSaturnOCR.extract(data,{type:'application/pdf',
       pageTexts:native.pageTexts,progress:i=>seen.push(i)});
      return {native,seen,result};
    }""", list(buf.getvalue()))
    assert mixed['seen'] == [11] and mixed['native']['pageTexts'][10] == ''
    merged = mixed['result']['parts']
    assert len(merged) == 12 and merged[:10] == mixed['native']['pageTexts'][:10]
    assert '1234.56789' in merged[0] and 'EMA 20' in merged[10] and 'Fibonacci' in merged[11]
    # A printed page number can conceal an image-only strategy from text extraction.
    buf = BytesIO()
    report = canvas.Canvas(buf)
    report.drawString(20, 720, 'Typed level 1234.56789')
    report.showPage()
    report.drawImage(ImageReader(page_image('Indicators: EMA 20')), 20, 400, 540, 240)
    report.drawString(25, 30, 'Page 2')
    report.showPage()
    report.showPage()
    report.save()
    picked = page.evaluate("""async bytes=>{
      const data=new Uint8Array(bytes).buffer, seen=[];
      const native=await AureumSaturnPDF.extract(data.slice(0));
      const options={type:'application/pdf',pageTexts:native.pageTexts,progress:i=>seen.push(i)};
      const invalid=await AureumSaturnOCR.extract(data,{...options,selected:[0]});
      const result=await AureumSaturnOCR.extract(data,{...options,selected:[2,2]});
      return {native,seen,result,invalid};
    }""", list(buf.getvalue()))
    assert picked['invalid']['state'] == 'invalid' and picked['seen'] == [2]
    assert picked['native']['pageTexts'][1] == 'Page 2'
    assert picked['result']['skipped'] == [3]
    assert picked['result']['parts'][0] == 'Typed level 1234.56789'
    assert 'EMA 20' in picked['result']['parts'][1]
    # Real PDF.js text runs can arrive column by column rather than row by row.
    buf = BytesIO()
    report = canvas.Canvas(buf)
    report.setFont('Helvetica', 10)
    for x, column in zip([32, 120, 210, 330, 455], [
            ['Setup', 'Bullish', 'Bearish'], ['Timeframe', 'M15', 'M15'],
            ['Condition', 'close above 1', 'close below 1'],
            ['Indicators', 'EMA 20, RSI 14', ''], ['Drawing', '', 'blue box']]):
        for i, value in enumerate(column):
            if value:
                report.drawString(x, 750 - 25 * i, value)
    report.save()
    table = page.evaluate('bytes=>AureumSaturnPDF.extract(new Uint8Array(bytes).buffer)', list(buf.getvalue()))
    assert table['text'].splitlines() == [
        'Setup\tTimeframe\tCondition\tIndicators\tDrawing',
        'Bullish\tM15\tclose above 1\tEMA 20, RSI 14\t""',
        'Bearish\tM15\tclose below 1\t""\tblue box'], table
    corrupt = True
    assert scan('png', ['Reject invalid model'])['state'] == 'unavailable'
    assert not remote, remote
    browser.close()
    print('Passed image formats, scanned PDF order, mixed text and scan recovery, column-major PDF tables, decimals, blank pages, page limit, cancellation, integrity and network isolation.')
