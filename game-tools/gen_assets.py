#!/usr/bin/env python3
# 生成《无尽的开船》的外部 SVG 资源。所有图标都由游戏通过 HTML URL / <img> 获取。
import os
import math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'svg')
os.makedirs(OUT, exist_ok=True)

HEAD = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
        '<g fill="none" stroke="#d6e6e1" stroke-width="2.1" stroke-linecap="round" '
        'stroke-linejoin="round">')

def write(name, body, head=HEAD, viewbox='0 0 64 64'):
    if viewbox != '0 0 64 64':
        head = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s">' % viewbox)
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(head + body + '</g></svg>')

# ---------- 资源 ----------
write('water', '''
<path d="M32 8 C26 18 18 28 18 37 a14 14 0 0 0 28 0 C46 28 38 18 32 8Z" fill="#2f5f7a" stroke="#8fd0d6"/>
<path d="M24 38 a8 8 0 0 0 8 8" stroke="#c9eff2" stroke-width="1.4"/>
''')
write('food', '''
<rect x="18" y="17" width="28" height="38" rx="2" fill="#5c4627" stroke="#e8c07a"/>
<path d="M18 25 h28 M27 17 v-4 h10 v4 M24 33 h16 M24 41 h16" stroke="#e8c07a" stroke-width="1.6"/>
<path d="M32 12 q6 -5 12 0" stroke="#7fbf8f"/>
''')
write('meds', '''
<rect x="14" y="20" width="36" height="30" rx="4" fill="#3d3148" stroke="#9f7fc0"/>
<path d="M32 25 v20 M22 35 h20" stroke="#e7d8f2" stroke-width="4.4"/>
<path d="M14 28 h9 M41 28 h9" stroke="#9f7fc0" stroke-width="1.6"/>
''')
write('wood', '''
<g fill="#6d4428" stroke="#c69a66">
<rect x="10" y="16" width="44" height="8" rx="2"/>
<rect x="10" y="28" width="44" height="8" rx="2"/>
<rect x="10" y="40" width="44" height="8" rx="2"/>
</g>
<path d="M17 20 h12 M23 32 h12 M17 44 h12" stroke="#e1b885" stroke-width="1.2"/>
''')
write('metal', '''
<path d="M12 40 l8 -18 h24 l8 18Z" fill="#374955" stroke="#9fb4bf"/>
<path d="M20 22 h24 M17 31 h30" stroke="#9fb4bf" stroke-width="1.4"/>
<path d="M17 40 l5 -8 h20 l5 8Z" fill="#536976"/>
''')
write('coal', '''
<path d="M18 24 l10 -8 12 5 8 10 -5 12 -12 -5 -7 4 -8 -8Z" fill="#2b2f33" stroke="#8d9aa0"/>
<path d="M14 44 l9 -9 12 6 10 -3 8 10Z" fill="#171b1e" stroke="#7c898f"/>
<path d="M37 18 l4 3 M22 38 l5 -3" stroke="#b9c6ca" stroke-width="1.2"/>
''')

