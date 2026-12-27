"""タブレットで遊ぶための配信。同じ Wi-Fi の端末から開く（PC だけで遊ぶなら、index.html を直接開けばよい）。

使い方: python3 serve.py [ポート番号。付けなければ 8000]
        python3 serve.py --cleared                    11本とも攻略ずみで配る（地図に船が来る）
        python3 serve.py --cleared=fold,shadow,tile   書いたゲームだけ攻略ずみで配る（形の島のとびらが開く）

--cleared は、実機での確認用。何本も攻略しないと見られない所（船・とびら）を、本番と同じく地図から入って見る。
  - 配る index.html に、記録を書く <script> を1つ足すだけで、ファイルは変えない
  - ページを開くたびに、書いた状態に戻る（船が来る動きも、とびらが開く動きも、また見られる。そのあとの攻略は、開き直すと消える）
  - 記録は、ポート番号ごとに別になる。いつもの記録を上書きしないように、付けなければ 8001 で配る

python3 -m http.server を使わない理由: ブラウザが前に開いたときの js/ を覚えていて、新しいファイルと混ぜて使うことがある
（iPad で、題名もボタンも出ないまま止まった。2026-12-21）。ここでは js/ の名前のうしろに更新時刻を付けて渡すので、
ファイルを直せば必ず新しいものが読まれる。配るのは index.html と js/ だけ。
"""
import argparse
import http.server
import json
import pathlib
import re
import socket

ROOT = pathlib.Path(__file__).resolve().parent


def games():
    """ゲームの名前と、ボスかどうか。地図の並び（js/island-map-data.js）から読む"""
    text = (ROOT / 'js/island-map-data.js').read_text(encoding='utf-8')
    return {m[1]: bool(m[2]) for m in re.finditer(r"\{ key: '(\w+)', built: true,( boss: true,)?", text)}


def seed(cleared):
    """攻略ずみの記録を書く <script>。名前は js/progress.js と同じ"""
    known = games()
    everything = set(cleared) == set(known)
    # 11本とも攻略ずみなら、とびらはもう開けたあとにして、船だけを来させる
    doors = [k for k, boss in known.items() if boss and everything]
    lines = [f"localStorage.setItem('euclid-islands:{name}', '{json.dumps(keys)}');"
             for name, keys in (('cleared', cleared), ('perfect', []), ('doors-seen', doors), ('ending-seen', []))]
    return '<script>try { ' + ' '.join(lines) + ' } catch (e) { /* 保存できないブラウザ */ }</script>\n'


def page(cleared=None):
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    html = re.sub(r'src="(js/[\w-]+\.js)"', lambda m: f'src="{m[1]}?v={(ROOT / m[1]).stat().st_mtime_ns}"', html)
    if cleared:
        at = html.index('<script src="js/')
        html = html[:at] + seed(cleared) + html[at:]
    return html.encode()


class Handler(http.server.BaseHTTPRequestHandler):
    cleared = None

    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ('/', '/index.html'):
            self.reply(200, 'text/html; charset=utf-8', page(self.cleared))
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


def arguments(argv=None):
    parser = argparse.ArgumentParser(description='タブレットで遊ぶための配信')
    parser.add_argument('port', nargs='?', type=int, help='ポート番号（付けなければ 8000。--cleared のときは 8001）')
    parser.add_argument('--cleared', nargs='?', const='all', metavar='名前,名前',
                        help='攻略ずみの状態で配る（確認用）。名前を付けなければ11本とも。例: --cleared=fold,shadow,tile')
    args = parser.parse_args(argv)
    if args.cleared is not None:
        known = list(games())
        args.cleared = known if args.cleared == 'all' else args.cleared.split(',')
        wrong = [k for k in args.cleared if k not in known]
        if wrong:
            parser.error(f'--cleared に無い名前: {", ".join(wrong)}（使える名前: {", ".join(known)}）')
    args.port = args.port or (8001 if args.cleared else 8000)
    return args


if __name__ == '__main__':
    args = arguments()
    Handler.cleared = args.cleared
    with Server(('', args.port), Handler) as server:
        print(f'タブレットで開く: http://{my_address()}:{args.port}/ （止めるときは Ctrl+C）', flush=True)
        if args.cleared:
            print(f'攻略ずみで配る: {", ".join(args.cleared)}（ページを開くたびに、この状態に戻る）', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()
