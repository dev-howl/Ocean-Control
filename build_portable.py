#!/usr/bin/env python3
"""Build local portable release from official, SHA-256 verified Node runtime archives.
Usage on macOS: python3 build_portable.py /path/to/verified-downloads /path/to/output
The archive files and official SHASUMS256.txt must already be in the download folder.
No network calls, no user configuration, and no private ledger are copied.
"""
import sys, pathlib, hashlib, tarfile, zipfile, shutil, plistlib, subprocess, re, math, os
from PIL import Image, ImageDraw
SRC=pathlib.Path(__file__).resolve().parent
DOWNLOAD=pathlib.Path(sys.argv[1]).resolve();OUT=pathlib.Path(sys.argv[2]).resolve();OUT.mkdir(parents=True,exist_ok=True)
NODE_VERSION='24.24.0'; VERSION='0.8'; MANIFEST=dict((n.strip(),h) for h,n in (line.split(None,1) for line in (DOWNLOAD/'SHASUMS256.txt').read_text().splitlines() if line.strip()))
ARCHIVES={a:f'node-v{NODE_VERSION}-{a}'+('.zip' if a.startswith('win-') else '.tar.xz') for a in ('win-x64','win-arm64','darwin-x64','darwin-arm64')}
for arch,name in ARCHIVES.items():
 p=DOWNLOAD/name;digest=hashlib.file_digest(p.open('rb'),'sha256').hexdigest();assert digest==MANIFEST[name],name;print('Verified official archive',name,digest[:12])
RUNTIME=OUT/'runtime-cache';RUNTIME.mkdir(exist_ok=True)
for arch,name in ARCHIVES.items():
 p=DOWNLOAD/name;prefix=f'node-v{NODE_VERSION}-{arch}';dst=RUNTIME/arch;dst.mkdir(exist_ok=True);binary=dst/('node.exe' if arch.startswith('win-') else 'node');license=dst/'Node-LICENSE.txt'
 if arch.startswith('win-'):
  with zipfile.ZipFile(p) as z:
   for member,target in [(prefix+'/node.exe',binary),(prefix+'/LICENSE',license)]:
    with z.open(member) as f, target.open('wb') as o:shutil.copyfileobj(f,o)
 else:
  with tarfile.open(p,'r:xz') as t:
   for member,target in [(prefix+'/bin/node',binary),(prefix+'/LICENSE',license)]:
    f=t.extractfile(member);assert f
    with target.open('wb') as o:shutil.copyfileobj(f,o)
  binary.chmod(0o755)
 assert license.stat().st_size>10000;print('Extracted',arch,binary.stat().st_size)
FILES=['server.mjs','demo.mjs','project_identity.mjs','portable-launch.mjs','launch.mjs','README.md','WINDOWS-KURULUM.md','package.json'];FILES.extend(str(x.relative_to(SRC)) for folder in ['public','adapters'] for x in (SRC/folder).glob('*') if x.is_file())
def app_src(target):
 for name in FILES:
  f=SRC/name
  dest=target/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,dest)
def source_notice(arch):
 name=ARCHIVES[arch];return f'Node.js {NODE_VERSION}\nOfficial source: https://nodejs.org/dist/v{NODE_VERSION}/{name}\nSHA-256 of original archive: {MANIFEST[name]}\nNode.js executable and license retained from verified archive. npm is not bundled or needed.\n'
