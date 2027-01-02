"""Run from repo root with Chromium, Python Playwright and XlsxWriter."""
from io import BytesIO
from pathlib import Path
from playwright.sync_api import sync_playwright
import xlsxwriter


def workbook():
    data = BytesIO()
    with xlsxwriter.Workbook(data, {'in_memory': True}) as book:
        sheet = book.add_worksheet("Setups")
        sheet.write_row(0, 0, ["Setup", "Condition", "Indicators", "Drawing"])
        sheet.write_row(1, 0, ["Bullish", "close above 1", "EMA 20, RSI 14", "Fibonacci"])
        sheet.write_row(2, 0, ["Bearish", "close below 1", None, "blue box"])
        book.add_worksheet("Calculated").write_formula("A1", "=1+2", None, 3)
        book.add_worksheet("Percent").write("A1", 0.15, book.add_format({'num_format': '0%'}))
        book.add_worksheet("Merged").merge_range("A1:C1", "Unclear")
        hidden = book.add_worksheet("Private")
        hidden.write("A1", "Not indexed")
        hidden.hide()
        rows = book.add_worksheet("Hidden rows")
        rows.write("A1", "Secret")
        rows.set_row(0, None, None, {'hidden': True})
    return data.getvalue()


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page()
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    source = Path('out/assets/companion-library.js').read_text(encoding='utf8')
    start = source.index("async function officePart(")
    end = source.index("async function readWordDocument(", start)
    page.add_script_tag(content=source[start:end])
    result = page.evaluate("""async bytes=>{
        const book=await readWorkbook(new Uint8Array(bytes));
        const rows=[];
        for(const [i,sheet] of book.sheets.entries()){
          try{rows.push([sheet.name,await book.read(i)])}
          catch(e){rows.push([sheet.name,e.message])}
        }
        return Object.fromEntries(rows);
    }""", list(workbook()))
    assert list(result) == ['Setups', 'Calculated', 'Percent', 'Merged', 'Hidden rows']
    assert result['Setups'].splitlines() == [
        'Setup\tCondition\tIndicators\tDrawing',
        'Bullish\tclose above 1\tEMA 20, RSI 14\tFibonacci',
        'Bearish\tclose below 1\t""\tblue box']
    assert 'formulas' in result['Calculated']
    assert 'formatted numbers' in result['Percent']
    assert 'Unmerge' in result['Merged']
    assert 'hidden rows' in result['Hidden rows']
    assert not requests
    browser.close()
    print("Passed workbook selection, blank cells, formulas, percentages, merged and hidden content, no network requests.")
