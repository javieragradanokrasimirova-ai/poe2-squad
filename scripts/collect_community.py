"""Collect and filter PoE2 news, Reddit posts and YouTube videos."""

import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from html import unescape
from urllib.parse import parse_qsl, unquote, urlencode, urljoin, urlsplit, urlunsplit

from collect_market import (
    BLACKLIST, DATA, FeedClient, error_status, forbidden_patterns, read_json, timestamp, utf8_console, write_json,
)

NEWS = (
    "https://news.google.com/rss/search?q=%22Path+of+Exile+2%22+OR+"
    "PoE2+(1.0+OR+economy+OR+meta+OR+build+OR+divine)&hl=en-US&gl=US&ceid=US:en"
)
REDDIT = "https://api.pullpush.io/reddit/search/submission/"
SUBREDDITS = ("PathOfExile2", "PathOfExile2Builds")
CHANNELS = {
    "Raxxanterax": "UCaFHfrY-6uGSAvmczp_7a6Q",
    "Zizaran": "UCAG3CiKOUkQysyKCXSFEBPA",
    "GhazzyTV": "UCoZit1xdwD_46j8sZWRKhoA",
}
ATOM = {"a": "http://www.w3.org/2005/Atom", "m": "http://search.yahoo.com/mrss/"}
POE2 = re.compile(r"\b(?:poe[\s-]*2|path\s+of\s+exile[\s:-]+2|conquerors of wraeclast)\b", re.I)
POE1 = re.compile(r"\b(?:poe[\s-]*1|path\s+of\s+exile[\s:-]+1)\b", re.I)
POE1_REDDIT = re.compile(r"/r/(?:pathofexile|pathofexilebuilds)(?:/|$)", re.I)
TOPICS = {
    "starter": r"\b(?:starter|league start|leveling|levelling|principiantes|progresión)\b",
    "economy": r"\b(?:economy|economía|trade|market|marketplace|mercado|profit|"
               r"currency|divines?|exalts?|gold|oro|merchant)\b",
    "crafting": r"\b(?:craft(?:ing)?|crafteo|essences?|esencias?|runes?|runas?|fractur\w+|bases?)\b",
    "meta": r"\b(?:meta|builds?|tier list|ascendancy|ascendencia|build guide|buffs?|nerfs?)\b",
    "patch-1.0": r"\b(?:1\.0(?:\.\d+)?|full release|launch|lanzamiento|conquerors of wraeclast)\b",
    "duelist": r"\b(?:duelist[as]?|duelista|swords?|espadas?|master[- ]at[- ]arms)\b",
    "shadow": r"\b(?:shadow|sombra|daggers?|dagas?|traps?|trampas?|infiltrator|assassin)\b",
}


def plain(text):
    return " ".join(re.sub(r"<[^>]*>", " ", unescape(text or "")).split())


def feed_date(value):
    if not value:
        return None
    try:
        if isinstance(value, (int, float)):
            date = datetime.fromtimestamp(value, tz=UTC)
        else:
            try:
                date = datetime.fromisoformat(value)
            except ValueError:
                date = parsedate_to_datetime(value)
        return date.replace(tzinfo=date.tzinfo or UTC).astimezone(UTC).isoformat(timespec="seconds")
    except (OSError, OverflowError, TypeError, ValueError):
        return None


def entry(title, url, summary, published, source, kind):
    return {
        "title": plain(title),
        "url": (url or "").strip(),
        "summary": plain(summary),
        "publishedAt": feed_date(published),
        "source": source,
        "sourceType": kind,
    }


def news_entries(raw):
    for row in ET.fromstring(raw).findall("./channel/item"):
        publisher = plain(row.findtext("source"))
        title = plain(row.findtext("title"))
        if publisher:
            title = title.removesuffix(f" - {publisher}")
        yield entry(
            title, row.findtext("link"), row.findtext("description"), row.findtext("pubDate"),
            publisher or "Google News", "news",
        )