# ---------- 设备 ----------
write('pump', '''
<rect x="18" y="38" width="28" height="12" rx="2" fill="#325363" stroke="#8fd0d6"/>
<path d="M32 38 V18 M18 18 h28 M18 18 v6 M46 18 v6" stroke="#e8c07a"/>
<path d="M32 18 l-8 7 M32 24 l-8 7" stroke="#e8c07a" stroke-width="1.5"/>
<path d="M20 50 h24 M24 54 h16" stroke="#8fd0d6" stroke-width="1.2"/>
''')
write('fire', '''
<rect x="20" y="18" width="24" height="34" rx="9" fill="#5a2520" stroke="#d9695a"/>
<path d="M32 18 V12 h10 M32 12 h12" stroke="#d9695a"/>
<path d="M27 32 v8 M37 26 l-3 12" stroke="#f0c0a0" stroke-width="1.4"/>
<path d="M25 52 h14" stroke="#8d9aa0" stroke-width="1.4"/>
''')
write('locker', '''
<rect x="12" y="18" width="40" height="32" fill="#4a3522" stroke="#e8c07a"/>
<path d="M12 28 h40 M27 18 v10 M37 18 v10 M20 38 h24" stroke="#e8c07a" stroke-width="1.4"/>
<path d="M22 33 l4 4 -4 5 7 4" stroke="#8fd0d6" stroke-width="1.2"/>
''')
write('ballast', '''
<path d="M22 12 h20 l-4 10 h-12Z" fill="#556771" stroke="#a9bcc6"/>
<circle cx="32" cy="38" r="15" fill="#374955" stroke="#a9bcc6"/>
<path d="M32 24 v-6 M32 52 v6 M18 38 h-6 M46 38 h6" stroke="#e8c07a" stroke-width="1.4"/>
<path d="M26 38 h12" stroke="#8fd0d6"/>
''')
write('still', '''
<path d="M18 14 h28 l-6 18 h-16Z" fill="#2f5f7a" stroke="#8fd0d6"/>
<path d="M25 32 v14 h14 v-14" stroke="#8fd0d6"/>
<path d="M32 6 v-3 M32 50 q8 0 8 -7" stroke="#e8c07a" stroke-width="1.4"/>
<circle cx="44" cy="38" r="2" fill="#e8c07a"/>
''')

# ---------- UI ----------
write('anchor', '''
<path d="M32 12 v34 M22 20 h20" stroke="#e8c07a"/>
<circle cx="32" cy="12" r="4" stroke="#e8c07a"/>
<path d="M14 38 q2 16 18 16 q4 0 6 -5 M50 38 q-2 16 -18 16 q-4 0 -6 -5" stroke="#e8c07a"/>
''')
write('compass', '''
<circle cx="32" cy="32" r="22" stroke="#e8c07a"/>
<circle cx="32" cy="32" r="3" stroke="#8fd0d6"/>
<path d="M32 12 l5 17 -5 3 -5 -3Z" fill="#e8c07a" stroke="#e8c07a"/>
<path d="M32 52 l-5 -17 5 -3 5 3Z" fill="#8fd0d6" stroke="#8fd0d6"/>
<path d="M12 32 h5 M47 32 h5 M32 7 v3 M32 54 v3" stroke="#7fa3a8" stroke-width="1.2"/>
''')
write('save', '''
<path d="M12 12 h34 l6 6 v34 h-40Z" fill="#243a46" stroke="#8fd0d6"/>
<rect x="20" y="12" width="18" height="14" fill="#0b1b26" stroke="#8fd0d6" stroke-width="1.4"/>
<path d="M20 34 h24 v18 h-24Z" fill="#102a38" stroke="#e8c07a" stroke-width="1.6"/>
<path d="M24 40 h16 M24 46 h12" stroke="#8fd0d6" stroke-width="1"/>
''')
write('install', '''
<rect x="12" y="12" width="40" height="40" rx="4" stroke="#8fd0d6"/>
<path d="M32 18 v20 M23 30 l9 9 9 -9" stroke="#e8c07a"/>
<path d="M20 46 h24" stroke="#e8c07a" stroke-width="1.6"/>
''')
write('close', '''
<path d="M16 16 l32 32 M48 16 l-32 32" stroke="#d9695a" stroke-width="2.4"/>
''')
write('crew', '''
<circle cx="32" cy="21" r="9" fill="#274452" stroke="#8fd0d6"/>
<path d="M15 52 q0 -16 17 -16 q17 0 17 16" fill="#274452" stroke="#8fd0d6"/>
<path d="M26 22 h12 M27 26 q5 4 10 0" stroke="#e8c07a" stroke-width="1.2"/>
''')

