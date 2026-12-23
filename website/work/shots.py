"""shots.py <zh|en> <WxH> <stops|all> [still] : one picture per stop. Stops are the names in page.STOPS, separated by commas."""
import sys

import page

lang, size, stops = sys.argv[1:4]
still = 'still' in sys.argv[4:]
with page.browser() as b:
    pg = page.open_page(b, lang, size, still)
    for name in page.STOPS if stops == 'all' else stops.split(','):
        page.jump(pg, name)
        page.picture(pg, f'{lang}-{size.split("x")[0]}{"-still" if still else ""}-{name}')
    print('problems', pg.problems)
