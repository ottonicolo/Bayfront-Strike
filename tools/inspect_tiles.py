import subprocess,requests,io,zipfile,time
URL='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1671676915450_88604/FeatureServer/0/query'
def sources():
    q=dict(geometry='114.178,22.302,114.183,22.306',geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects',outFields='SHEETNO,Format_glTF,REVISIONDATE',returnGeometry='false',f='json')
    rows=requests.get(URL,params=q,timeout=25).json()['features']
    return {i['attributes']['SHEETNO']:i['attributes']['Format_glTF'] for i in rows}
def part(url,span):
    for i in range(4):
        try:
            r=subprocess.run(['curl','-fsSL','--max-time','160','--max-filesize','67108864','-r',span,'-D','-',url],capture_output=True)
            if r.returncode: raise ValueError(r.returncode)
            head,body=r.stdout.split(b'\r\n\r\n',1)
            while body.startswith(b'HTTP/'): head,body=body.split(b'\r\n\r\n',1)
            start=int(head.lower().split(b'content-range: bytes ')[1].split(b'-')[0])
            if not span.startswith('-') and start!=int(span.split('-')[0]): raise ValueError('offset')
            return start,body
        except Exception as e:
            print('retry',str(e)[:20],flush=True)
            time.sleep(i+1)
    raise RuntimeError(span)
def directory(url):
    start,raw=part(url,'-524288')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        return {m.filename:[m.header_offset+start,m.compress_size,m.file_size,m.CRC] for m in z.infolist() if not m.is_dir()}
