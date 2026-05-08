"""RAG retrieval + Claude-synthesized answers."""
import anthropic
from app.config import get_settings
from app.pipeline.embedder import query_chunks


def search_and_answer(
    question: str,
    n_results: int = 8,
    department: str = "",
    document_uuid: str = "",
) -> dict:
    settings = get_settings()

    where: dict = {}
    if department:
        where["department"] = department
    if document_uuid:
        where["document_uuid"] = document_uuid

    hits = query_chunks(question, n_results=n_results, where=where or None)

    if not hits:
        return {"answer": "No relevant documents found.", "sources": []}

    context_parts = []
    for i, hit in enumerate(hits):
        meta = hit["metadata"]
        context_parts.append(
            f"[Source {i+1}: {meta.get('title', 'Unknown')} — {meta.get('section_title', '')}]\n{hit['content']}"
        )
    context = "\n\n---\n\n".join(context_parts)

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=2048,
        system=(
            "You are a helpful Knowledge Management Assistant. "
            "Answer the user's question using ONLY the provided document excerpts. "
            "Always cite your sources using [Source N] notation. "
            "If the answer is not in the provided context, say so clearly."
        ),
        messages=[
            {
                "role": "user",
                "content": f"CONTEXT:\n{context}\n\nQUESTION: {question}",
            }
        ],
    )

    return {
        "answer": message.content[0].text,
        "sources": [
            {
                "chunk_id": h["chunk_id"],
                "score": round(h["score"], 3),
                "section_title": h["metadata"].get("section_title", ""),
                "document_title": h["metadata"].get("title", ""),
                "document_uuid": h["metadata"].get("document_uuid", ""),
                "content_preview": h["content"][:300],
            }
            for h in hits
        ],
    }
