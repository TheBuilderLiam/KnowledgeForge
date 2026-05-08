"""Pass 2 — Claude quality-reviews the restructured output against the original."""
import re
import anthropic
from app.config import get_settings

SYSTEM_PROMPT = """\
You are a Quality Assurance reviewer for restructured SOP documents. You have been given:
1. The ORIGINAL messy SOP text
2. The RESTRUCTURED version

Your job:
- Verify NO factual content was lost, altered, or fabricated in the restructuring.
- Check that all numerical values, dates, policy references, and procedure steps match the original exactly.
- Ensure the YAML metadata tags are accurate and the summary correctly reflects the document.
- Flag any sections marked "[TO BE COMPLETED]" and confirm they genuinely don't exist in the original.
- Rate the restructuring quality on a 1-5 scale for: completeness, accuracy, clarity, and RAG-readiness.
- If issues are found, output a corrected version. If no issues, output the restructured version unchanged.
- Always output the final document in the same Markdown + YAML format.

After the document, append a JSON block like this (delimited by <<<REVIEW_JSON>>> and <<<END_REVIEW>>>):
<<<REVIEW_JSON>>>
{
  "completeness": 5,
  "accuracy": 5,
  "clarity": 4,
  "rag_readiness": 5,
  "overall": 4.75,
  "issues_found": [],
  "corrections_made": [],
  "to_be_completed_confirmed": []
}
<<<END_REVIEW>>>
"""


def review(original_text: str, restructured_text: str) -> tuple[str, dict]:
    """Returns (final_document_text, quality_scores_dict)."""
    settings = get_settings()
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=8192,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": (
                    f"ORIGINAL TEXT:\n---\n{original_text}\n\n"
                    f"RESTRUCTURED VERSION:\n---\n{restructured_text}"
                ),
            }
        ],
    )

    full_response = message.content[0].text

    # Split document from review JSON
    review_match = re.search(
        r"<<<REVIEW_JSON>>>(.*?)<<<END_REVIEW>>>", full_response, re.DOTALL
    )
    quality = {}
    if review_match:
        import json
        try:
            quality = json.loads(review_match.group(1).strip())
        except json.JSONDecodeError:
            pass
        final_doc = full_response[: review_match.start()].strip()
    else:
        final_doc = full_response.strip()

    return final_doc, quality
