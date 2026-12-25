"""Build the v1.1.3 standalone Windows app and both offline ZIPs."""
from pathlib import Path
import os
import subprocess
import sys
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
os.chdir(root)
dest = Path(sys.argv[1]).resolve()
dest.mkdir(parents=True, exist_ok=True)
version = '1.1.3'
desktop = 'weishu-desktop-v' + version
exe = dest / (desktop + '.exe')
calc = '卫戍协议计算器.html'
assets = sorted(p for p in Path('lobby-assets').rglob('*') if p.is_file())
pages = ['privacy.html', 'disclaimer.html']
lib = Path('desktop/lib')
core = lib/'Microsoft.Web.WebView2.Core.dll'
forms = lib/'Microsoft.Web.WebView2.WinForms.dll'
compiler = Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'

with tempfile.TemporaryDirectory() as tmp:
    lobby = Path(tmp)/'assets.zip'
    with ZipFile(lobby, 'w', ZIP_DEFLATED, compresslevel=1) as z:
        for path in assets + pages:
            z.write(path)
    subprocess.run([compiler, '/nologo', '/target:winexe', '/platform:x64', '/optimize+',
        '/codepage:65001', r'/win32icon:desktop\app.ico', r'/win32manifest:desktop\app.manifest',
        '/out:'+str(exe), '/r:System.Windows.Forms.dll,System.Drawing.dll,System.IO.Compression.dll',
        '/r:'+str(core), '/r:'+str(forms), '/resource:'+str(core)+',WPC.core.dll',
        '/resource:'+str(forms)+',WPC.winforms.dll',
        r'/resource:desktop\lib\WebView2Loader.dll,WPC.loader.dll',
        '/resource:启动页.html,WPC.start.html', '/resource:'+calc+',WPC.calc.html',
        '/resource:'+str(lobby)+',WPC.lobby.zip',str(Path('desktop/Program.cs'))], check=True)

with ZipFile(dest/(desktop+'.zip'), 'w', ZIP_DEFLATED, compresslevel=1) as z:
    z.write(exe, '卫戍协议终端.exe')
    z.write('卫戍协议终端.exe.config')
    z.writestr('使用说明.txt', '\ufeff解压后运行卫戍协议终端.exe。需要 Windows x64、.NET Framework 4.8 和 WebView2。保留 WPCData 可延续本机设置。')
with ZipFile(dest/('weishu-web-v'+version+'.zip'), 'w', ZIP_DEFLATED, compresslevel=1) as z:
    for path in assets + pages + [calc,'index.html']:
        z.write(path)
for name in [desktop+'.zip','weishu-web-v'+version+'.zip']:
    with ZipFile(dest/name) as z:
        if z.testzip():
            raise RuntimeError(name)
        print(name, len(z.namelist()))