quick_win='''OCEAN CONTROL 0.8 — WINDOWS\n\n1. ZIP dosyasının tamamını bir klasöre çıkarın.\n2. Start Ocean Control.cmd dosyasına çift tıklayın.\n\nNode.js veya npm kurmanız gerekmez. Tarayıcı paneli açılır. Komut penceresini açık bırakın. Panelde İzlemeyi durdur düğmesine basarak veya pencereyi kapatarak durdurabilirsiniz.\n\nGerçek kayıtları okumadan örnek paneli görmek için Try Demo.cmd dosyasına çift tıklayın.\n\nVerileriniz %LOCALAPPDATA%\\Ocean Control klasöründe kalır. Yeni sürümü çıkardığınızda notlar ve ekran görüntüleri kaybolmaz. Git dosya incelemesi için Git for Windows isteğe bağlıdır.\n\nWindows cihazında canlı uçtan uca doğrulama henüz yapılmadı; bu paket test sürümüdür. Yalnızca resmî olarak paylaşılan paketi kullanın ve Windows güvenlik uyarılarını görmezden gelmeyin.\n\nEN: Extract the entire ZIP, double-click Start Ocean Control.cmd. No separate Node/npm installation. Keep the console window open; use Stop monitor or close it to stop. Use Try Demo.cmd for fictional data only. This is a Windows test build pending native end-to-end verification.\n'''
for arch in ('win-x64','win-arm64'):
 folder=OUT/f'Ocean-Control-{arch}-staging'/'Ocean Control';folder.mkdir(parents=True,exist_ok=True);app_src(folder/'app');rt=folder/'runtime';rt.mkdir(exist_ok=True);shutil.copy2(RUNTIME/arch/'node.exe',rt/'node.exe');shutil.copy2(RUNTIME/arch/'Node-LICENSE.txt',rt/'Node-LICENSE.txt');(rt/'RUNTIME-SOURCE.txt').write_text(source_notice(arch));
 cmd='''@echo off\nchcp 65001 >nul\ncd /d "%~dp0"\nif not exist "%~dp0runtime\\node.exe" (\n  echo Please extract the entire ZIP first. / ZIP dosyasının tamamını çıkarın.\n  pause\n  exit /b 1\n)\n"%~dp0runtime\\node.exe" "%~dp0app\\portable-launch.mjs" %*\nif errorlevel 1 pause\n''';(folder/'Start Ocean Control.cmd').write_bytes(cmd.replace('\n','\r\n').encode());(folder/'Try Demo.cmd').write_bytes('@echo off\r\ncall "%~dp0Start Ocean Control.cmd" --demo\r\n'.encode());(folder/'BASLA-START.txt').write_text(quick_win)
 dest=OUT/f'Ocean-Control-0.8-Windows-{arch.split("-")[1]}.zip';
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
  for f in sorted(folder.rglob('*')):
   if f.is_file():z.write(f,str(pathlib.Path('Ocean Control')/f.relative_to(folder)))
 with zipfile.ZipFile(dest) as z:assert z.testzip() is None
 print('Packaged',dest.name,dest.stat().st_size)
# Universal macOS application contains both original CPU-specific Node executables.
mac=OUT/'macOS-staging';mac.mkdir(exist_ok=True);app=mac/'Ocean Control.app';res=app/'Contents/Resources';exe=app/'Contents/MacOS';rt=res/'runtime';exe.mkdir(parents=True,exist_ok=True);rt.mkdir(parents=True,exist_ok=True);app_src(res/'app')
for arch in ('darwin-arm64','darwin-x64'):
 name='node-'+arch.split('-')[1];shutil.copy2(RUNTIME/arch/'node',rt/name);(rt/name).chmod(0o755);shutil.copy2(RUNTIME/arch/'Node-LICENSE.txt',rt/(name+'-LICENSE.txt'));(rt/(name+'-SOURCE.txt')).write_text(source_notice(arch))
script='''#!/bin/zsh\nset -u\nBASE="$(cd "$(dirname "$0")/../Resources" && pwd)"\nARCH=$(/usr/bin/uname -m)\nif [[ "$ARCH" == arm64 ]]; then NODE="$BASE/runtime/node-arm64"; else NODE="$BASE/runtime/node-x64"; fi\n"$NODE" "$BASE/app/portable-launch.mjs" --background "$@"\nRESULT=$?\nif [[ $RESULT -ne 0 && "$*" != *--no-open* ]]; then /usr/bin/osascript -e 'display alert "Ocean Control" message "Panel başlatılamadı / Dashboard could not start. Check whether another Ocean Control instance is running."'; fi\nexit $RESULT\n''';(exe/'OceanControl').write_text(script);(exe/'OceanControl').chmod(0o755)
plist={'CFBundleExecutable':'OceanControl','CFBundleIdentifier':'com.oceanlovers.control.portable','CFBundleName':'Ocean Control','CFBundleDisplayName':'Ocean Control','CFBundlePackageType':'APPL','CFBundleShortVersionString':VERSION,'CFBundleVersion':'1','LSUIElement':True,'CFBundleIconFile':'OceanControl.icns','LSMinimumSystemVersion':'12.0'}
with (app/'Contents/Info.plist').open('wb') as f:plistlib.dump(plist,f)
# Original rounded Ocean mark, drawn at high resolution to match the dashboard's identity.
N=1024;img=Image.new('RGBA',(N,N),(0,0,0,0));mask=Image.new('L',(N,N));md=ImageDraw.Draw(mask);md.rounded_rectangle((45,45,N-45,N-45),radius=210,fill=255);grad=Image.new('RGB',(N,N));pix=grad.load()
for y in range(N):
 for x in range(N):
  f=min(1,max(0,(x*.45+y*.6)/N));pix[x,y]=(int(9+15*f),int(31+91*f),int(54+66*f))
