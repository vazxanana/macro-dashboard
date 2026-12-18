"""Independent live provider test; only synthetic fixtures, no workspace data or secrets in output."""
import json, os, struct, subprocess, tempfile, zlib
from pathlib import Path

def pdf():
    content = b"BT /F1 20 Tf 30 130 Td (AUREUM QUARTZ 4729) Tj ET"
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
               b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
               b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
               b"<< /Length %d >>\nstream\n" % len(content) + content + b"\nendstream"]
    result = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(result))
        result.extend(b"%d 0 obj\n" % i + obj + b"\nendobj\n")
    xref = len(result)
    result.extend(b"xref\n0 6\n0000000000 65535 f \n")
    for off in offsets:
        result.extend(b"%010d 00000 n \n" % off)
    result.extend(b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % xref)
    return result

def png():
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)
    rows = []
    for y in range(256):
        row = bytearray(b"\0")
        for x in range(256):
            color = (255,0,0) if 20 <= x < 115 and 70 <= y < 165 else (0,0,255) if (x-187)**2+(y-117)**2 < 45**2 else (255,255,255)
            row.extend(color)
        rows.append(row)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR",struct.pack(">IIBBBBB",256,256,8,2,0,0,0)) + chunk(b"IDAT",zlib.compress(b"".join(rows))) + chunk(b"IEND",b"")

def main():
    token, account = os.environ.get("CF_TOKEN"), os.environ.get("CF_ACCOUNT")
    if not token or not account:
        raise SystemExit("Cloudflare verification credentials unavailable")
    with tempfile.TemporaryDirectory() as d:
        p, i = Path(d)/"document.pdf", Path(d)/"diagram.png"
        p.write_bytes(pdf()); i.write_bytes(png())
        response = subprocess.run(["curl","--silent","--max-time","100","--request","POST",
            "--header","Authorization: Bearer "+token,"--form","files=@"+str(p),"--form","files=@"+str(i),
            "https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/tomarkdown"],capture_output=True,check=False)
        if response.returncode:
            raise SystemExit("Live conversion transport failed")
        try:
            data = json.loads(response.stdout)
        except ValueError:
            raise SystemExit("Live conversion returned non-JSON")
        if not data.get("success"):
            raise SystemExit("Cloudflare denied or failed the conversion; check Workers AI token permissions")
        results = {r.get("name"):r for r in data.get("result",[])}
        for name in ["document.pdf","diagram.png"]:
            r = results.get(name,{})
            if r.get("format") not in ("markdown","text") or not isinstance(r.get("data"),str) or not r["data"].strip():
                raise SystemExit(name+" live conversion failed")
        pdftext = results["document.pdf"]["data"].upper()
        if not all(x in pdftext for x in ("AUREUM","QUARTZ","4729")):
            raise SystemExit("PDF result omitted known text")
        print("PASS: live PDF conversion recovered the independent text fixture")
        image = results["diagram.png"]["data"].lower()
        if not all(x in image for x in ("red","blue")) or not any(x in image for x in ("square","rectangle","circle")):
            raise SystemExit("PNG conversion did not describe the known visual content")
        print("PASS: live PNG conversion described the independent visual fixture")
        print("Scope: provider REST service, not an authenticated AureumDesk browser upload.")
if __name__ == "__main__":
    main()
