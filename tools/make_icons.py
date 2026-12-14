"""Gera os ícones da PWA a partir do Bit (frame parado), ampliado sem suavizar, sobre o fundo ink.

Uso: python3 tools/make_icons.py   (só biblioteca padrão)
"""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INK = (0x1A, 0x1C, 0x2C)


def read_png(path: Path):
    data = path.read_bytes()
    pos, idat = 8, b""
    while pos < len(data):
        length = struct.unpack(">I", data[pos:pos + 4])[0]
        kind, chunk = data[pos + 4:pos + 8], data[pos + 8:pos + 8 + length]
        if kind == b"IHDR":
            width, height, _, color_type = struct.unpack(">IIBB", chunk[:10])
        elif kind == b"IDAT":
            idat += chunk
        pos += 12 + length
    raw = zlib.decompress(idat)
    bpp = {6: 4, 2: 3}[color_type]
    stride, rows, prev, p = width * bpp, [], bytearray(width * bpp), 0
    for _ in range(height):
        f, line = raw[p], bytearray(raw[p + 1:p + 1 + stride])
        p += 1 + stride
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            b, c = prev[x], (prev[x - bpp] if x >= bpp else 0)
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        rows.append(bytes(line))
        prev = line
    return width, height, bpp, rows


def write_png(path: Path, size: int, pixel) -> None:
    raw = b"".join(b"\x00" + b"".join(bytes(pixel(x, y)) for x in range(size)) for y in range(size))
    chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d) & 0xFFFFFFFF)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def main() -> None:
    _, _, bpp, rows = read_png(ROOT / "public/sprites/bit.png")
    frame = 32
    for size in (192, 512):
        scale = size * 3 // 4 // frame
        offset = (size - frame * scale) // 2

        def pixel(x: int, y: int):
            fx, fy = (x - offset) // scale, (y - offset) // scale
            if 0 <= fx < frame and 0 <= fy < frame and x >= offset and y >= offset:
                px = rows[fy][fx * bpp:fx * bpp + bpp]
                alpha = px[3] if bpp == 4 else 255
                if alpha > 127:
                    return px[:3]
            return INK

        write_png(ROOT / f"public/icons/icon-{size}.png", size, pixel)
        print(f"public/icons/icon-{size}.png")


if __name__ == "__main__":
    main()
