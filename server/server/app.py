import os, sqlite3, json, re
from pathlib import Path
import base64, gzip, hashlib
from aiohttp import web, ClientSession, DummyCookieJar, ClientTimeout, ClientError
from multidict import CIMultiDict

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DATA = Path(os.environ['TACT_DATA'])
DATA.mkdir(parents=True,exist_ok=True)
PORT = int(os.getenv('TACT_PORT','18190'))
LOCAL_ORIGIN = f'http://127.0.0.1:{PORT}'
ORIGIN = (os.getenv('TACT_PUBLIC_ORIGIN') or LOCAL_ORIGIN).rstrip('/')
ALLOWED_HOSTS = {ORIGIN.split('://',1)[-1], f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
ALLOWED_ORIGINS = {ORIGIN, LOCAL_ORIGIN}
BASE = (os.getenv('TACT_BASE_PATH') or '').rstrip('/')
HALO = (os.getenv('TACT_HALO_URL') or ('http://127.0.0.1:'+str(int(os.getenv('HALO_PORT','18191'))))).rstrip('/')
HALO_AUTHORIZATION = os.getenv('TACT_HALO_AUTHORIZATION','')
# Keep the offline bundle untouched. Split its embedded JSON images at startup.
assets = DATA/'images'
assets.mkdir(exist_ok=True)
def unpack(match):
    blob=base64.b64decode(match[2],validate=True)
    name=hashlib.sha256(blob).hexdigest()+'.'+match[1].decode()
    path=assets/name
    if not path.exists():
        path.write_bytes(blob)
    return b'/tact-images/'+name.encode()

def build():
    page=(ROOT/'index.html').read_bytes()
    page=re.sub(rb'data:image/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)',unpack,page)
    old_privacy_footer='<p><b>本机数据与隐私</b>：本站是纯静态前端，没有账号系统、后台数据库或自有统计脚本；主题、通行证、大厅背景与音乐设置、夯拉榜等仅保存在当前浏览器本地，不会由本站代码上传。托管平台可能按其自身规则记录常规访问日志；点击外部链接、下载软件或进入微信打赏后会受对应平台隐私政策约束。本站不提供游戏下载、充值、代练等商业服务，也不收集个人信息。</p>'.encode('utf-8')
    online_privacy_footer='<p><b>本机数据与隐私（云端预览）</b>：计算、图鉴、大厅设置与夯拉榜默认只保存在当前浏览器；仅当你主动登录 Halo 并点击「上传通行证」时，服务器才会保存你选择的昵称、盟约、干员、皮肤与配色，提交反馈还会保存账号名与正文，管理员公告会公开展示。删除云存档可移除服务器上的通行证；计算历史与阵容不会上传。详细说明见 <a href="/privacy.html">云端预览隐私说明</a>。</p>'.encode('utf-8')
    if old_privacy_footer in page:
        page=page.replace(old_privacy_footer,online_privacy_footer,1)
    else:
        footer_re=re.compile(r'<p><b>本机数据与隐私</b>：.*?</p>'.encode('utf-8'),re.S)
        page=footer_re.sub(lambda m: online_privacy_footer,page,count=1)
    page=page.replace(b'</head>',f'<script src="{BASE}/tact-entry.js"></script></head>'.encode(),1)
    (DATA/'home.html').write_bytes(page)
    (DATA/'home.html.gz').write_bytes(gzip.compress(page,compresslevel=6))
build()
db = sqlite3.connect(DATA/'tact.sqlite')
db.row_factory = sqlite3.Row
db.executescript("""
CREATE TABLE IF NOT EXISTS saves(owner TEXT PRIMARY KEY,body TEXT,stamp TEXT);
CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,owner TEXT,body TEXT,stamp TEXT,done INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY,body TEXT,stamp TEXT);
""")
clock = "strftime('%Y-%m-%d %H:%M','now','+8 hours')"

@web.middleware
async def guard(r,handler):
    if r.host not in ALLOWED_HOSTS:
        raise web.HTTPForbidden()
    if r.path.startswith('/tact/') and r.method!='GET':
        if r.headers.get('Origin') not in ALLOWED_ORIGINS or r.content_type!='application/json':
            raise web.HTTPForbidden()
    return await handler(r)

async def client(app):
    async with ClientSession(cookie_jar=DummyCookieJar(),auto_decompress=False,
                             timeout=ClientTimeout(total=60)) as session:
        app['client']=session
        yield

async def identity(r):
    headers={'Cookie':r.headers.get('Cookie',''),'Accept-Encoding':'identity'}
    if HALO_AUTHORIZATION:
        headers['Authorization']=HALO_AUTHORIZATION
    async with r.app['client'].get(HALO+'/apis/api.console.halo.run/v1alpha1/users/-',
                                    headers=headers,allow_redirects=False) as resp:
        if resp.status!=200:
            raise web.HTTPServiceUnavailable()
        info=await resp.json()
    meta=info['user']['metadata']
    name=meta['name']
    if name=='anonymousUser':
        return '', '', False, ''
    owner=name+'@'+meta['creationTimestamp']
    admin=any(x['metadata']['name']=='super-role' for x in info['roles'])
    display=str((info['user'].get('spec') or {}).get('displayName') or name)
    return name,owner,admin,display

def rows(sql,args=()):
    return [dict(x) for x in db.execute(sql,args)]

def clean_pass(p):
    if set(p)!={'name','covs','op','skin','lc'} or not isinstance(p['covs'],list) or len(p['covs'])>2:
        raise web.HTTPBadRequest()
    for v in [p['name'],*p['covs'],p['op'],p['skin'],p['lc']]:
        if type(v)!=str or len(v)>100 or re.search(r"""[<>"'&\x00-\x1f]""",v):
            raise web.HTTPBadRequest()
    if not (re.fullmatch(r'[\w-]+',p['op']) and re.fullmatch(r'[\w@#.-]*',p['skin'])
            and re.fullmatch('#[0-9a-fA-F]{6}',p['lc']) and 0<len(p['name'])<=14):
        raise web.HTTPBadRequest()
    return json.dumps(p,ensure_ascii=False)

def account_pass_name(display):
    # 通行证名字绑定 Halo 账号显示名，仅去掉旧通行证模板不接受的控制/标记字符。
    return re.sub(r"""[<>"'&\x00-\x1f]""",'',display).strip()[:14] or '博士#0001'

async def api(r):
    try:
        name,owner,admin,display=await identity(r)
    except (ClientError,TimeoutError,KeyError,ValueError):
        raise web.HTTPServiceUnavailable()
    action=r.match_info['action']
    if r.method=='POST':
        if not owner or (action in ('publish','resolve') and not admin):
            raise web.HTTPForbidden()
        try:
            data=await r.json()
        except ValueError:
            raise web.HTTPBadRequest()
        if not isinstance(data,dict):
            raise web.HTTPBadRequest()
        with db:
            if action=='save':
                data=dict(data); data['name']=account_pass_name(display)
                db.execute(f'REPLACE INTO saves VALUES(?,?,{clock})',(owner,clean_pass(data)))
            elif action=='remove':
                db.execute('DELETE FROM saves WHERE owner=?',(owner,))
            elif action=='resolve' and type(data.get('id'))==int:
                db.execute('UPDATE feedback SET done=1 WHERE id=?',(data['id'],))
            elif action in ('publish','feedback'):
                body=data.get('body')
                if type(body)!=str or len(body)>300 or not body.strip():
                    raise web.HTTPBadRequest()
                if action=='publish':
                    db.execute(f'INSERT INTO news(body,stamp) VALUES(?,{clock})',(body.strip(),))
                else:
                    if rows('SELECT count(*) n FROM feedback WHERE owner=? AND done=0',(owner,))[0]['n']>=5:
                        raise web.HTTPTooManyRequests()
                    db.execute(f'INSERT INTO feedback(owner,body,stamp) VALUES(?,?,{clock})',(owner,body.strip()))
            else:
                raise web.HTTPBadRequest()
    elif action!='state' or r.method!='GET':
        raise web.HTTPNotFound()
    state=dict(name=name,displayName=display,admin=admin,news=rows('SELECT * FROM news ORDER BY id DESC LIMIT 3'))
    if owner:
        saves=rows('SELECT body,stamp FROM saves WHERE owner=?',(owner,))
        for item in saves:
            try:
                pass_body=json.loads(item['body'])
                pass_body['name']=account_pass_name(display)
                item['body']=json.dumps(pass_body,ensure_ascii=False)
            except (ValueError,TypeError,KeyError):
                pass
        state['save']=saves
        state['messages']=rows('SELECT id,body,stamp,done FROM feedback WHERE owner=? ORDER BY id DESC LIMIT 10',(owner,))
    if admin:
        state['pending']=rows('SELECT id,owner,body,stamp FROM feedback WHERE done=0 ORDER BY id LIMIT 100')
        state['counts']=rows('SELECT (SELECT count(*) FROM saves) saves,(SELECT count(*) FROM feedback WHERE done=0) pending,(SELECT count(*) FROM news) news')[0]
    return web.json_response(state,headers={'Cache-Control':'no-store'})

hop={'connection','keep-alive','transfer-encoding','upgrade','proxy-authorization','proxy-authenticate','te','trailer'}
async def proxy(r):
    if r.path in ('/','/index.html'):
        return web.FileResponse(DATA/'home.html',headers={'Cache-Control':'no-cache'})
    if r.path=='/privacy.html':
        return web.FileResponse(HERE/'privacy.html',headers={'Cache-Control':'no-cache'})
    if r.path=='/privacy-static.html':
        return web.FileResponse(ROOT/'privacy.html',headers={'Cache-Control':'no-cache'})
    if r.path=='/disclaimer.html':
        return web.FileResponse(ROOT/'disclaimer.html',headers={'Cache-Control':'no-cache'})
    if r.path in ('/robots.txt','/sitemap.xml'):
        return web.FileResponse(ROOT/r.path[1:],headers={'Cache-Control':'no-cache'})
    if r.path in ('/terminal','/tact-entry.js'):
        return web.FileResponse(HERE/('portal.html' if r.path=='/terminal' else 'entry.js'))
    headers=CIMultiDict((k,v) for k,v in r.headers.items() if k.lower() not in hop and k.lower()!='authorization' and
                        not k.lower().startswith(('forwarded','x-forwarded','x-real-ip')))
    try:
        async with r.app['client'].request(r.method,HALO+r.rel_url.raw_path_qs,headers=headers,
                data=await r.read(),allow_redirects=False) as res:
            out=CIMultiDict((k,v) for k,v in res.headers.items() if k.lower() not in hop)
            if 'Location' in out and out['Location'].startswith(HALO+'/'):
                out['Location']=ORIGIN+out['Location'][len(HALO):]
            stream=web.StreamResponse(status=res.status,headers=out)
            await stream.prepare(r)
            async for block in res.content.iter_chunked(65536):
                await stream.write(block)
            return stream
    except (ClientError,TimeoutError):
        raise web.HTTPBadGateway(text='Halo 正在启动，请稍后刷新。')

app=web.Application(middlewares=[guard],client_max_size=16*1024**2)
app.cleanup_ctx.append(client)
app.router.add_static('/tact-images/',assets)
app.router.add_static('/lobby-assets/',ROOT/'lobby-assets')
app.router.add_route('*','/tact/{action}',api)
app.router.add_route('*','/{rest:.*}',proxy)
web.run_app(app,host='127.0.0.1',port=PORT,access_log=None)
