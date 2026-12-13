"""Measure two served builds of the same PitchPacket site on cold Chromium contexts.

Example: CHROMIUM_BIN=/path/to/chrome python tests/performance-sweep.py \
    baseline=http://127.0.0.1:6080/ optimized=http://127.0.0.1:6081/
Use tools/preview.mjs on both directories; both origins must be local and equivalent.
"""
from collections import Counter
import json
import os
from statistics import median
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

INIT = """window.measurements = {lcp:0, blocked:0};
new PerformanceObserver(l => l.getEntries().forEach(x => measurements.lcp = x.startTime))
  .observe({type:'largest-contentful-paint', buffered:true});
new PerformanceObserver(l => l.getEntries().forEach(x => measurements.blocked += Math.max(0, x.duration - 50)))
  .observe({type:'longtask', buffered:true});
new MutationObserver(() => {
  const stage = document.querySelector('[data-halo-stage]');
  if (!measurements.ready && stage?.hasAttribute('data-ready')) measurements.ready = performance.now();
  if (!measurements.intro && stage?.hasAttribute('data-halo-intro-complete')) measurements.intro = performance.now();
}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready','data-halo-intro-complete']});"""
SCROLL = """([selector, part]) => {
  const node = document.querySelector(selector);
  scrollTo({top:node.getBoundingClientRect().top + scrollY + node.offsetHeight * part, behavior:'instant'});
}"""


def measure(browser, url, width, height):
    mobile = width < 500
    context = browser.new_context(viewport={"width": width, "height": height},
                                  has_touch=mobile, is_mobile=mobile)
    try:
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
        cdp.send("Network.emulateNetworkConditions", {
            "offline": False, "latency": 65, "downloadThroughput": 750000, "uploadThroughput": 250000,
        })
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 2})
        names, bytes_by_name = {}, Counter()
        cdp.on("Network.requestWillBeSent", lambda e: names.update({
            e["requestId"]: urlparse(e["request"]["url"]).path,
        }))
        cdp.on("Network.dataReceived", lambda e: bytes_by_name.update({
            names.get(e["requestId"], ""): e.get("encodedDataLength", 0),
        }))
        page.add_init_script(INIT)
        page.goto(url, wait_until="commit")
        page.wait_for_function("window.measurements?.intro", timeout=25000)
        data = page.evaluate("window.measurements")
        data["startup_bytes"] = sum(bytes_by_name.values())
        page.evaluate(SCROLL, [".founder", 0])
        page.wait_for_timeout(1200)
        data["founder_before_pointer_bytes"] = sum(bytes_by_name.values()) - data["startup_bytes"]
        if not mobile:
            page.mouse.move(width * 0.63, height * 0.6)
        page.wait_for_timeout(600)
        page.evaluate(SCROLL, [".founder-launch-runway", 0.47])
        page.wait_for_timeout(2100)
        data["journey_bytes"] = sum(bytes_by_name.values())
        return {key: round(value) for key, value in data.items()}
    finally:
        context.close()


def main():
    variants = [item.split("=", 1) for item in sys.argv[1:]]
    if not variants:
        raise SystemExit(__doc__)
    runs = int(os.environ.get("RUNS", "3"))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"),
                                     args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"])
        for dimensions in [(390, 844), (1440, 900)]:
            samples = {label: [] for label, _ in variants}
            for run in range(runs):
                order = variants if run % 2 == 0 else variants[::-1]
                for label, url in order:
                    sample = measure(browser, url, *dimensions)
                    samples[label].append(sample)
                    print(dimensions, label, run + 1, json.dumps(sample), flush=True)
            for label, values in samples.items():
                print(dimensions, label, "median", json.dumps({
                    key: median(sample[key] for sample in values) for key in values[0]
                }), flush=True)
        browser.close()


if __name__ == "__main__":
    main()
