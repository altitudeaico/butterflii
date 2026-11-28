import pathlib, subprocess, json, sys, re, base64, tempfile
root=pathlib.Path('dist-public')
files=[p for p in root.rglob('*') if p.suffix.lower() in ('.jpg','.jpeg','.png','.webp','.svg')]
with tempfile.TemporaryDirectory() as tmp:
    for html in root.rglob('*.html'):
        for i,m in enumerate(re.finditer(r'data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)',html.read_text())):
            p=pathlib.Path(tmp)/f'{html.stem}-{i}.{m[1]}'
            p.write_bytes(base64.b64decode(m[2],validate=True));files.append(p)
    findings=[]
    for p in files:
        result=subprocess.run(['exiftool','-j','-G1','-a',str(p)],check=True,capture_output=True,text=True)
        tags=json.loads(result.stdout)[0]
        risky=[k for k in tags if re.search(r'GPS|Location|City|Country|Owner|Artist|Author|Creator|SerialNumber|Person|Comment|Description|Keywords|History|DateTimeOriginal|CreateDate',k,re.I) and not k.startswith(('File:','System:','ExifTool:','Composite:'))]
        if risky: findings.append((p.name,risky))
    print(f'Audited {len(files)} staged and embedded images')
    for name,tags in findings: print(name, ', '.join(tags))
    if findings: sys.exit('Review or remove potentially identifying metadata before release')