# ---------- 天气 ----------
write('weather-clear', '''
<circle cx="32" cy="32" r="11" fill="#e8c07a" stroke="#e8c07a"/>
<path d="M32 8 v7 M32 49 v7 M8 32 h7 M49 32 h7 M15 15 l5 5 M44 44 l5 5 M49 15 l-5 5 M20 44 l-5 5" stroke="#e8c07a" stroke-width="1.5"/>
''')
write('weather-cloud', '''
<path d="M18 42 q-8 0 -8 -8 q0 -8 9 -8 q2 -10 12 -10 q9 0 12 8 q10 -1 10 9 q0 9 -9 9Z" fill="#31505f" stroke="#a9c5cc"/>
<path d="M18 42 h28" stroke="#8fd0d6" stroke-width="1"/>
''')
write('weather-rain', '''
<path d="M18 34 q-8 0 -8 -8 q0 -8 9 -8 q2 -10 12 -10 q9 0 12 8 q10 -1 10 9 q0 9 -9 9Z" fill="#31505f" stroke="#a9c5cc"/>
<path d="M20 42 l-3 9 M31 42 l-3 9 M42 42 l-3 9 M48 44 l-2 7" stroke="#8fd0d6" stroke-width="1.6"/>
''')
write('weather-storm', '''
<path d="M18 30 q-8 0 -8 -8 q0 -8 9 -8 q2 -10 12 -10 q9 0 12 8 q10 -1 10 9 q0 9 -9 9Z" fill="#26333d" stroke="#a9c5cc"/>
<path d="M34 30 l-10 14 h9 l-6 12 16 -16 h-9 l7 -10Z" fill="#e8c07a" stroke="#e8c07a"/>
<path d="M14 46 h10 M25 50 h8 M36 46 h10" stroke="#8fd0d6" stroke-width="1.2"/>
''')
write('weather-fog', '''
<path d="M12 22 h40 M8 30 h44 M14 38 h38 M10 46 h40 M18 54 h30" stroke="#a9c5cc" stroke-width="2.2"/>
<path d="M20 16 q8 -6 16 0" stroke="#8fd0d6" stroke-width="1.2"/>
''')
write('wind', '''
<path d="M10 22 h28 q8 0 8 -8 q0 -7 -7 -7 q-6 0 -6 6 M10 34 h38 q8 0 8 8 q0 7 -7 7 q-6 0 -6 -6 M10 46 h18" stroke="#8fd0d6"/>
''')

# ---------- 地标 ----------
write('lighthouse', '''
<path d="M24 60 l4 -40 h8 l4 40Z" fill="#8f8a7d" stroke="#c9c4b4"/>
<path d="M29 20 h6 v8 h-6Z" fill="#6d6a61" stroke="#c9c4b4"/>
<path d="M27 34 h10 M26 44 h12 M30 16 h4" stroke="#b04a3c" stroke-width="1.5"/>
<circle cx="32" cy="14" r="4" fill="#ffd98a" stroke="#e8c07a"/>
<path d="M32 8 l-5 6 M32 8 l5 6" stroke="#e8c07a" stroke-width="1.2"/>
<path d="M14 60 q4 -6 10 -4 M50 60 q-4 -6 -10 -4" stroke="#4e7c86" stroke-width="1.2"/>
''')
write('wreck', '''
<path d="M8 38 q10 8 22 4 q10 -3 16 2 q8 5 12 1" fill="#3b2d20" stroke="#8a6b47"/>
<path d="M8 38 l4 9 h34 l6 -9" fill="#241b12" stroke="#6b5133"/>
<path d="M26 26 v12 M38 20 v17 M18 22 l10 4" stroke="#5a452c" stroke-width="2"/>
<path d="M16 20 q8 -8 16 0" stroke="#7fa3a8" stroke-width="1.2"/>
''')
write('port', '''
<path d="M6 40 h52 v10 h-52Z" fill="#4a3522" stroke="#8e7048"/>
<path d="M10 40 v-8 h10 v8 M26 40 v-14 h12 v14 M44 40 v-16 h8 v16" fill="#6b5133" stroke="#c69a66"/>
<path d="M36 16 v-8 M36 8 l8 3 -8 3" stroke="#d9695a" stroke-width="1.4"/>
<path d="M6 50 h52 M12 54 h40" stroke="#4e7c86" stroke-width="1.2"/>
''')
write('ruins', '''
<path d="M10 44 q10 -7 22 -3 q14 4 22 1 v8 h-44Z" fill="#7d735c" stroke="#b6a074"/>
<path d="M18 40 v-16 h7 v16 M31 38 v-22 h6 v22 M43 40 v-12 h6 v12" fill="#8d907f" stroke="#c9c0a0" stroke-width="1.4"/>
<path d="M12 22 q12 -5 22 -2" stroke="#8fd0d6" stroke-width="1"/>
''')
write('ghost', '''
<path d="M16 28 q0 -14 16 -14 q16 0 16 14 v12 q-5 -5 -10 0 q-5 5 -10 0 q-5 -5 -12 0Z" fill="#30505a" opacity=".7" stroke="#a9dfe0"/>
<path d="M25 27 h6 M37 27 h6 M32 36 q5 3 9 0" stroke="#d6f1f1" stroke-width="1.4"/>
''')
write('whale', '''
<path d="M8 34 q14 -14 32 -6 q12 5 18 1 l-4 -6 9 3 -2 8 q-9 8 -21 5 q-20 -5 -32 -5Z" fill="#274450" stroke="#8fd0d6"/>
<path d="M18 30 q8 4 16 0 M31 26 q9 2 14 7" stroke="#8fd0d6" stroke-width="1.2"/>
<circle cx="53" cy="26" r="1.4" fill="#e8c07a"/>
''')

