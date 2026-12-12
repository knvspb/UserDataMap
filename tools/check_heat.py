"""Offline regression and timing check for the heat overlay. Requires Playwright Chromium."""

import os
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright


SITE = Path(__file__).resolve().parents[1].joinpath("index.html").as_uri()
# Exercise real handlers. Include layout and the next animation frame in the
# measurement, without setting machine-dependent performance thresholds.
CHECK = """async n => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const canvas = document.querySelector('.leaflet-heatmap-layer');
    const timings = [];
    db = {...db, points: Array.from({length:n}, (_, i) => ({
        ...db.points[0], id:'t'+i, name:'Test '+i, date:i%2?'2025':'2024',
        lat:59.932+.04*Math.sin(i*17), lng:30.3215+.1*Math.sin(i*43)
    }))};
    refresh(true);
    for(let i=0; i<8; ++i) {
        await frame();
        const t = performance.now();
        $('#year').value = i%2?'':'2025';
        $('#year').dispatchEvent(new Event('change'));
        await frame();
        void document.body.offsetHeight;
        timings.push(performance.now()-t);
        if(shown.length !== (i%2?n:n/2)) throw Error('Wrong filter result');
    }
    if(canvas !== document.querySelector('.leaflet-heatmap-layer')) throw Error('Canvas replaced');
    if($('#points').childElementCount > 150) throw Error('Too many sidebar rows');
    $('#points').scrollTop = $('#points').scrollHeight;
    await frame();
    if(!$('#points [data-point="t'+(n-1)+'"]')) throw Error('Missing last item');
    return timings;
}"""


def check(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**", lambda route: route.abort())
    page.goto(SITE)
    page.click("[data-mode=heat]")
    if width < 840:
        page.click("#menu")
    for n in (2000, 5000):
        times = page.evaluate(CHECK, n)
        print(f"{width} × {height}, {n} points, median filter time {median(times):.1f} ms")
    if width < 840:
        page.click("#hide")
    page.evaluate("""() => {
        db = {...db,points:[{...db.points[0],lat:59.932,lng:30.3215}]};
        refresh(true);
        window.hasHeat = () => {
            const c = document.querySelector('.leaflet-heatmap-layer');
            const pt = map.latLngToContainerPoint(coords(db.points[0]));
            const r = c.getBoundingClientRect(), m = $('#map').getBoundingClientRect();
            const x = (pt.x+m.left-r.left)*c.width/r.width;
            const y = (pt.y+m.top-r.top)*c.height/r.height;
            return c.getContext('2d').getImageData(x,y,1,1).data[3]>0;
        };
    }""")
    page.wait_for_function("hasHeat()")
    page.evaluate("""async () => {
        const done = new Promise(resolve=>map.once('moveend',()=>resolve()));
        map.zoomIn();
        await done;
        map.panBy([90,-60], { animate:false });
    }""")
    page.wait_for_function("hasHeat()")
    page.evaluate("() => { $('#query').value='missing'; refresh(); }")
    page.wait_for_function("!hasHeat()")
    page.evaluate("() => refresh(true)")
    page.wait_for_function("hasHeat()")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        check(browser, 1920, 1080)
        check(browser, 390, 820)
        browser.close()
