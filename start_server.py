#!/usr/bin/env python3
# 《无尽的开船》本地服务器：PWA 与外部 SVG 需要 http://localhost 而不是 file://
import http.server
import socketserver
import os
import sys

PORT = int(os.environ.get('PORT', '8000'))
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # 开发时不要让浏览器缓存 HTML / JS，避免改动后看到旧版本。
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Service-Worker-Allowed', '/')
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write("%s - %s\n" % (self.address_string(), fmt % args))

print('无尽的开船 · 本地服务器')
print('打开 http://localhost:%d' % PORT)
print('PWA 安装与 Service Worker 需要 localhost 或 HTTPS。按 Ctrl+C 停止。')
with socketserver.ThreadingTCPServer(('0.0.0.0', PORT), Handler) as httpd:
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止。')
