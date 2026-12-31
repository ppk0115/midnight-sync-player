from pathlib import Path
from shutil import copytree,copy2
from zipfile import ZipFile,ZIP_DEFLATED

root=Path(__file__).resolve().parent
dist=root/'dist'
target=dist/'MidnightCue-v0.9'
runtime=root/'node_modules/electron/dist'
assets='index.html style.css layout.css layout.js app.js controls.js catalog.js probe.cjs remote.js hls.min.js hls-LICENSE.txt demo.mp4 desktop.cjs preload.cjs package.json'.split()
if not (runtime/'electron.exe').is_file():
    raise SystemExit('Run npm ci and npm start first')
copytree(runtime,target,dirs_exist_ok=True,ignore=lambda path,names:{'default_app.asar','electron.exe'})
copy2(runtime/'electron.exe',target/'MidnightCue.exe')
app=target/'resources/app'
app.mkdir(parents=True,exist_ok=True)
for name in assets:
    copy2(root/name,app/name)
copy2(root/'README.md',target/'README.md')
copy2(root/'LICENSE',target/'MidnightCue-LICENSE.txt')
with ZipFile(dist/'MidnightCue-v0.9-Windows-x64.zip','w',ZIP_DEFLATED,compresslevel=3) as z:
    for path in target.rglob('*'):
        if path.is_file():
            z.write(path,path.relative_to(dist))
with ZipFile(dist/'MidnightCue-v0.9-source.zip','w',ZIP_DEFLATED) as z:
    for name in assets+'LICENSE server.py start.cmd package-lock.json README.md QA.md 项目说明与开发交接.md test_browser.py test_desktop.cjs package_release.py qa/test-clips.cjs qa/test-layout.py qa/test-fullscreen.cjs qa/easy-web.cjs qa/report.json'.split():
        z.write(root/name,name)
for path in dist.glob('MidnightCue-v0.9-*.zip'):
    with ZipFile(path) as z:
        assert z.testzip() is None
        print(path.name,path.stat().st_size)
