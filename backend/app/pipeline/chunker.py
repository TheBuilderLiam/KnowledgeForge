"""Split restructured Markdown into semantic chunks for RAG."""
import re
import json
from pathlib import Path
import tiktoken

_enc = tiktoken.get_encoding("cl100k_base")
MAX_CHUNK_TOKENS = 1500
HEADING_RE = re.compile(r"^(#{1,3})\s+(.+)$", re.MULTILINE)


def count_tokens(text: str) -> int:
    return len(_enc.encode(text))


def split_at_paragraphs(text: str, max_tokens: int) -> list[str]:
    """Split long text into sub-chunks at paragraph boundaries."""
    paragraphs = text.split("\n\n")
    chunks: list[str] = []
    current: list[str] = []
    current_tokens = 0

    for para in paragraphs:
        t = count_tokens(para)
        if current_tokens + t > max_tokens and current:
            chunks.append("\n\n".join(current))
            current = [para]
            current_tokens = t
        else:
            current.append(para)
            current_tokens += t

    if current:
        chunks.append("\n\n".join(current))
    return chunks


def chunk_document(
    markdown_text: str,
    document_uuid: str,
    document_meta: dict,
) -> list[dict]:
    """Return a list of chunk dicts."""
    sections: list[tuple[str, str]] = []  # (section_title, content)
    current_title = "Introduction"
    current_lines: list[str] = []

    for line in markdown_text.split("\n"):
        m = HEADING_RE.match(line)
        if m:
            if current_lines:
                sections.append((current_title, "\n".join(current_lines).strip()))
            current_title = m.group(2).strip()
            current_lines = []
        else:
            current_lines.append(line)

    if current_lines:
        sections.append((current_title, "\n".join(current_lines).strip()))

    chunks = []
    chunk_index = 0

    for section_title, content in sections:
        if not content.strip():
            continue

        if count_tokens(content) <= MAX_CHUNK_TOKENS:
            sub_chunks = [content]
        else:
            sub_chunks = split_at_paragraphs(content, MAX_CHUNK_TOKENS)

        for sub_idx, sub_content in enumerate(sub_chunks):
            if not sub_content.strip():
                continue
            chunk_id = f"{document_uuid}-{chunk_index:04d}"
            chunks.append({
                "chunk_id": chunk_id,
                "document_uuid": document_uuid,
                "chunk_index": chunk_index,
                "section_title": section_title,
                "sub_index": sub_idx,
                "content": sub_content,
                "token_count": count_tokens(sub_content),
                "document_meta": document_meta,
            })
            chunk_index += 1

    return chunks


def save_chunks(chunks: list[dict], output_path: Path) -> None:
    output_path.write_text(json.dumps(chunks, indent=2, ensure_ascii=False), encoding="utf-8")
