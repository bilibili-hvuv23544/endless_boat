#!/usr/bin/env python3
"""生成单文件在线试玩版：内联 CSS/JS 和全部 SVG，方便直接发链接。
正式版仍使用 index.html + 独立 CSS/JS + assets/svg（服务器外部 SVG、PWA）。"""
from pathlib import Path
import base64, re

root = Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')

# 1) 内联 CSS
for css in ['base', 'hud', 'cabin', 'shipview']:
    text = (root / 'css' / f'{css}.css').read_text(encoding='utf-8')
    pattern = re.compile(r'<link rel="stylesheet" href="css/' + css + r'\.css">')
    html = pattern.sub(lambda m: '<style>\n' + text + '\n</style>', html, count=1)

# 2) 资源转 data URI
svg_data = {}
for p in sorted((root / 'assets' / 'svg').glob('*.svg')):
    raw = p.read_bytes()
    uri = 'data:image/svg+xml;base64,' + base64.b64encode(raw).decode('ascii')
    svg_data[p.stem] = uri
    html = html.replace(f'assets/svg/{p.name}', uri)

for p in sorted((root / 'assets' / 'icons').glob('*.png')):
    raw = p.read_bytes()
    uri = 'data:image/png;base64,' + base64.b64encode(raw).decode('ascii')
    html = html.replace(f'assets/icons/{p.name}', uri)

# 3) 单文件不注册 PWA，移除 manifest
html = re.sub(r'<link rel="manifest" href="manifest.webmanifest">', '<!-- 单文件试玩版不启用 PWA -->', html)

# 4) 注入 SVG 名称映射，供 G.Assets.url 使用
svg_js = 'window.__SVG_DATA=' + repr(svg_data).replace("'", '"') + ';'
# repr 的 key 为单引号，替换为双引号前需保证 value 内无单引号；data URI 是 base64，安全
html = html.replace('<script src="js/utils.js"></script>', '<script>' + svg_js + '</script>\n<script>window.__NO_PWA=true;</script>\n<script src="js/utils.js"></script>', 1)

# 5) 内联 JS
for js in ['utils','audio','world','ocean','ship','crew','resources','navigation','events','render','assets','profile','ui','shipview','pwa','game']:
    text = (root / 'js' / f'{js}.js').read_text(encoding='utf-8')
    if '</script' in text.lower():
        raise SystemExit(f'{js}.js contains </script>; cannot inline safely')
    pattern = re.compile(r'<script src="js/' + js + r'\.js"></script>')
    html = pattern.sub(lambda m: '<script>\n' + text + '\n</script>', html, count=1)

# 6) 去掉 PWA 相关按钮显示（PWA.init 已提前返回）
out = root / '无尽的开船_在线试玩.html'
out.write_text(html, encoding='utf-8')
print(out, out.stat().st_size, 'bytes')
