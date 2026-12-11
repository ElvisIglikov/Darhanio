#!/bin/bash
# Сборка Darhanio для Chrome Web Store: из папки расширения — zip без инструментов разработчика (набор файлов — tools/files.txt).
# Вырезает блоки «── dev:start … ── dev:end» (автообновление, отладочная запись), раскрывает строки «── store: …»,
# убирает из manifest.json право alarms (нужно только автообновлению). Остаются storage и userScripts (модули пользователя
# лежат в chrome.storage.local и выполняются chrome.userScripts — r6-moduli), доступ к claude.ai, scripting
# (оживление открытых вкладок после обновления, background.js reviveTabs) и power.
# Запуск: extension/tools/build-store.sh  →  dist/darhanio-<версия>.zip рядом с папкой extension (DARHANIO_DIST=<папка> —
# в другую; так зовёт tools/release-public.sh --store). Пакет для магазина — tools/release-public.sh --store (вычищенная копия).
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${DARHANIO_DIST:-$SRC/../dist}"
VER=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$SRC/manifest.json")
# DARHANIO_VERSION=1.0.0 — версия пакета магазина (так зовёт release-public.sh --store --version); manifest.json папки не меняется.
if [ -n "${DARHANIO_VERSION:-}" ]; then
  [[ "$DARHANIO_VERSION" =~ ^[0-9]+(\.[0-9]+){0,3}$ ]] || { echo "DARHANIO_VERSION: нужна версия вида 1.0.0, а не «${DARHANIO_VERSION}»" >&2; exit 2; }
  VER="$DARHANIO_VERSION"
fi
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
python3 - "$SRC" "$TMP" "$VER" <<'PY'
import json, re, sys, shutil, os, fnmatch
src, dst, ver = sys.argv[1], sys.argv[2], sys.argv[3]
def strip(text):
    text = re.sub(r'[ \t]*// ── dev:start.*?// ── dev:end[^\n]*\n', '', text, flags=re.S)
    return re.sub(r'^([ \t]*)// ── store: ', r'\1', text, flags=re.M)
# Набор файлов — из tools/files.txt (тот же список читает tools/release-public.sh): шаблон файла в корне или папка/.
pats = [l.split('#')[0].strip() for l in open(os.path.join(src, 'tools', 'files.txt'), encoding='utf-8')]
pats = [p for p in pats if p]
assert pats, 'tools/files.txt пуст'
files = []
for p in pats:
    if p.endswith('/'):
        got = sorted(os.path.relpath(os.path.join(r, f), src) for r, ds, fs in os.walk(os.path.join(src, p))
                     for f in fs if not f.startswith('.') and not any(x.startswith('.') for x in os.path.relpath(r, src).split(os.sep)))
    else:
        got = sorted(f for f in fnmatch.filter(os.listdir(src), p) if os.path.isfile(os.path.join(src, f)) and not f.startswith('.'))
    assert got, f'tools/files.txt: «{p}» — нет таких файлов'
    files += [f for f in got if f not in files and not f.endswith('.md')]  # README.md папок — для разработчика, в пакет не идут
for f in files:
    if f == 'manifest.json': continue  # ниже, без прав автообновления
    os.makedirs(os.path.dirname(os.path.join(dst, f)), exist_ok=True)
    if f.endswith('.js') and not re.match(r'(lib|fonts)/', f):  # свои .js — без dev-блоков; lib/ и fonts/ — копией
        t = strip(open(os.path.join(src, f), encoding='utf-8').read())
        assert 'dev:start' not in t and 'chrome.alarms' not in t and 'darhanio.debug' not in t, f
        open(os.path.join(dst, f), 'w', encoding='utf-8').write(t)
    else: shutil.copy(os.path.join(src, f), os.path.join(dst, f))
m = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
m['permissions'] = [x for x in m.get('permissions', []) if x != 'alarms']  # scripting, power, storage и userScripts (модули пользователя, r6-moduli) остаются
if not m['permissions']: m.pop('permissions')
m['version'] = ver  # из manifest.json или DARHANIO_VERSION
for c in m.get('content_scripts', []):  # вариант Б: рамка сайтов только для локальных файлов — без доступа ко всем сайтам
    if c.get('js') == ['hvframe.js']: c['matches'] = ['file:///*']