# ---------- 船体剖面 ----------
DECK_HEAD = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 440" width="1000" height="440">
<defs>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#071420"/><stop offset="1" stop-color="#0a2230"/>
</linearGradient>
<linearGradient id="deck" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#102d3a"/><stop offset=".5" stop-color="#163e4d"/><stop offset="1" stop-color="#102d3a"/>
</linearGradient>
<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
<path d="M24 0H0V24" fill="none" stroke="#2c5a6e" stroke-width=".7" opacity=".22"/>
</pattern>
</defs>
<rect width="1000" height="440" fill="url(#sea)"/>
<rect width="1000" height="440" fill="url(#grid)"/>
'''

def deck(name, extra, label):
    body = DECK_HEAD + '''
<path d="M42 220 Q70 164 170 140 Q520 100 760 116 Q900 140 958 220 Q900 300 760 324 Q520 340 170 300 Q70 276 42 220Z"
 fill="#0c202c" stroke="#3e7c90" stroke-width="4"/>
<path d="M58 220 Q86 176 176 154 Q520 118 752 132 Q884 154 940 220 Q884 286 752 308 Q520 322 176 286 Q86 264 58 220Z"
 fill="url(#deck)" stroke="#8fd0d6" stroke-width="1" opacity=".95"/>
<path d="M176 154 Q520 118 752 132 M176 286 Q520 322 752 308" fill="none" stroke="#e8c07a" stroke-width="1.2" opacity=".55"/>
<g stroke="#2c5a6e" stroke-width="1.2" opacity=".55">
<path d="M220 130 v180 M330 114 v212 M450 106 v228 M560 108 v224 M670 114 v212 M780 126 v188"/>'''
    body += extra
    body += '''
