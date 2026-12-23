import logging
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import httpx
from sqlalchemy.orm import Session

from ..models import AINews

logger = logging.getLogger(__name__)

OFFICIAL_RSS_FEEDS = [
    ("Google AI Blog", "https://blog.google/technology/ai/rss/"),
    ("OpenAI News", "https://openai.com/news/rss.xml"),
    ("Anthropic News", "https://www.anthropic.com/news/rss.xml"),
]


def _parse_rss_date(raw: str | None) -> datetime:
    if not raw:
        return datetime.now(timezone.utc)
    try:
        dt = parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return datetime.now(timezone.utc)


async def collect_fresh_ai_news(db: Session, hours_window: int = 48) -> dict:
    """
    AI News Engine pipeline:
    1. Fetch from official RSS/blog feeds
    2. Deduplicate by original_url
    3. Filter by real publish time (freshness check)
    4. Save as 'pending' for Admin editorial verification before publishing
    """
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=hours_window)
    added = 0
    skipped = 0
    errors: list[str] = []

    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        for source_name, feed_url in OFFICIAL_RSS_FEEDS:
            try:
                resp = await client.get(feed_url)
                if resp.status_code != 200:
                    errors.append(f"{source_name}: HTTP {resp.status_code}")
                    continue

                root = ET.fromstring(resp.text)
                items = root.findall(".//item")[:8]
                for item in items:
                    title = (item.findtext("title") or "").strip()
                    link = (item.findtext("link") or "").strip()
                    pub_raw = item.findtext("pubDate")
                    desc = (item.findtext("description") or "").strip()

                    if not title or not link:
                        continue

                    published_at = _parse_rss_date(pub_raw)
                    if published_at < cutoff:
                        skipped += 1
                        continue

                    exists = db.query(AINews).filter(AINews.original_url == link).first()
                    if exists:
                        skipped += 1
                        continue

                    news = AINews(
                        title_uz=f"[Tekshiruvda] {title[:180]}",
                        original_title=title[:255],
                        source_name=source_name,
                        original_url=link,
                        published_at=published_at,
                        collected_at=now,
                        summary_uz=(desc[:320] + "...") if len(desc) > 320 else (desc or title),
                        relevance_for_mothers=(
                            "Admin tekshiruvi kutilmoqda: onalar uchun amaliy foyda izohini kiriting."
                        ),
                        verification_status="pending",
                        is_published=False,
                    )
                    db.add(news)
                    added += 1
            except Exception as exc:
                logger.warning("RSS fetch failed for %s: %s", source_name, exc)
                errors.append(f"{source_name}: ulanish xatosi")

    if added > 0:
        db.commit()

    return {
        "added_pending": added,
        "skipped": skipped,
        "errors": errors,
        "checked_at": now.isoformat(),
    }
