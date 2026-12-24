"""タブレットで遊ぶための配信。同じ Wi-Fi の端末から開く（PC だけで遊ぶなら、index.html を直接開けばよい）。

使い方: python3 serve.py [ポート番号。付けなければ 8000]

python3 -m http.server を使わない理由: ブラウザが前に開いたときの js/ を覚えていて、新しいファイルと混ぜて使うことがある
（iPad で、題名もボタンも出ないまま止まった。2026-12-21）。ここでは js/ の名前のうしろに更新時刻を付けて渡すので、
ファイルを直せば必ず新しいものが読まれる。配るのは index.html と js/ だけ。
"""
import http.server
import pathlib
import re
import socket
import sys

ROOT = pathlib.Path(__file__).resolve().parent


def page():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    return re.sub(r'src="(js/[\w-]+\.js)"', lambda m: f'src="{m[1]}?v={(ROOT / m[1]).stat().st_mtime_ns}"', html).encode()


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ('/', '/index.html'):
            self.reply(200, 'text/html; charset=utf-8', page())
        elif re.fullmatch(r'/js/[\w-]+\.js', path) and (ROOT / path[1:]).is_file():
            self.reply(200, 'text/javascript; charset=utf-8', (ROOT / path[1:]).read_bytes())
        else:
            self.reply(404, 'text/plain; charset=utf-8', b'not found')

    def reply(self, status, kind, body):
        self.send_response(status)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # 既定の5では、js/ を一度に取りに来たときに待たせる


def my_address():
    # 外へ出るときに使う住所を調べる（UDP なので、実際には何も送らない）
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(('192.0.2.1', 9))
            return s.getsockname()[0]
        except OSError:
            return 'localhost'


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    with Server(('', port), Handler) as server:
        print(f'タブレットで開く: http://{my_address()}:{port}/ （止めるときは Ctrl+C）', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()
