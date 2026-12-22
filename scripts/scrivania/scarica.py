"""Scarica da Poly Haven i modelli della scrivania e la venatura del rovere (licenza CC0). uso: python3 scarica.py"""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
QUI = os.path.dirname(os.path.abspath(__file__))
MODELLI = {'boombox': '2k', 'chess_set': '1k', 'clipboard': '1k', 'desk_lamp_arm_01': '1k', 'office_notepads': '1k', 'postcard_set_01': '1k', 'potted_plant_04': '1k', 'stationery_supplies': '1k'}
def prendi(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch'}), timeout=60).read()
def salva(x):
    u, p = x[0], f'{QUI}/modelli/{x[1]}'
    if not os.path.exists(p): os.makedirs(os.path.dirname(p), exist_ok=True); d = prendi(u); open(p, 'wb').write(d)
def file(nome): return json.loads(prendi('https://api.polyhaven.com/files/'+nome))
lavori = []
for nome, lato in MODELLI.items():
    g = file(nome)['gltf'][lato]['gltf']; lavori += [(g['url'], f'{nome}/{nome}.gltf')]+[(v['url'], f'{nome}/{k}') for k, v in g['include'].items()]
r = file('oak_veneer_01')
for chiave, coda, lato in (('Diffuse', 'diff', '2k'), ('Diffuse', 'diff', '4k'), ('arm', 'arm', '2k'), ('nor_gl', 'nor_gl', '2k')): lavori.append((r[chiave][lato]['jpg']['url'], f'oak_veneer_01/textures/oak_veneer_01_{coda}_{lato}.jpg'))
with ThreadPoolExecutor(8) as e: list(e.map(salva, lavori))
print(len(lavori), 'file in', QUI+'/modelli')
