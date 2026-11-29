#!/usr/bin/env python3 -I
"""extract.py — Extract assets from Piffle.app using UnityPy
Usage: python3 extract.py <path/to/Piffle.app> <output_dir>
"""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def _safe_name(name):
    return re.sub(r'[^A-Za-z0-9._-]', '_', name)

def extract(app_path, out_dir):
    try:
        import unitypy
    except ImportError:
        print("UnityPy not installed. Run: pip install unitypy pillow --break-system-packages")
        sys.exit(1)

    asset_files = [
        'Data/globalgamemanagers.assets',
        'Data/resources.assets',
    ]
    for i in range(10):
        asset_files.append(f'Data/sharedassets{i}.assets')

    os.makedirs(os.path.join(out_dir, 'textures'), exist_ok=True)
    os.makedirs(os.path.join(out_dir, 'audio'), exist_ok=True)
    os.makedirs(os.path.join(out_dir, 'text'), exist_ok=True)

    for rel in asset_files:
        full = os.path.join(app_path, rel)
        if not os.path.exists(full):
            continue
        print(f'Loading {rel}...')
        try:
            env = unitypy.load(full)
        except Exception as e:
            print(f'  skip ({e})')
            continue

        for obj in env.objects:
            try:
                if obj.type.name == 'Texture2D':
                    data = obj.read()
                    name = _safe_name(data.name) + '.png'
                    img = data.image
                    out = os.path.join(out_dir, 'textures', name)
                    img.save(out)
                    print(f'  texture -> {name}')

                elif obj.type.name == 'Sprite':
                    data = obj.read()
                    name = _safe_name(data.name) + '.png'
                    img = data.image
                    out = os.path.join(out_dir, 'textures', name)
                    if not os.path.exists(out):
                        img.save(out)
                        print(f'  sprite  -> {name}')

                elif obj.type.name == 'AudioClip':
                    data = obj.read()
                    for sub_name, sub_data in data.samples.items():
                        name = _safe_name(sub_name)
                        if not name.endswith('.wav'):
                            name += '.wav'
                        out = os.path.join(out_dir, 'audio', name)
                        with open(out, 'wb') as f:
                            f.write(sub_data)
                        print(f'  audio   -> {name}')

                elif obj.type.name == 'TextAsset':
                    data = obj.read()
                    raw_name = _safe_name(data.name)
                    text = data.text if hasattr(data, 'text') else ''
                    if not text:
                        continue
                    ext = '.json' if text.strip().startswith('{') else '.txt'
                    name = raw_name + ext
                    out = os.path.join(out_dir, 'text', name)
                    with open(out, 'w', encoding='utf-8', errors='replace') as f:
                        f.write(text)
                    print(f'  text    -> {name}')

            except Exception as e:
                print(f'  obj err: {e}')

    print('Done.')

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print('Usage: python3 extract.py <Piffle.app> <output_dir>')
        sys.exit(1)
    extract(sys.argv[1], sys.argv[2])
