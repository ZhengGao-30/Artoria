"""order.py <zh|en> <WxH> <seconds,...> "<task>" : type a task, hand it over, and photograph the tearing at the given seconds. The last picture is the end."""
import sys

import page

lang, size, seconds, task = sys.argv[1:5]
seconds = [float(s) for s in seconds.split(',')]
with page.browser() as b:
    pg = page.open_page(b, lang, size)
    page.jump(pg, 'say')
    pg.fill('#task', task)
    pg.evaluate("t=>{document.querySelector('#order').requestSubmit();__t.job.hold=t}", seconds[0])
    name = f'order-{lang}-{size.split("x")[0]}'
    for i, s in enumerate(seconds):
        pg.evaluate('t=>{__t.job.hold=t;__t.wake()}', s)
        pg.wait_for_function('t=>__t.job.t>=t-.01', arg=s)
        pg.wait_for_timeout(120)
        page.picture(pg, f'{name}-{i}')
    pg.evaluate('()=>{__t.job.hold=0;__t.wake()}')
    pg.wait_for_function("[...document.querySelectorAll('#slips li')].every(l=>l.classList.contains('done'))&&!document.querySelector('#again').hidden")
    pg.wait_for_timeout(900)
    page.picture(pg, f'{name}-{len(seconds)}')
    print([x.replace('\n', ' | ') for x in pg.eval_on_selector_all('#slips .bk', 'l=>l.map(e=>e.innerText)')], pg.inner_text('#herline'))
    print('problems', pg.problems)
