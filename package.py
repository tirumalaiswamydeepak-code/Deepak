#!/usr/bin/env python3
from pathlib import Path
import zipfile,shutil,subprocess,sys
root=Path(__file__).parent
out=root.parent/'out'
out.mkdir(exist_ok=True)
subprocess.run([sys.executable,str(root/'build.py')],check=True)
index=root/'dist/index.html'
def zipout(name,files):
    with zipfile.ZipFile(out/name,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p,arc in files:z.write(p,arc)
shutil.copyfile(index,out/'Deepaks_HDD_V32_0.html')
app="Deepak's HDD Engineering Sheets V3.2.0.app/Contents/"
zipout('Deepaks_HDD_V32_0_Mac.zip',[(index,app+'Resources/index.html'),(root/'platform/apple/AppIcon.icns',app+'Resources/AppIcon.icns'),(root/'platform/apple/HDDLauncher',app+'MacOS/HDDLauncher'),(root/'platform/apple/Info.plist',app+'Info.plist'),(root/'README.md','README.md')])
zipout('Deepaks_HDD_V32_0_Windows.zip',[(index,'index.html'),(root/'platform/Start_HDD_V32.cmd','Start_HDD_V32.cmd'),(root/'README.md','README.md')])
zipout('Deepaks_HDD_V32_0_iPhone_PWA.zip',[(index,'index.html'),(root/'README.md','README.md')]+[(p,p.name) for p in sorted((root/'platform/pwa').iterdir())])
zipout('Deepaks_HDD_V32_0_Source.zip',[(p,str(p.relative_to(root))) for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts])
shutil.copyfile(root/'README.md',out/'Deepaks_HDD_V32_0_Installation_and_Update_Guide.md')
shutil.copyfile(root/'TEST_RESULTS.txt',out/'Deepaks_HDD_V32_0_Test_Results.txt')
