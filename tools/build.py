"""Rebuild the offline HTML and Antigravity ZIP with Python's standard library."""
from pathlib import Path
import base64
import mimetypes
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent


def build():
    page = (ROOT / 'index.html').read_text(encoding='utf-8')

    def stylesheet(match):
        name = match.group(1)
        return '<style>\n' + (ROOT / name).read_text(encoding='utf-8') + '\n</style>'

    page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', stylesheet, page)
    page = page.replace('  <script src="script.js" defer></script>\n', '')
    assets = sorted(set(re.findall(r'(?:src|poster|href)="(assets/[^"]+)"', page)))
    for asset in assets:
        content_type = mimetypes.guess_type(asset)[0] or 'application/octet-stream'
        encoded = base64.b64encode((ROOT / asset).read_bytes()).decode('ascii')
        page = page.replace('"' + asset + '"', '"data:' + content_type + ';base64,' + encoded + '"')

    script = (ROOT / 'script.js').read_text(encoding='utf-8')
    assert '</script' not in script.lower()
    page = page.replace('</body>', '<script>\n' + script + '\n</script>\n</body>')
    html_path = OUTPUT / 'Charles_Pua_Portfolio.html'
    html_path.write_text(page, encoding='utf-8')
    archive_path = OUTPUT / 'Charles_Pua_Portfolio_Antigravity.zip'
    with zipfile.ZipFile(archive_path, 'w', zipfile.ZIP_DEFLATED) as archive:
        for file in sorted(ROOT.rglob('*')):
            if not file.is_file() or any(part.startswith('.') or part == '__pycache__' for part in file.relative_to(ROOT).parts):
                continue
            archive.write(file, Path('charles-pua-portfolio') / file.relative_to(ROOT))
    with zipfile.ZipFile(archive_path) as archive:
        if archive.testzip() is not None:
            raise RuntimeError('Archive validation failed')
    print(f'HTML: {html_path} ({html_path.stat().st_size:,} bytes)')
    print(f'ZIP: {archive_path} ({archive_path.stat().st_size:,} bytes)')


if __name__ == '__main__':
    build()