</g>
<text x="52" y="36" fill="#e8c07a" font-size="16" font-family="monospace" letter-spacing="3">YONGNING · ''' + label + '''</text>
<text x="52" y="54" fill="#7fa3a8" font-size="10" font-family="monospace" letter-spacing="2">DECK CUTAWAY / SVG LINKED ASSET</text>
</svg>'''
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(body)

deck('deck-upper', '''
<g fill="none" stroke="#8fd0d6" opacity=".8">
<ellipse cx="805" cy="220" rx="42" ry="46" stroke="#e8c07a"/>
<ellipse cx="805" cy="220" rx="30" ry="33"/>
<path d="M805 174 v92 M763 220 h84" stroke-width="1"/>
<rect x="300" y="174" width="90" height="92" fill="#173c4a" stroke="#e8c07a"/>
<path d="M300 200 h90 M330 174 v92 M360 174 v92"/>
<rect x="145" y="196" width="72" height="48" fill="#173c4a" stroke="#8fd0d6"/>
<path d="M181 196 v48" stroke="#8fd0d6" stroke-width="1"/>
<circle cx="590" cy="220" r="20"/><path d="M590 200 v40 M570 220 h40"/>
<path d="M110 170 q-22 20 0 40 M928 160 q22 20 0 40" stroke="#e8c07a" stroke-width="1.4"/>
</g>
<g stroke="#e8c07a" stroke-width="1.2" opacity=".9">
<path d="M70 220 h-18 M958 220 h18"/>
</g>''', 'UPPER DECK')

deck('deck-main', '''
<g fill="#12313e" stroke="#8fd0d6" opacity=".85">
<rect x="612" y="132" width="156" height="74" rx="8"/>
<rect x="612" y="234" width="156" height="74" rx="8"/>
<rect x="264" y="132" width="180" height="74" rx="8"/>
<rect x="264" y="234" width="180" height="74" rx="8"/>
<path d="M612 170 h156 M612 270 h156 M354 170 h180 M354 270 h180" stroke-width="1"/>
<path d="M680 132 v74 M680 234 v74 M440 132 v74 M440 234 v74" stroke-width="1"/>
<rect x="484" y="186" width="74" height="68" fill="#0b202b" stroke="#e8c07a"/>
<path d="M484 220 h74" stroke="#e8c07a"/>
</g>
<g stroke="#e8c07a" stroke-width="1.1" opacity=".7">
<path d="M250 220 h-56 M470 220 h-36 M590 220 h-64"/>
</g>
<g fill="#0d2633" stroke="#2c5a6e" opacity=".9">
<rect x="170" y="188" width="58" height="64"/><path d="M170 210 h58"/>
</g>''', 'MAIN DECK')

deck('deck-hold', '''
<g fill="#0c222e" stroke="#8fd0d6" opacity=".9">
<rect x="552" y="150" width="122" height="70" rx="5"/>
<rect x="552" y="226" width="122" height="70" rx="5"/>
<rect x="352" y="166" width="112" height="112" rx="5" stroke="#e8c07a"/>
<circle cx="408" cy="222" r="38" fill="#112f3d" stroke="#e8c07a"/>
<path d="M408 184 v76 M370 222 h76" stroke="#8fd0d6" stroke-width="1"/>
<path d="M352 198 h112 M352 246 h112" stroke="#8fd0d6" stroke-width="1"/>
<path d="M300 146 q90 -18 180 0 M300 298 q90 18 180 0" fill="none" stroke="#2c5a6e"/>
<path d="M690 180 h56 v84 h-56Z" fill="#173c4a" stroke="#e8c07a"/>
<path d="M702 192 h32 M702 206 h32 M702 220 h24 M702 234 h32 M702 248 h20" stroke="#8fd0d6" stroke-width="1"/>
</g>
<g fill="none" stroke="#e8c07a" stroke-width="1.2" opacity=".6">
<path d="M220 170 q-30 50 0 100 M760 160 q30 60 0 120"/>
</g>''', 'HOLD / ENGINE')

# ---------- 应用图标 ----------
LOGO = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#0d2431"/><stop offset="1" stop-color="#050c14"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#f3d99f"/><stop offset="1" stop-color="#b5833f"/></linearGradient></defs>
<rect width="512" height="512" rx="86" fill="url(#bg)"/>
<circle cx="256" cy="256" r="204" fill="none" stroke="#2c5a6e" stroke-width="2"/>
<circle cx="256" cy="256" r="184" fill="none" stroke="#8fd0d6" stroke-width="1" opacity=".4"/>
<path d="M118 334 Q190 284 256 292 Q356 304 402 268 Q380 362 286 374 Q188 384 118 334Z" fill="#143646" stroke="#8fd0d6" stroke-width="4"/>
<path d="M236 292 V166" stroke="url(#gold)" stroke-width="12"/>
<path d="M236 186 q52 22 76 62 q-56 -12 -76 -20" fill="#e8c07a"/>
<path d="M236 188 q-44 18 -66 54 q48 -12 66 -18" fill="#c79c58"/>
<path d="M208 350 q48 18 96 0" stroke="#e8c07a" stroke-width="6" fill="none"/>
<circle cx="210" cy="150" r="8" fill="#f3d99f"/>
<text x="256" y="432" text-anchor="middle" fill="#e8c07a" font-size="30" font-family="monospace" letter-spacing="6">ENDLESS</text>
</svg>'''
with open(os.path.join(OUT, 'logo.svg'), 'w', encoding='utf-8') as f:
    f.write(LOGO)

print('generated', len(os.listdir(OUT)), 'svg files in', OUT)
