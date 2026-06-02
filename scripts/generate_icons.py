#!/usr/bin/env python3
import math
import os
import struct
import zlib


def clamp(v, lo=0.0, hi=1.0):
    if v < lo:
        return lo
    if v > hi:
        return hi
    return v


def smoothstep(edge0, edge1, x):
    if abs(edge1 - edge0) <= 1e-9:
        return 0.0
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def mix_color(c1, c2, t):
    return (
        int(round(lerp(c1[0], c2[0], t))),
        int(round(lerp(c1[1], c2[1], t))),
        int(round(lerp(c1[2], c2[2], t))),
    )


def bilinear_color(c_tl, c_tr, c_bl, c_br, tx, ty):
    top = mix_color(c_tl, c_tr, tx)
    bottom = mix_color(c_bl, c_br, tx)
    return mix_color(top, bottom, ty)


def blend(dst, src_rgb, src_a):
    dr, dg, db, da = dst
    sa = clamp(src_a)
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    out_r = (src_rgb[0] * sa + dr * da * (1.0 - sa)) / out_a
    out_g = (src_rgb[1] * sa + dg * da * (1.0 - sa)) / out_a
    out_b = (src_rgb[2] * sa + db * da * (1.0 - sa)) / out_a
    return (out_r, out_g, out_b, out_a)


def sd_round_rect(px, py, cx, cy, hx, hy, radius):
    x = abs(px - cx) - (hx - radius)
    y = abs(py - cy) - (hy - radius)
    ox = max(x, 0.0)
    oy = max(y, 0.0)
    outside = math.hypot(ox, oy)
    inside = min(max(x, y), 0.0)
    return outside + inside - radius


def sd_circle(px, py, cx, cy, radius):
    return math.hypot(px - cx, py - cy) - radius


def dist_to_segment(px, py, x1, y1, x2, y2):
    vx = x2 - x1
    vy = y2 - y1
    wx = px - x1
    wy = py - y1
    vv = vx * vx + vy * vy
    if vv <= 1e-9:
        return math.hypot(px - x1, py - y1)
    t = clamp((wx * vx + wy * vy) / vv)
    cx = x1 + t * vx
    cy = y1 + t * vy
    return math.hypot(px - cx, py - cy)


def make_star(cx, cy, size):
    diag = size * 0.74
    return [
        (cx - size, cy, cx + size, cy),
        (cx, cy - size, cx, cy + size),
        (cx - diag, cy - diag, cx + diag, cy + diag),
        (cx - diag, cy + diag, cx + diag, cy - diag),
    ]


def make_wave(x0, x1, y, amp, cycles, segments=24):
    pts = []
    for i in range(segments + 1):
        t = i / segments
        x = lerp(x0, x1, t)
        yy = y + amp * math.sin(2.0 * math.pi * cycles * t)
        pts.append((x, yy))
    segs = []
    for i in range(len(pts) - 1):
        segs.append((pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]))
    return segs


def paint_strokes(pixels, size, segments, color, alpha, width, dx=0.0, dy=0.0):
    aa = 1.0
    for y in range(size):
        py = y + 0.5
        for x in range(size):
            px = x + 0.5
            mind = 1e9
            for x1, y1, x2, y2 in segments:
                d = dist_to_segment(px, py, x1 + dx, y1 + dy, x2 + dx, y2 + dy)
                if d < mind:
                    mind = d
            cov = clamp((width + aa - mind) / aa)
            if cov <= 0.0:
                continue
            idx = y * size + x
            pixels[idx] = blend(pixels[idx], color, alpha * cov)


