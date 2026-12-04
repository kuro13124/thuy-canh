import json
import struct
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


FISH = (
    ('oranda', 'Cá vàng Oranda'),
    ('neon', 'Cá neon'),
    ('miyuki', 'Medaka Miyuki'),
    ('guppy', 'Cá bảy màu'),
    ('ryukin', 'Cá vàng Ryukin'),
    ('platy', 'Cá mún'),
)


def unity_glb(source: Path, dest: Path, skin: Path) -> None:
    data = source.read_bytes()
    magic, version, _ = struct.unpack_from('<4sII', data)
    json_size, json_type = struct.unpack_from('<I4s', data, 12)
    binary_offset = 20 + json_size
    bin_size, bin_type = struct.unpack_from('<I4s', data, binary_offset)
    if (magic, version, json_type, bin_type) != (b'glTF', 2, b'JSON', b'BIN\0'):
        raise ValueError(f'Định dạng GLB không hợp lệ: {source.name}')

    document = json.loads(data[20:binary_offset])
    binary = data[binary_offset + 8:binary_offset + 8 + bin_size]
    views = document['bufferViews']
    webp = 'EXT_texture_webp'
    converted = {}
    for entry in document.get('images', []):
        if entry.get('mimeType') != 'image/webp':
            continue
        view_id = entry['bufferView']
        view = views[view_id]
        start = view.get('byteOffset', 0)
        with Image.open(BytesIO(binary[start:start + view['byteLength']])) as image:
            with BytesIO() as target:
                image.convert('RGBA').save(target, 'PNG')
                converted[view_id] = target.getvalue()
        entry['mimeType'] = 'image/png'
    if len(converted) != 1:
        raise ValueError(f'Cần đúng một ảnh màu trong mẫu {source.name}')
    skin.write_bytes(next(iter(converted.values())))
    for texture in document.get('textures', []):
        extensions = texture.get('extensions', {})
        if webp in extensions:
            texture['source'] = extensions.pop(webp)['source']
            if not extensions:
                del texture['extensions']
    for key in ('extensionsUsed', 'extensionsRequired'):
        if webp in document.get(key, []):
            document[key].remove(webp)
            if not document[key]:
                del document[key]

    # Keep accessor offsets within their original views while replacing the texture bytes.
    buffer = bytearray()
    for i, view in enumerate(views):
        start = view.get('byteOffset', 0)
        payload = converted.get(i, binary[start:start + view['byteLength']])
        buffer.extend(b'\0' * (-len(buffer) % 4))
        view['byteOffset'] = len(buffer)
        view['byteLength'] = len(payload)
        buffer.extend(payload)
    document['buffers'][0]['byteLength'] = len(buffer)
    buffer.extend(b'\0' * (-len(buffer) % 4))
    text = json.dumps(document, separators=(',', ':')).encode('utf-8')
    text += b' ' * (-len(text) % 4)
    chunks = struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(buffer), b'BIN\0') + buffer
    dest.write_bytes(struct.pack('<4sII', b'glTF', 2, 12 + len(chunks)) + chunks)


def textures(source: Path, dest: Path) -> None:
    for surface in ('asphalt', 'pavers', 'stucco', 'terrazzo', 'metal', 'soil'):
        for suffix in ('', '-normal'):
            name = surface + suffix
            with Image.open(source / f'{name}.webp') as image:
                image.convert('RGB').save(dest / f'{name}.jpg', quality=94, subsampling=0)
    for name in ('fascia', 'sky'):
        with Image.open(source / f'{name}.webp') as image:
            image.convert('RGB').save(dest / f'{name}.jpg', quality=94)

    crops = (
        ('facades', 'neighbor', (0, 0, 512, 512)),
        ('aquarium-backs', 'aquarium', (768, 0, 1536, 512)),
        ('packing-wall', 'packing', (0, 0, 1536, 1024)),
    )
    for file, name, bounds in crops:
        with Image.open(source / f'{file}.webp') as image:
            image.crop(bounds).convert('RGB').save(dest / f'{name}.jpg', quality=94)

    with Image.open(source / 'roof.webp') as image:
        # The counter front uses the existing brown textured surface.
        image.convert('RGB').save(dest / 'wood.jpg', quality=94)

    font = ImageFont.truetype('arial.ttf', 46)
    for index, (_, name) in enumerate(FISH):
        sign = Image.new('RGB', (512, 80), '#e5e0cf')
        draw = ImageDraw.Draw(sign)
        draw.rectangle((0, 0, 511, 79), outline='#66807d', width=4)
        draw.text((256, 40), name, fill='#203c39', anchor='mm', font=font)
        sign.save(dest / f'label{index}.jpg', quality=95, subsampling=0)


def main() -> None:
    root, asset = map(Path, sys.argv[1:])
    texture_dir, models = asset / 'Textures', asset / 'Models'
    texture_dir.mkdir(parents=True, exist_ok=True)
    models.mkdir(parents=True, exist_ok=True)
    textures(root / 'src/assets/town', texture_dir)
    for species, _ in FISH:
        name = f'nachat_{species}.glb'
        unity_glb(root / 'public/fresh/models' / name, models / name, texture_dir / f'nachat_{species}.png')


if __name__ == '__main__':
    main()
