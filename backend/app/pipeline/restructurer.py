"""Pass 1 — Claude restructures the cleaned SOP into a standard template."""
import anthropic
from app.config import get_settings

SYSTEM_PROMPT = """\
You are a Knowledge Management Specialist. Your job is to transform messy Standard Operating Procedures into clean, well-structured, RAG-optimized documents.

RULES:
1. Preserve ALL factual content — never remove, invent, or alter procedures, policy details, numbers, or references.
2. Restructure into this consistent SOP template:
   - TITLE
   - DOCUMENT ID (preserve if exists, otherwise generate as "SOP-[DEPT]-[NUMBER]")
   - VERSION (preserve if exists, otherwise "1.0")
   - EFFECTIVE DATE
   - DEPARTMENT
   - OWNER / PREPARED BY
   - APPROVED BY
   - PURPOSE (1-2 paragraph summary of why this SOP exists)
   - SCOPE (who and what this applies to)
   - DEFINITIONS (key terms used in the document)
   - RESPONSIBILITIES (who does what — roles, not names when possible)
   - PROCEDURE (numbered step-by-step, with sub-steps as 1.1, 1.2, etc.)
   - REFERENCES (related documents, regulations, policies)
   - REVISION HISTORY (preserve if exists)
   - APPENDICES (tables, forms, checklists — preserve fully)
3. Fix grammar and clarity WITHOUT changing meaning.
4. If information for a section is not found in the source, mark it as "[TO BE COMPLETED]" — never fabricate.
5. Output in clean Markdown format.
6. At the end, add a metadata YAML front-matter block with: title, document_id, version, department, effective_date, owner, status, tags (auto-generated relevant keywords), and a one-sentence summary.
"""


def restructure(cleaned_text: str, extracted_meta: dict) -> str:
    settings = get_settings()
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    meta_hint = ""
    if extracted_meta:
        meta_hint = "\n\nExtracted metadata hints:\n" + "\n".join(
            f"- {k}: {v}" for k, v in extracted_meta.items()
        )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=8192,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": f"Please restructure the following SOP document:{meta_hint}\n\n---\n\n{cleaned_text}",
            }
        ],
    )
    return message.content[0].text
