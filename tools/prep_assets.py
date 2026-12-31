#!/usr/bin/env python3
"""진주개척 로타리클럽 게임 에셋 전처리
- hero 4프레임: 흰 배경 투명화(외곽 플러드필 + 경계 언프리멀티플) → 프레임별 정밀 크롭 → 발바닥 기준선·머리 중심 정렬 → 스프라이트 시트
- items 2x2: 4종 투명화·크롭·리사이즈
- 배경 2종: 960x540 WebP
- 로고: 그대로 복사
"""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

SRC = '/workspace/downloads'
OUT = '/workspace/work/gaecheok-game/assets/img'
os.makedirs(OUT, exist_ok=True)

WHITE_T = 238  # min channel above this = background candidate


def flood_bg(fg_mask_like):
    """border-connected background mask (pixels where candidate==True and connected to border)"""
    h, w = fg_mask_like.shape
    cand = fg_mask_like
    seen = np.zeros_like(cand, dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; dq.append((ny, nx))
    return seen


def dilate(mask, n=1):
    m = mask.copy()
    for _ in range(n):
        p = np.pad(m, 1, mode='constant')
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
    return m


def cutout(rgb, glow=False):
    """RGB uint8 array → RGBA uint8 array with white background removed + edge de-fringe.
    glow=True: 흰 배경에 이어진 옅은 황백색 후광(등롱·이정표 램프)을 반투명 따뜻한 빛으로 남긴다."""
    a = rgb.astype(np.float32)
    mn = a.min(axis=2)
    mx = a.max(axis=2)
    cand = mn > WHITE_T
    glow_cand = (mn > 205) & ((mx - mn) < 60) if glow else np.zeros_like(cand)
    cand_all = cand | glow_cand
    bg_all = flood_bg(cand_all)
    bg = bg_all & cand                      # 순백 배경
    glow_mask = bg_all & ~cand              # 후광(반투명 처리)
    fg = ~bg_all
    # ring = foreground pixels touching bg (8-neighborhood) → anti-aliased edge candidates
    ring = fg & dilate(bg, 1)
    out = np.zeros((rgb.shape[0], rgb.shape[1], 4), dtype=np.float32)
    out[..., :3] = a
    out[..., 3] = fg.astype(np.float32) * 255.0

    ys, xs = np.where(ring)
    h, w = fg.shape
    lum = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    for y, x in zip(ys, xs):
        # darkest non-ring foreground neighbour within 8-neighbourhood (fallback: 5x5)
        F = None; best = 1e9
        for r in (1, 2):
            y0, y1 = max(0, y - r), min(h, y + r + 1)
            x0, x1 = max(0, x - r), min(w, x + r + 1)
            for yy in range(y0, y1):
                for xx in range(x0, x1):
                    if fg[yy, xx] and not ring[yy, xx] and lum[yy, xx] < best:
                        best = lum[yy, xx]; F = a[yy, xx]
            if F is not None:
                break
        C = a[y, x]
        if F is None:
            out[y, x, 3] = 0.0
            continue
        d = 255.0 - F
        denom = float((d * d).sum())
        if denom < 40.0:          # 이웃이 거의 흰색이면 배경 잔재
            out[y, x, 3] = 0.0
            continue
        alpha = float(((255.0 - C) * d).sum() / denom)
        alpha = max(0.0, min(1.0, alpha))
        if alpha < 0.10:
            out[y, x, 3] = 0.0
        else:
            out[y, x, 3] = alpha * 255.0
            out[y, x, :3] = F  # 색은 안쪽 코어 색으로 치환(흰 테두리 제거)
    if glow:
        gy, gx = np.where(glow_mask)
        glum = lum[gy, gx]
        ga = np.clip((255.0 - glum) / 52.0, 0.0, 1.0) * 0.85
        out[gy, gx, 0] = 255.0; out[gy, gx, 1] = 222.0; out[gy, gx, 2] = 150.0
        out[gy, gx, 3] = ga * 255.0
    res = np.clip(out, 0, 255).astype(np.uint8)
    return res


def bbox_of(alpha, x_off=0, y_off=0):
    ys, xs = np.where(alpha > 24)
    return xs.min() + x_off, ys.min() + y_off, xs.max() + x_off, ys.max() + y_off


def prep_hero():
    im = Image.open(f'{SRC}/gaecheok_game_hero.png').convert('RGB')
    rgba = cutout(np.asarray(im))
    alpha = rgba[..., 3]
    # 4 column runs
    col_has = (alpha > 24).any(axis=0)
    runs = []; s = None
    for i, v in enumerate(col_has):
        if v and s is None: s = i
        if not v and s is not None: runs.append((s, i - 1)); s = None
    if s is not None: runs.append((s, len(col_has) - 1))
    assert len(runs) == 4, runs
    frames = []
    for (x0, x1) in runs:
        sub = rgba[:, max(0, x0 - 2):x1 + 3].copy()
        bb = bbox_of(sub[..., 3])
        bx0, by0, bx1, by1 = bb
        crop = sub[by0:by1 + 1, bx0:bx1 + 1].copy()
        # 머리(상단 38%) 가로 무게중심 → 프레임 간 몸통 중심 정렬용
        hh = crop.shape[0]
        top = crop[:max(1, int(hh * 0.38)), :, 3].astype(np.float32)
        xs = np.arange(crop.shape[1], dtype=np.float32)
        colsum = top.sum(axis=0)
        head_cx = float((colsum * xs).sum() / max(1.0, colsum.sum()))
        frames.append(dict(img=Image.fromarray(crop, 'RGBA'), w=crop.shape[1], h=crop.shape[0], head_cx=head_cx))
        print('hero frame', (x0, x1), 'bbox', crop.shape[1], 'x', crop.shape[0], 'head_cx=%.1f' % head_cx)

    TARGET_H = 44.0
    ref_h = max(f['h'] for f in frames)        # 균일 스케일 기준
    scale = TARGET_H / ref_h
    CELL_W, CELL_H, BASELINE = 40, 48, 46
    sheet = Image.new('RGBA', (CELL_W * 4, CELL_H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        nw = max(1, round(f['w'] * scale)); nh = max(1, round(f['h'] * scale))
        img = f['img'].resize((nw, nh), Image.LANCZOS)
        # 리사이즈 후 옅은 알파(<10) 정리
        arr = np.asarray(img).astype(np.float32)
        arr[..., 3] = np.where(arr[..., 3] < 10, 0, arr[..., 3])
        img = Image.fromarray(arr.astype(np.uint8), 'RGBA')
        hx = f['head_cx'] * scale
        dx = round(CELL_W / 2 - hx)              # 머리 중심을 셀 중앙에
        dx = max(0, min(CELL_W - nw, dx))
        dy = BASELINE - nh                        # 발바닥 기준선 통일
        sheet.alpha_composite(img, (i * CELL_W + dx, dy))
        print('  frame', i + 1, 'dst', nw, 'x', nh, 'at', (i * CELL_W + dx, dy))
    sheet.save(f'{OUT}/hero.png', optimize=True)
    print('hero.png', sheet.size, os.path.getsize(f'{OUT}/hero.png'))


def prep_items():
    im = Image.open(f'{SRC}/gaecheok_game_items.png').convert('RGB')
    rgba = cutout(np.asarray(im))
    rgba_glow = cutout(np.asarray(im), glow=True)
    quads = {'rice': (0, 512, 0, 512), 'lantern': (512, 1024, 0, 512), 'coin': (0, 512, 512, 1024), 'sign': (512, 1024, 512, 1024)}
    target_h = {'rice': 28, 'lantern': 30, 'coin': 22, 'sign': 38}
    for nm, (xa, xb, ya, yb) in quads.items():
        src_rgba = rgba_glow if nm in ('lantern', 'sign') else rgba
        sub = src_rgba[ya:yb, xa:xb].copy()
        bb = bbox_of(sub[..., 3])
        crop = Image.fromarray(sub[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1].copy(), 'RGBA')
        th = target_h[nm]
        tw = max(1, round(crop.width * th / crop.height))
        out = crop.resize((tw, th), Image.LANCZOS)
        arr = np.asarray(out).astype(np.float32)
        arr[..., 3] = np.where(arr[..., 3] < 12, 0, arr[..., 3])
        out = Image.fromarray(arr.astype(np.uint8), 'RGBA')
        out.save(f'{OUT}/{nm}.png', optimize=True)
        print(nm, 'src bbox', crop.size, '->', out.size, os.path.getsize(f'{OUT}/{nm}.png'))


def prep_bgs():
    for src, dst in (('gaecheok_game_bg.png', 'bg.webp'), ('gaecheok_game_goal.png', 'goal.webp')):
        im = Image.open(f'{SRC}/{src}').convert('RGB')
        out = im.resize((960, 540), Image.LANCZOS)
        out.save(f'{OUT}/{dst}', 'WEBP', quality=82, method=6)
        print(dst, out.size, os.path.getsize(f'{OUT}/{dst}'))
    # 사전 점검용 960 스틸
    Image.open(f'{SRC}/gaecheok_game_goal.png').convert('RGB').resize((960, 540), Image.LANCZOS).save('/workspace/work/gaecheok-game/tools/goal_960.png')


def prep_logo():
    im = Image.open(f'{SRC}/gaecheok_rotary_logo.png').convert('RGBA')
    im.save(f'{OUT}/logo.png', optimize=True)
    print('logo.png', im.size, os.path.getsize(f'{OUT}/logo.png'))


if __name__ == '__main__':
    prep_hero()
    prep_items()
    prep_bgs()
    prep_logo()
