"""Rule-based text cleanup — runs before AI, costs nothing."""
import re
import unicodedata
from typing import Optional


_SMART_QUOTE_MAP = str.maketrans({
    "‘": "'", "’": "'", "“": '"', "”": '"',
    "–": "-", "—": "--", "…": "...",
    " ": " ", "​": "", "﻿": "",
})

_PAGE_HEADER_FOOTER = re.compile(
    r"(?im)^(?:page\s+\d+\s+of\s+\d+|\d+\s*/\s*\d+|confidential\s*[-–]\s*internal use only)\s*$"
)
_EXCESSIVE_BLANK = re.compile(r"\n{3,}")
_TRAILING_SPACES = re.compile(r"[ \t]+$", re.MULTILINE)
_ALL_CAPS_HEADING = re.compile(r"^([A-Z][A-Z\s\d/&:.-]{3,})$", re.MULTILINE)
_NUMBERED_HEADING = re.compile(r"^(\d+(?:\.\d+)*)\s+([A-Z][^\n]+)$", re.MULTILINE)


def normalize_unicode(text: str) -> str:
    text = text.translate(_SMART_QUOTE_MAP)
    return unicodedata.normalize("NFKC", text)


def strip_page_artifacts(text: str) -> str:
    text = _PAGE_HEADER_FOOTER.sub("", text)
    return text


def fix_broken_sentences(text: str) -> str:
    """Rejoin lines that were split mid-sentence by PDF column extraction."""
    lines = text.split("\n")
    result = []
    i = 0
    while i < len(lines):
        line = lines[i]
        # If line ends without sentence-ending punctuation and next line
        # starts with a lowercase letter, merge them.
        if (
            i + 1 < len(lines)
            and line.strip()
            and not line.rstrip().endswith((".", ":", "!", "?", "|"))
            and lines[i + 1].strip()
            and lines[i + 1].lstrip()[0:1].islower()
        ):
            result.append(line.rstrip() + " " + lines[i + 1].lstrip())
            i += 2
        else:
            result.append(line)
            i += 1
    return "\n".join(result)


def remove_duplicate_paragraphs(text: str) -> str:
    paragraphs = text.split("\n\n")
    seen: set[str] = set()
    unique = []
    for p in paragraphs:
        key = p.strip()
        if key and key not in seen:
            seen.add(key)
            unique.append(p)
        elif not key:
            unique.append(p)
    return "\n\n".join(unique)


def normalize_headings(text: str) -> str:
    """Convert all-caps headings to title case with markdown #."""
    def replace_caps(m: re.Match) -> str:
        heading = m.group(1).strip().title()
        return f"## {heading}"

    # Only convert if the line isn't already a markdown heading
    lines = text.split("\n")
    result = []
    for line in lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#"):
            if _ALL_CAPS_HEADING.match(stripped) and len(stripped) < 80:
                line = f"## {stripped.title()}"
        result.append(line)
    return "\n".join(result)


def extract_metadata(text: str) -> dict:
    """Try to extract document metadata from common patterns."""
    meta = {}
    patterns = {
        "title": r"(?:title|document title|sop title)[:\s]+(.+)",
        "version": r"(?:version|rev(?:ision)?)[:\s]+([^\n]+)",
        "department": r"(?:department|dept)[:\s]+([^\n]+)",
        "effective_date": r"(?:effective date|date)[:\s]+([^\n]+)",
        "review_date": r"(?:review date|next review)[:\s]+([^\n]+)",
        "author": r"(?:author|prepared by|written by)[:\s]+([^\n]+)",
        "approved_by": r"(?:approved by|approver)[:\s]+([^\n]+)",
    }
    for key, pattern in patterns.items():
        m = re.search(pattern, text, re.IGNORECASE)
        if m:
            meta[key] = m.group(1).strip()[:200]
    return meta


def detect_issues(text: str) -> list[str]:
    issues = []
    if len(text.strip()) < 200:
        issues.append("Very short document — may indicate a parsing failure.")
    garbled = len(re.findall(r"[^\x00-\x7F]{5,}", text))
    if garbled > 10:
        issues.append(f"Detected {garbled} sequences of non-ASCII characters — possible garbled PDF extraction.")
    if text.count("|") > 5 and "---" not in text:
        issues.append("Possible broken table detected (pipe characters without markdown table separators).")
    return issues


def clean_text(raw_text: str) -> tuple[str, dict, list[str]]:
    """Full cleanup pipeline. Returns (cleaned_text, metadata, issues)."""
    text = normalize_unicode(raw_text)
    text = strip_page_artifacts(text)
    text = fix_broken_sentences(text)
    text = _TRAILING_SPACES.sub("", text)
    text = _EXCESSIVE_BLANK.sub("\n\n", text)
    text = remove_duplicate_paragraphs(text)
    text = normalize_headings(text)
    text = text.strip()

    metadata = extract_metadata(text)
    issues = detect_issues(text)
    return text, metadata, issues