def paint_status_badge(pixels, size):
    cx = size * 0.77
    cy = size * 0.23
    radius = size * 0.19

    for y in range(size):
        py = y + 0.5
        for x in range(size):
            px = x + 0.5
            shadow = 1.0 - smoothstep(-0.4, 1.4, sd_circle(px, py, cx + size * 0.02, cy + size * 0.03, radius))
            if shadow > 0.0:
                idx = y * size + x
                pixels[idx] = blend(pixels[idx], (34, 12, 18), shadow * 0.22)

            d = sd_circle(px, py, cx, cy, radius)
            fill = 1.0 - smoothstep(-0.6, 1.0, d)
            if fill > 0.0:
                badge_ty = clamp((py - (cy - radius)) / max(1.0, radius * 2.0))
                color = mix_color((255, 109, 116), (224, 31, 51), badge_ty)
                idx = y * size + x
                pixels[idx] = blend(pixels[idx], color, fill)

            rim = 1.0 - smoothstep(0.0, 1.2, abs(d))
            if rim > 0.0:
                idx = y * size + x
                pixels[idx] = blend(pixels[idx], (255, 228, 232), rim * 0.18)

            bar = sd_round_rect(px, py, cx, cy, radius * 0.57, radius * 0.16, radius * 0.16)
            bar_fill = 1.0 - smoothstep(-0.4, 0.9, bar)
            if bar_fill > 0.0:
                idx = y * size + x
                pixels[idx] = blend(pixels[idx], (255, 255, 255), bar_fill * 0.96)


