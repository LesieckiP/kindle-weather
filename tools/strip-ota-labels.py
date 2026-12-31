# Usage: strip.py in.bin key.pem out.bin : drop OTA metadata strings, re-sign; payload untouched
import sys,struct,hashlib,subprocess,os,io,tarfile
src,key,out=sys.argv[1:4]
T=bytes((((x^0x7A)>>4)|((x^0x7A)<<4))&255 for x in range(256))
def parse(d):
    assert d[:4]==b'SP01' and d[4:8]==bytes(4)
    b=d[192:]; assert b[:4]==b'FD04'
    n=struct.unpack('<H',b[20:22])[0]; m=22+2*n+2; md5=b[m:m+32].translate(T).decode(); o=m+32
    k=struct.unpack('<H',b[o:o+2])[0]; p=o+2
    for _ in range(k): p+=2+struct.unpack('>H',b[p:p+2])[0]
    pay=b[p:]; assert hashlib.md5(pay.translate(T)).hexdigest()==md5,'payload md5'
    return b[:o],k,pay
d=open(src,'rb').read(); head,k,pay=parse(d)
inner=head+b'\0\0'+pay; open(out+'.tmp','wb').write(inner)
sig=subprocess.run(['openssl','dgst','-sha256','-sign',key,out+'.tmp'],check=True,capture_output=True).stdout; os.remove(out+'.tmp')
assert len(sig)==128
open(out,'wb').write(d[:64]+sig+inner)
h2,k2,p2=parse(open(out,'rb').read()); assert h2==head and k2==0 and p2==pay
names=tarfile.open(fileobj=io.BytesIO(pay.translate(T)),mode='r:gz').getnames()
print(os.path.basename(out),'labels',k,'->',k2,'| payload identical, md5 ok | files',len(names),names[:8])
