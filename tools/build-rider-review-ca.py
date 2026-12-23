"""Writes the California copy of btl/phillips/rider-review from the main page. Run it after any edit to the main page.
Only the disclaimer, the page name and the ride-state line differ, so each page carries one disclaimer, word for word."""
import pathlib
R = pathlib.Path(__file__).resolve().parents[1] / 'btl/phillips/rider-review'
US = 'DISCLAIMER: This advertisement is not for legal services related to an incident that occurred in California, Colorado, Texas or that a California, Colorado, or Texas court would have jurisdiction over.'
CA = 'DISCLAIMER: Paid legal advertisement. Phillips Law Group (700 Flower St, Suite 1000 Los Angeles, CA 90017) is responsible for this ad. A California-licensed attorney is associated for California cases. This ad uses paid actors, dramatizations, and AI-generated content for illustration only and does not depict real clients or events. No guarantee of results. Cases may be referred to, or jointly handled with, other attorneys.'
for name in ('index.html', 'thank-you/index.html', 'not-a-fit/index.html', 'who-you-told/index.html'):
    s = (R / name).read_text()
    assert s.count(US) == 1, name
    s = s.replace(US, CA).replace('<html lang="en">', '<html lang="en" class="ca">')
    s = s.replace('content="btl-phillips-rider-review', 'content="btl-phillips-rider-review-california').replace("page_id:'btl-phillips-rider-review", "page_id:'btl-phillips-rider-review-california")
    s = s.replace('<title>Private Rider Review |', '<title>California Rider Review |')
    s = s.replace('for Uber and Lyft riders. Seven', 'for Uber and Lyft riders in California. Seven')
    s = s.replace('<li>The ride was outside California, Colorado and Texas</li>', '<li>The ride was in California</li>')
    s = s.replace('https://besttortlawyers.com/phillips/rider-review/', 'https://besttortlawyers.com/phillips/rider-review/california/').replace('href="/phillips/rider-review/who-you-told/', 'href="/phillips/rider-review/california/who-you-told/')
    out = R / 'california' / name
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(s)