img.paste(grad,(0,0),mask);draw=ImageDraw.Draw(img);draw.rounded_rectangle((48,48,N-48,N-48),radius=207,outline=(99,215,193,245),width=10)
for off,col in [(-55,(169,251,228,255)),(125,(141,218,250,255))]:
 pts=[]
 for k in range(330):
  a=2*math.pi*k/329;xx=390*math.cos(a);yy=170*math.sin(a);ang=-math.pi/6;pts.append((512+xx*math.cos(ang)-yy*math.sin(ang),512+off+xx*math.sin(ang)+yy*math.cos(ang)))
 draw.line(pts,fill=col,width=27,joint='curve')
icons=OUT/'OceanControl.iconset';icons.mkdir(exist_ok=True)
for size in (16,32,128,256,512):
 for scale in (1,2):img.resize((size*scale,size*scale),Image.Resampling.LANCZOS).save(icons/(f'icon_{size}x{size}'+('@2x' if scale==2 else '')+'.png'))
subprocess.run(['/usr/bin/iconutil','-c','icns',str(icons),'-o',str(res/'OceanControl.icns')],check=True)
# Do not replace code signatures of already valid official executables; ad-hoc sign only if needed.
for f in rt.glob('node-*'):
 if f.is_file() and f.suffix not in ('.txt',):
  check=subprocess.run(['/usr/bin/codesign','--verify','--strict',str(f)],capture_output=True)
  if check.returncode:subprocess.run(['/usr/bin/codesign','--force','--sign','-',str(f)],check=True)
subprocess.run(['/usr/bin/codesign','--force','--sign','-',str(app)],check=True);subprocess.run(['/usr/bin/codesign','--verify','--deep','--strict',str(app)],check=True)
if not (mac/'Applications').exists(): (mac/'Applications').symlink_to('/Applications')
(mac/'BASLA-START.txt').write_text('''OCEAN CONTROL 0.8 — macOS\n\n1. Ocean Control uygulamasını Applications / Uygulamalar klasörüne sürükleyin.\n2. Uygulamalar içindeki Ocean Control’ü açın. Tarayıcıda panel görünür.\n\nApple Silicon ve Intel Mac desteklenir. Node.js, npm veya terminal gerekmez. Panelin sağ üstündeki İzlemeyi durdur düğmesi yalnızca yerel paneli durdurur.\n\nBilgiler ~/Library/Application Support/Ocean Control klasöründe kalır. Yeni sürümü yüklediğinizde kayıtlarınız korunur.\n\nBu önizleme paketi yerel olarak ad-hoc imzalanmıştır; henüz Apple Developer ID ile imzalanıp noter onayı (notarization) alınmamıştır. Kamuya açık dağıtımdan önce bu adım tamamlanmalıdır. macOS güvenlik uyarılarını görmezden gelmeyin.\n\nEN: Drag Ocean Control to Applications and open it. No separate runtime installation. This preview is ad-hoc signed, not notarized for public distribution.\n''')
dmg=OUT/'Ocean-Control-0.8-macOS-Universal.dmg';subprocess.run(['/usr/bin/hdiutil','create','-ov','-volname','Ocean Control','-srcfolder',str(mac),'-format','UDZO',str(dmg)],check=True);subprocess.run(['/usr/bin/hdiutil','verify',str(dmg)],check=True);print('Packaged',dmg.name,dmg.stat().st_size)