def reddit_entries(raw, subreddit):
    for post in json.loads(raw)["data"]:
        if post.get("subreddit", "").casefold() != subreddit.casefold():
            continue
        permalink = post.get("permalink") or f"/r/{subreddit}/comments/{post['id']}/"
        summary = post.get("selftext")
        yield entry(
            post.get("title"), urljoin("https://www.reddit.com/", permalink),
            "" if summary in {"[removed]", "[deleted]"} else summary,
            post.get("created_utc"), f"r/{subreddit}", "reddit",
        )


def video_entries(raw, channel):
    for row in ET.fromstring(raw).findall("a:entry", ATOM):
        link = row.find("a:link[@rel='alternate']", ATOM)
        yield entry(
            row.findtext("a:title", namespaces=ATOM), link.get("href") if link is not None else None,
            row.findtext("m:group/m:description", namespaces=ATOM),
            row.findtext("a:published", namespaces=ATOM), channel, "youtube",
        )


def accepted(item, forbidden):
    if not item["title"] or not item["url"].startswith("https://"):
        return False
    title = item["title"]
    content = f"{title} {item['summary']}"
    decoded_url = unquote(item["url"])
    if (
        POE1_REDDIT.search(urlsplit(decoded_url).path)
        or (POE1.search(title) and not POE2.search(title))
        or (POE1.search(content) and not POE2.search(content))
    ):
        return False
    if item["sourceType"] != "reddit" and not POE2.search(content):
        return False
    return not any(pattern.search(f"{content} {item['source']} {decoded_url}") for _, pattern in forbidden)


def url_key(url):
    parts = urlsplit(url)
    if parts.hostname in {"www.reddit.com", "reddit.com", "old.reddit.com"}:
        post_id = re.search(r"/comments/([a-z0-9]+)", parts.path, re.I)
        if post_id:
            return f"reddit:{post_id.group(1).lower()}"
    query = [(key, val) for key, val in parse_qsl(parts.query) if not key.startswith("utm_")]
    return urlunsplit(("https", parts.netloc.lower(), parts.path.rstrip("/"), urlencode(sorted(query)), ""))


def deduplicate(items):
    urls, titles = set(), set()
    for item in sorted(items, key=lambda row: row["publishedAt"] or "", reverse=True):
        url = url_key(item["url"])
        title = re.sub(r"[\W_]+", " ", unicodedata.normalize("NFKC", item["title"]).casefold()).strip()
        if url in urls or title in titles:
            continue
        urls.add(url)
        titles.add(title)
        yield item


def collect():
    client = FeedClient()
    forbidden = forbidden_patterns(read_json(BLACKLIST))
    items, statuses = [], []

    def collect_source(name, url, parser, *args):
        status = {"source": name, "url": url, "status": "ok", "items": 0}
        try:
            leaves = list(parser(client.fetch(url, timeout=8), *args))
            filtered = [item for item in leaves if accepted(item, forbidden)]
            items.extend(filtered)
            status["items"] = len(filtered)
        except (OSError, ValueError, ET.ParseError, KeyError, TypeError) as error:
            status["status"] = error_status(error)
        statuses.append(status)
        print(f"  {name}: {status['status']} ({status['items']})")

    collect_source("Google News", NEWS, news_entries)
    for subreddit in SUBREDDITS:
        query = urlencode({"subreddit": subreddit, "size": 20, "sort": "desc", "sort_type": "created_utc"})
        collect_source(f"r/{subreddit}", f"{REDDIT}?{query}", reddit_entries, subreddit)
    for channel, channel_id in CHANNELS.items():
        collect_source(channel, f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}", video_entries, channel)

    output = list(deduplicate(items))
    for item in output:
        content = f"{item['title']} {item['summary']}"
        item["tags"] = [tag for tag, pattern in TOPICS.items() if re.search(pattern, content, re.I)]
        item["summary"] = item["summary"][:450]
    return {"generatedAt": timestamp(), "sourcesStatus": statuses, "items": output}


def main():
    utf8_console()
    community = collect()
    write_json(DATA / "community_latest.json", community)
    print(f"{len(community['items'])} publicaciones de PoE2.")


if __name__ == "__main__":
    main()