def draw_icon(size, enabled=True):
    pixels = [(0.0, 0.0, 0.0, 0.0) for _ in range(size * size)]

    pad = size * 0.06
    cx = size * 0.5
    cy = size * 0.5
    hx = (size - pad * 2) * 0.5
    hy = (size - pad * 2) * 0.5
    radius = size * 0.25

    if enabled:
        c_tl = (52, 101, 255)
        c_tr = (19, 191, 255)
        c_bl = (0, 171, 151)
        c_br = (83, 231, 255)
        rim_start = (255, 255, 255)
        rim_end = (176, 242, 255)
    else:
        c_tl = (105, 121, 155)
        c_tr = (90, 109, 146)
        c_bl = (77, 95, 127)
        c_br = (111, 127, 160)
        rim_start = (232, 238, 250)
        rim_end = (177, 191, 220)

    for y in range(size):
        for x in range(size):
            px = x + 0.5
            py = y + 0.5
            d = sd_round_rect(px, py, cx, cy, hx, hy, radius)
            mask = 1.0 - smoothstep(-0.8, 1.2, d)
            if mask <= 0.0:
                continue

            tx = clamp(x / max(1.0, size - 1.0))
            ty = clamp(y / max(1.0, size - 1.0))
            base = bilinear_color(c_tl, c_tr, c_bl, c_br, tx, ty)

            glow_a = max(0.0, 1.0 - (((px - size * 0.30) / (size * 0.58)) ** 2 + ((py - size * 0.24) / (size * 0.48)) ** 2))
            glow_b = max(0.0, 1.0 - (((px - size * 0.76) / (size * 0.52)) ** 2 + ((py - size * 0.78) / (size * 0.46)) ** 2))
            center = max(0.0, 1.0 - (((px - cx) / (size * 0.72)) ** 2 + ((py - cy) / (size * 0.72)) ** 2))

            base = (
                int(round(lerp(base[0], 255, 0.16 * glow_a + 0.07 * center))),
                int(round(lerp(base[1], 255, 0.10 * glow_a + 0.05 * center))),
                int(round(lerp(base[2], 255, 0.08 * glow_a + 0.04 * center))),
            )

            base = (
                int(round(lerp(base[0], 11, 0.12 * glow_b))),
                int(round(lerp(base[1], 102, 0.07 * glow_b))),
                int(round(lerp(base[2], 142, 0.05 * glow_b))),
            )

            sweep = clamp((size * 0.62 - py + (px - size * 0.42) * 0.18) / (size * 0.68))
            edge_shade = clamp((abs(px - cx) / hx + abs(py - cy) / hy - 1.0) * 0.75 + 0.1)
            base = (
                int(round(lerp(base[0], 255, 0.10 * sweep))),
                int(round(lerp(base[1], 255, 0.10 * sweep))),
                int(round(lerp(base[2], 255, 0.12 * sweep))),
            )
            base = (
                int(round(lerp(base[0], 0, 0.12 * edge_shade))),
                int(round(lerp(base[1], 28, 0.12 * edge_shade))),
                int(round(lerp(base[2], 60, 0.10 * edge_shade))),
            )

            idx = y * size + x
            pixels[idx] = blend(pixels[idx], base, mask)

    symbol = []
    symbol.extend(make_star(size * 0.35, size * 0.37, size * 0.135))
    symbol.extend(make_star(size * 0.60, size * 0.29, size * 0.083))
    symbol.extend(make_star(size * 0.72, size * 0.40, size * 0.046))
    symbol.extend(make_wave(size * 0.18, size * 0.81, size * 0.67, size * 0.072, 1.0, 36))

    shadow_color = (6, 34, 71) if enabled else (26, 34, 50)
    glow_color = (204, 247, 255) if enabled else (221, 231, 247)
    fill_color = (255, 255, 255)

    paint_strokes(pixels, size, symbol, glow_color, 0.30, size * 0.060)
    paint_strokes(pixels, size, symbol, shadow_color, 0.30, size * 0.050, dy=size * 0.022)
    paint_strokes(pixels, size, symbol, (92, 212, 255) if enabled else (168, 187, 219), 0.22, size * 0.042)
    paint_strokes(pixels, size, symbol, fill_color, 0.98, size * 0.033)

    # Top gloss helps separation on light browser themes without washing out the icon.
    g_cx = size * 0.44
    g_cy = size * 0.24
    g_hx = size * 0.34
    g_hy = size * 0.16
    g_r = size * 0.11
    for y in range(size):
        for x in range(size):
            px = x + 0.5
            py = y + 0.5
            d = sd_round_rect(px, py, g_cx, g_cy, g_hx, g_hy, g_r)
            gloss = 1.0 - smoothstep(-0.4, 1.0, d)
            if gloss <= 0.0:
                continue
            idx = y * size + x
            gloss_alpha = gloss * (0.12 if enabled else 0.09)
            pixels[idx] = blend(pixels[idx], (255, 255, 255), gloss_alpha)

    for y in range(size):
        for x in range(size):
            px = x + 0.5
            py = y + 0.5
            d = sd_round_rect(px, py, cx, cy, hx, hy, radius)
            rim = 1.0 - smoothstep(0.0, 1.8, abs(d))
            if rim <= 0.0:
                continue
            t = clamp((x + y) / max(1.0, 2.0 * (size - 1.0)))
            rim_color = mix_color(rim_start, rim_end, t)
            idx = y * size + x
            pixels[idx] = blend(pixels[idx], rim_color, rim * (0.22 if enabled else 0.18))

    if not enabled:
        paint_status_badge(pixels, size)

    out = bytearray()
    for y in range(size):
        out.append(0)
        for x in range(size):
            r, g, b, a = pixels[y * size + x]
            out.extend(
                (
                    int(clamp(r / 255.0) * 255),
                    int(clamp(g / 255.0) * 255),
                    int(clamp(b / 255.0) * 255),
                    int(clamp(a) * 255),
                )
            )
    return bytes(out)


def png_chunk(tag, data):
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def write_png(path, size, enabled=True):
    raw = draw_icon(size, enabled=enabled)
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw, 9)
    data = sig + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", idat) + png_chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(data)


def main():
    os.makedirs("icons", exist_ok=True)
    for size in (16, 32, 48, 128):
        write_png(os.path.join("icons", f"icon{size}.png"), size, enabled=True)
        write_png(os.path.join("icons", f"icon-off{size}.png"), size, enabled=False)


if __name__ == "__main__":
    main()