json.dump(m, open(os.path.join(dst, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
assert os.path.exists(os.path.join(dst, 'fonts', 'OFL.txt')), 'нет в пакете: fonts/OFL.txt'
# Каждый файл, на который ссылается манифест, должен быть в пакете — иначе Chrome его не загрузит (hvframe.js).
need = [f for c in m.get('content_scripts', []) for f in c.get('js', []) + c.get('css', [])]
need += [m['background']['service_worker']] if m.get('background', {}).get('service_worker') else []
need += [f for w in m.get('web_accessible_resources', []) for f in w.get('resources', [])]
need += list(m.get('icons', {}).values())
need += m.get('sandbox', {}).get('pages', [])
need += [f"_locales/{m['default_locale']}/messages.json"] if m.get('default_locale') else []
# и то, на что ссылаются страницы и свои .js: <script src>, import … from './x', workerSrc = './x', getURL('x').
for f in files:
    if f.endswith('.html'): need += re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', open(os.path.join(dst, f), encoding='utf-8').read())
    if f.endswith('.js') and not re.match(r'(lib|fonts)/', f):
        need += [x or y for x, y in re.findall(r'''(?:\bfrom\s*|\bimport\s*\(\s*|\bworkerSrc\s*=\s*)['"]\./([^'"]+)['"]|\bgetURL\(\s*['"]([^'"?#]+)['"]\s*\)''', open(os.path.join(dst, f), encoding='utf-8').read())]
# и части фона: importScripts('x.js', ...СПИСОК) — строки и «const СПИСОК = ['…']» того же файла (background.js, BG → bg/).
# Аргумент не разобран — стоп: иначе часть фона молча выпала бы из пакета, и фон упал бы при старте.
for f in files:
    if f.endswith('.js') and not re.match(r'(lib|fonts)/', f):
        t = open(os.path.join(dst, f), encoding='utf-8').read()
        t = re.sub(r'(^|[^:\\])//.*$', r'\1', re.sub(r'/\*.*?\*/', '', t, flags=re.S), flags=re.M)
        for call in re.findall(r'\bimportScripts\s*\(([^)]*)\)', t):
            for a in [x.strip() for x in call.split(',') if x.strip()]:
                one = re.fullmatch(r'''(['"`])([^'"`]+)\1''', a)
                if one: need.append(one.group(2)); continue
                name = a[3:] if a.startswith('...') else a
                lst = re.search(r'\b(?:const|let|var)\s+' + re.escape(name) + r'\s*=\s*\[([^\]]*)\]', t)
                assert lst, f'{f}: importScripts({a}) — не строка и не список «const {name} = […]»'
                need += [y for _, y in re.findall(r'''(['"`])([^'"`]+)\1''', lst.group(1))]
need = sorted(set(re.sub(r'^\.?/', '', f) for f in need))
for f in need: assert os.path.exists(os.path.join(dst, f)), f'нет в пакете: {f}'
# Пакет из магазина может скачать и прочитать любой. В комментариях main — имена, номера задач и личные пути; вычищает
# их выпуск publish в клон Darhanio/github (tools/release-public.sh) — пакет для магазина собирать оттуда:
# bash <клон>/tools/build-store.sh. Сборка из main годится для проверки и печатает, сколько личного в пакете.
personal = re.compile('Э' 'лвис|/' 'Users/|#\\d{4,5}(?![0-9A-Fa-f])')  # склейка строк: скан выпуска не ловит сам шаблон
hits = {}
for root, _, files in os.walk(dst):
    for f in files:
        if f.endswith(('.js', '.css', '.html', '.json')):
            n = len(personal.findall(open(os.path.join(root, f), encoding='utf-8').read()))
            if n: hits[os.path.relpath(os.path.join(root, f), dst)] = n
if hits: print('ВНИМАНИЕ: в пакете личное (имена, номера задач, пути) — для магазина не годится, собрать из вычищенного клона Darhanio/github: '
               + ', '.join(f'{k} {v}' for k, v in sorted(hits.items())), file=sys.stderr)
PY
# Синтаксис всех своих .js пакета, и в папках (core/ … bg/ — с распила; раньше смотрели только корень); lib/, fonts/ — чужие.
find "$TMP" -name '*.js' -not -path "$TMP/lib/*" -not -path "$TMP/fonts/*" -print0 | xargs -0 -n1 node --check
mkdir -p "$OUT"
rm -f "$OUT/darhanio-$VER.zip"
(cd "$TMP" && zip -qr -X "$OUT/darhanio-$VER.zip" .)
echo "$OUT/darhanio-$VER.zip"
unzip -l "$OUT/darhanio-$VER.zip" | tail -n +4 | sed '$d'
