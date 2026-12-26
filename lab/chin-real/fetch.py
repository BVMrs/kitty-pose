# usage: python3 -I fetch.py list LIST.json | get LIST.json IMGDIR
# Wikimedia Commons photos from the hand/chin categories, with licence and author. Images are never committed.
import json, sys, time, urllib.parse, urllib.request, os, re
UA = {"User-Agent": "generic-research-client/1.0"}
API = "https://commons.wikimedia.org/w/api.php?"
CATS = ["Hands on chin", "Chin on hand", "Men with hands on chin", "Women with hands on chin",
        "Women of the United States with right hand on chin", "Women of the United States with left hand on chin",
        "Men with a hand under chin", "Women with a hand under chin"]
def get(url):
    for i in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 * (i + 1))
    raise RuntimeError("rate limited: " + url)
def query(**kw):
    return json.loads(get(API + urllib.parse.urlencode(dict(action="query", format="json", **kw))))
if sys.argv[1] == "list":
    out = {}
    for c in CATS:
        r = query(generator="categorymembers", gcmtitle="Category:" + c, gcmtype="file", gcmlimit=200,
                  prop="imageinfo", iiprop="url|extmetadata|mime|size", iiurlwidth=960)
        pages = r.get("query", {}).get("pages", {})
        print(c, len(pages), file=sys.stderr)
        for p in pages.values():
            ii = p.get("imageinfo", [{}])[0]; m = ii.get("extmetadata", {})
            if ii.get("mime") != "image/jpeg" or re.search("nude|naked|topless|breast", p["title"], re.I): continue
            out.setdefault(p["title"], dict(title=p["title"], cat=c, url=ii.get("thumburl"), page=ii.get("descriptionurl"),
                licence=m.get("LicenseShortName", {}).get("value", "?"), date=m.get("DateTimeOriginal", {}).get("value", "")[:80]))
        time.sleep(1)
    json.dump(list(out.values()), open(sys.argv[2], "w"), indent=1)
    print(len(out), "files")
else:
    lst, d = json.load(open(sys.argv[2])), sys.argv[3]; os.makedirs(d, exist_ok=True)
    for i, x in enumerate(lst):
        p = os.path.join(d, "%03d.jpg" % i)
        if os.path.exists(p): continue
        try:
            data = get(x["url"]); open(p, "wb").write(data)
        except Exception as e: print(i, e, file=sys.stderr)
        time.sleep(15)
