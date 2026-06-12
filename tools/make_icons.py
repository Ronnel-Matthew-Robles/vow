#!/usr/bin/env python3
"""Generate Vow extension icons as PNGs with no image libraries.

Deep indigo rounded square with a parchment V mark drawn as two strokes.
Rendered with 3x supersampling for smooth edges.
"""
import struct
import zlib
import os

INDIGO = (46, 42, 94)
INDIGO_EDGE = (38, 35, 80)
PARCHMENT = (250, 247, 240)
GOLD = (200, 162, 75)

SIZES = [16, 32, 48, 128]
SS = 3  # supersample factor


def png_chunk(tag, data):
    chunk = tag + data
    return struct.pack('>I', len(data)) + chunk + struct.pack('>I', zlib.crc32(chunk))


def write_png(path, size, pixels):
    """pixels: list of rows, each row list of (r, g, b, a)."""
    raw = b''.join(
        b'\x00' + b''.join(struct.pack('BBBB', *px) for px in row) for row in pixels
    )
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(png_chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)))
        f.write(png_chunk(b'IDAT', zlib.compress(raw, 9)))
        f.write(png_chunk(b'IEND', b''))


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    seg_len2 = vx * vx + vy * vy
    t = 0.0 if seg_len2 == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / seg_len2))
    dx, dy = px - (ax + t * vx), py - (ay + t * vy)
    return (dx * dx + dy * dy) ** 0.5


def render(size, pad_ratio=0.0):
    """pad_ratio: transparent margin per side, as a fraction of size.
    The Chrome Web Store wants the 128 icon as 96x96 artwork inside
    16px of transparent padding per side (16/128 = 0.125)."""
    full = size * SS
    pad = int(full * pad_ratio)
    n = full - 2 * pad
    radius = n * 0.22
    # V mark geometry in supersampled space
    left = (n * 0.28, n * 0.34)
    bottom = (n * 0.47, n * 0.72)
    right = (n * 0.74, n * 0.26)
    stroke = n * 0.085

    grid = []
    for y in range(n):
        row = []
        for x in range(n):
            px, py = x + 0.5, y + 0.5
            # rounded square coverage
            qx = max(abs(px - n / 2) - (n / 2 - radius), 0.0)
            qy = max(abs(py - n / 2) - (n / 2 - radius), 0.0)
            inside = (qx * qx + qy * qy) ** 0.5 <= radius
            if not inside:
                row.append((0, 0, 0, 0))
                continue
            # subtle vertical shade
            t = py / n
            bg = tuple(
                int(INDIGO[i] * (1 - t) + INDIGO_EDGE[i] * t) for i in range(3)
            )
            d1 = dist_to_segment(px, py, *left, *bottom)
            d2 = dist_to_segment(px, py, *bottom, *right)
            d = min(d1, d2)
            if d <= stroke:
                # gold tip on the rising stroke, parchment elsewhere
                color = GOLD if d2 < d1 and py < n * 0.40 else PARCHMENT
                row.append((*color, 255))
            else:
                row.append((*bg, 255))
        grid.append(row)

    # wrap the artwork in transparent padding, then box downsample
    if pad:
        blank = (0, 0, 0, 0)
        padded = [[blank] * full for _ in range(pad)]
        padded += [[blank] * pad + row + [blank] * (full - pad - n) for row in grid]
        padded += [[blank] * full for _ in range(full - pad - n)]
        grid = padded
    out = []
    for y in range(size):
        row = []
        for x in range(size):
            r = g = b = a = 0
            for sy in range(SS):
                for sx in range(SS):
                    pr, pg, pb, pa = grid[y * SS + sy][x * SS + sx]
                    r += pr * pa
                    g += pg * pa
                    b += pb * pa
                    a += pa
            if a == 0:
                row.append((0, 0, 0, 0))
            else:
                row.append((r // a, g // a, b // a, a // (SS * SS)))
        out.append(row)
    return out


def main():
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'icons')
    os.makedirs(out_dir, exist_ok=True)
    for size in SIZES:
        path = os.path.join(out_dir, f'icon{size}.png')
        # the 128 icon is also the store icon: 96x96 artwork in 16px padding
        pad = 0.125 if size == 128 else 0.0
        write_png(path, size, render(size, pad))
        print(f'wrote {path}')


if __name__ == '__main__':
    main()
