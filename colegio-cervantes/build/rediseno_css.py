"""Pasada única del sistema de diseño sobre el CSS de las secciones (src/).
Normaliza colores, tipografías, sombras, radios y animaciones hacia las
variables globales definidas en src/layout/base.css. Es idempotente."""
import glob, re

HEX = {
    '#00325a': 'var(--azul)', '#002956': 'var(--azul)', '#162a63': 'var(--azul)',
    '#001e38': 'var(--azul-profundo)', '#00243f': 'var(--azul-profundo)', '#0d1b40': 'var(--azul-profundo)', '#071520': 'var(--azul-profundo)',
    '#d39a47': 'var(--oro)', '#c08a38': 'var(--oro)', '#b07a2e': 'var(--oro-texto)', '#8a6020': 'var(--oro-texto)',
    '#ffd200': 'var(--oro)', '#ffc400': 'var(--oro)',
    '#bb0923': 'var(--oro-texto)', '#c60b1e': 'var(--oro)',
    '#5b667a': 'var(--gris)', '#5b6b7c': 'var(--gris)', '#4a5568': 'var(--gris)', '#6b7280': 'var(--gris)', '#374151': 'var(--texto)',
    '#faf7f2': 'var(--marfil)', '#f7f9fc': 'var(--marfil)', '#f6f7fa': 'var(--marfil)', '#f6f8fc': 'var(--marfil)', '#f0f5fa': 'var(--marfil)', '#f3f6ff': 'var(--marfil)',
    '#1a1a1a': 'var(--texto)', '#111': 'var(--texto)', '#111111': 'var(--texto)',
}
TOKENS_LOCALES = r'--(?:azul|azul-deep|oro|gris|calido|blanco|rojo|amarillo)\s*:\s*[^;{}]+;?'
FUENTE_TEXTO = re.compile(r'font-family\s*:\s*(?:"Lama Sans"|\'Poppins\'|Poppins)[^;}]*', re.I)

def px_max(valor):
    nums = [float(n) for n in re.findall(r'([\d.]+)px', valor)]
    return max(nums) if nums else 0

def es_titulo(sel):
    for parte in sel.split(','):
        ultimo = re.split(r'[\s>+~]+', parte.strip())[-1]
        if re.search(r'(^|[^a-z0-9])h[12]\b', ultimo) or (re.search(r'(titulo|title|heading|-h1|-h2)', ultimo) and not re.search(r'sub', ultimo)):
            return True
    return False

def sombra(m):
    v = m.group(1).strip()
    if 'var(' in v or 'inset' in v or v in ('none', '0'):
        return m.group(0)
    if re.match(r'^0 0 0 ', v):  # anillos de foco / bordes
        return m.group(0)
    blur = [float(x) for x in re.findall(r'(-?[\d.]+)px', v)]
    b = blur[2] if len(blur) > 2 else (blur[-1] if blur else 0)
    token = '--sombra-sm' if b <= 14 else ('--sombra-md' if b <= 32 else '--sombra-lg')
    return 'box-shadow: var(%s)' % token

def radio(m):
    v = m.group(1).strip()
    if not re.fullmatch(r'\d+px', v):
        return m.group(0)
    n = int(v[:-2])
    if 17 <= n <= 30: return 'border-radius: var(--radio-lg)'
    if 10 <= n <= 16: return 'border-radius: var(--radio-md)'
    if 31 <= n <= 48: return 'border-radius: var(--radio-xl)'
    return m.group(0)

def regla(m):
    sel, cuerpo = m.group(1), m.group(2)
    # Títulos grandes: tipografía editorial
    fs = re.search(r'font-size\s*:\s*([^;}]+)', cuerpo)
    if es_titulo(sel) and fs and px_max(fs.group(1)) >= 26 and 'var(--f-titulos)' not in cuerpo:
        cuerpo = re.sub(r'\s*font-family\s*:[^;}]+;?', '', cuerpo)
        cuerpo = re.sub(r'font-weight\s*:\s*\d+', 'font-weight: 600', cuerpo)
        cuerpo = re.sub(r'letter-spacing\s*:\s*-[^;}]+', 'letter-spacing: -0.01em', cuerpo)
        cuerpo = cuerpo.rstrip() + ('' if cuerpo.rstrip().endswith(';') or not cuerpo.strip() else ';') + ' font-family: var(--f-titulos); '
    # Animaciones de entrada: desplazamientos mínimos
    if re.search(r'opacity\s*:\s*0\s*(;|$)', cuerpo):
        cuerpo = re.sub(r'translate([XY])\((-?)(\d+)px\)', lambda t: 'translate%s(%s%dpx)' % (t.group(1), t.group(2), min(int(t.group(3)), 12)), cuerpo)
        cuerpo = re.sub(r'scale\(0?\.(8\d|9[0-4])\)', 'scale(.97)', cuerpo)
    # Duraciones: 200–350 ms (las animaciones en bucle quedan como están)
    def dur(t):
        txt = t.group(0)
        return re.sub(r'(?<![\d.])(0?\.[4-9]\d*|1(?:\.\d+)?)s', '.35s', txt)
    cuerpo = re.sub(r'transition(?:-duration)?\s*:[^;}]+', dur, cuerpo)
    cuerpo = re.sub(r'transition-delay\s*:\s*(0?\.\d+)s', lambda t: 'transition-delay: %.2fs' % min(float(t.group(1)) * .5, .15), cuerpo)
    return sel + '{' + cuerpo + '}'

for f in sorted(glob.glob('src/pages/*/*.css')) + ['src/layout/footer.css']:
    s = open(f, encoding='utf-8').read()
    o = s
    s = re.sub(TOKENS_LOCALES, '', s)
    s = re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', lambda m: HEX.get(m.group(0).lower(), m.group(0)), s)
    s = FUENTE_TEXTO.sub('font-family: var(--f-texto)', s)
    s = re.sub(r'font-family\s*:\s*Georgia\s*,\s*serif', 'font-family: var(--f-titulos)', s)
    s = re.sub(r'box-shadow\s*:\s*([^;}]+)', sombra, s)
    s = re.sub(r'border-radius\s*:\s*([^;}]+)', radio, s)
    s = re.sub(r'([^{}]+)\{([^{}]*)\}', regla, s)
    if s != o:
        open(f, 'w', encoding='utf-8').write(s)
print('ok')
