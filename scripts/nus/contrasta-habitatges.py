"""Contrasta les taules anuals del Ministeri arxivades a Lookesp amb el CSV i el JSON locals."""
import csv
import io
import json
from pathlib import Path
from urllib.request import urlopen

DATA = Path(__file__).resolve().parents[2] / 'data'
ANYS = range(1991, 2008)
FASES = {'Iniciadas': 'iniciats_lliures', 'Terminadas': 'acabats_lliures',
         'Calificaciones definitivas': 'protegits'}
CAT = '09 Cataluña'
ES = 'Total Nacional'
PROVINCIES = ['08 Barcelona', '17 Girona', '25 Lleida', '43 Tarragona']


def arxiu():
    valors = {}
    for nom in ('libres', 'protegidas'):
        url = f'https://lookesp.es/api/datos/mivau-{nom}-anual?formato=csv'
        with urlopen(url, timeout=60) as resposta:
            files = csv.reader(io.StringIO(resposta.read().decode('utf-8-sig')), delimiter=';')
            next(files)
            for comunitat, provincia, fase, any_str, valor in files:
                any_ = int(any_str)
                if any_ not in ANYS or fase not in FASES:
                    continue
                if provincia and comunitat != CAT:
                    continue
                clau = any_, FASES[fase], comunitat, provincia
                if clau in valors or not valor.isdigit():
                    raise ValueError(f'Fila duplicada o valor absent o invàlid a {clau}: {valor!r}')
                valors[clau] = int(valor)
    return valors


def comprova(etiqueta, local, font):
    if local != font:
        raise ValueError(f'{etiqueta} — {local} en lloc de {font}')


def main():
    font = arxiu()
    with (DATA / 'raw/nus-habitatges.csv').open() as fitxer:
        files = list(csv.DictReader(fitxer))
    grafic = json.loads((DATA / 'nus.json').read_text())['hab']
    comprova('Anys del CSV', [int(r['any']) for r in files if int(r['any']) < 2008], list(ANYS))
    comprova('Anys del JSON', [r[0] for r in grafic if r[0] < 2008], list(ANYS))
    for any_ in ANYS:
        fila = next(r for r in files if int(r['any']) == any_)
        publicat = next(r for r in grafic if r[0] == any_)
        for i, fase in enumerate(FASES.values(), 1):
            taula = {(c, p): v for (a, f, c, p), v in font.items() if a == any_ and f == fase}
            regions = [v for (c, p), v in taula.items() if not p and c != ES]
            comprova((any_, fase, 'comunitats i ciutats autònomes'), len(regions), 19)
            comprova((any_, fase, ES), sum(regions), taula[ES, ''])
            comprova((any_, fase, CAT), sum(taula[CAT, p] for p in PROVINCIES), taula[CAT, ''])
            for zona, clau in [('cat', (CAT, '')), ('bcn', (CAT, '08 Barcelona')), ('es', (ES, ''))]:
                camp = f'{zona}_{fase}'
                comprova((any_, camp), int(fila[camp]), taula[clau])
            comprova((any_, fase, 'JSON Catalunya'), publicat[i], taula[CAT, ''])
            comprova((any_, fase, 'JSON Espanya'), publicat[i + 3], taula[ES, ''])
    print('1991–2007 · 153 valors del CSV, 102 del JSON i 102 sumes territorials correctes.')


if __name__ == '__main__':
    main()
