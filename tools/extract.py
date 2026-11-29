#!/usr/bin/env python3
"""extract.py — Extract assets from Piffle.app using UnityPy 1.25.x
Usage: python3 extract.py <path/to/Piffle.app> <output_dir>

UnityPy 1.25.x API:
  obj.type.name       -> str type name ('Texture2D', 'TextAsset', etc.)
  data = obj.read()   -> typed object
  data.m_Name         -> asset name (NOT .name)
  data.image          -> PIL Image (Texture2D, Sprite)
  data.m_Script       -> text string (TextAsset, NOT .text)
  data.samples        -> dict {name: wav_bytes} (AudioClip)
"""
import sys, os, re

def _safe(name):
    return re.sub(r'[^A-Za-z0-9._-]', '_', str(name)) if name else ''

def extract(app_path, out_dir):
    try:
        import UnityPy
    except ImportError:
        print("UnityPy not installed. Run: pip install UnityPy pillow")
        sys.exit(1)

    asset_files = ['Data/globalgamemanagers.assets', 'Data/resources.assets']
    for i in range(10):
        asset_files.append(f'Data/sharedassets{i}.assets')

    os.makedirs(os.path.join(out_dir, 'textures'), exist_ok=True)
    os.makedirs(os.path.join(out_dir, 'audio'),    exist_ok=True)
    os.makedirs(os.path.join(out_dir, 'text'),     exist_ok=True)

    counts = dict(texture=0, sprite=0, audio=0, text=0, skip=0, err=0)

    for rel in asset_files:
        full = os.path.join(app_path, rel)
        if not os.path.exists(full):
            continue
        print(f'Loading {rel}...')
        try:
            env = UnityPy.load(full)
        except Exception as e:
            print(f'  skip ({e})')
            continue

        for obj in env.objects:
            tname = obj.type.name
            if tname not in ('Texture2D', 'Sprite', 'AudioClip', 'TextAsset'):
                continue
            try:
                data = obj.read()

                if tname == 'Texture2D':
                    name = _safe(data.m_Name)
                    if not name:
                        counts['skip'] += 1; continue
                    out = os.path.join(out_dir, 'textures', name + '.png')
                    data.image.save(out)
                    print(f'  texture -> {name}.png')
                    counts['texture'] += 1

                elif tname == 'Sprite':
                    name = _safe(data.m_Name)
                    if not name:
                        counts['skip'] += 1; continue
                    out = os.path.join(out_dir, 'textures', name + '.png')
                    if not os.path.exists(out):
                        data.image.save(out)
                        print(f'  sprite  -> {name}.png')
                        counts['sprite'] += 1

                elif tname == 'AudioClip':
                    for sub_name, wav_bytes in data.samples.items():
                        fname = _safe(sub_name)
                        if not fname.endswith('.wav'):
                            fname += '.wav'
                        out = os.path.join(out_dir, 'audio', fname)
                        with open(out, 'wb') as f:
                            f.write(wav_bytes)
                        print(f'  audio   -> {fname}')
                        counts['audio'] += 1

                elif tname == 'TextAsset':
                    name = _safe(data.m_Name)
                    if not name:
                        counts['skip'] += 1; continue
                    text = data.m_Script
                    # m_Script may be bytes in some versions
                    if isinstance(text, (bytes, bytearray)):
                        text = text.decode('utf-8', errors='replace')
                    if not text:
                        counts['skip'] += 1; continue
                    ext = '.json' if text.strip().startswith('{') else '.txt'
                    out = os.path.join(out_dir, 'text', name + ext)
                    with open(out, 'w', encoding='utf-8', errors='replace') as f:
                        f.write(text)
                    print(f'  text    -> {name}{ext}')
                    counts['text'] += 1

            except Exception as e:
                counts['err'] += 1
                if counts['err'] <= 10:
                    print(f'  err ({tname}): {e}')

    print(f'\nDone. textures={counts["texture"]} sprites={counts["sprite"]} '
          f'audio={counts["audio"]} text={counts["text"]} '
          f'skipped={counts["skip"]} errors={counts["err"]}')

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print('Usage: python3 extract.py <Piffle.app> <output_dir>')
        sys.exit(1)
    extract(sys.argv[1], sys.argv[2])
