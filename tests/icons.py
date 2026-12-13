import struct,zlib,math
def chunk(tag,b):
    return struct.pack('>I',len(b))+tag+b+struct.pack('>I',zlib.crc32(tag+b))
for n,name in [(180,'180'),(192,'192'),(512,'512'),(512,'mask')]:
    raw=bytearray()
    for y in range(n):
        raw.append(0)
        for x in range(n):
            r=math.hypot(x-n/2,y-n/2)/n
            color='72edcc' if r<.085 or .145<r<.2 else 'ffffff' if .262<r<.316 else '122638'
            raw.extend(bytes.fromhex(color))
    with open(name+'.png','wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))
