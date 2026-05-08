"""Embed chunks and store in ChromaDB."""
import chromadb
from chromadb.utils import embedding_functions
from app.config import get_settings
from functools import lru_cache

COLLECTION_NAME = "knowledgeforge"


@lru_cache(maxsize=1)
def get_chroma_client():
    settings = get_settings()
    return chromadb.PersistentClient(path=settings.chroma_persist_dir)


@lru_cache(maxsize=1)
def get_embedding_fn():
    return embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )


def get_collection():
    client = get_chroma_client()
    ef = get_embedding_fn()
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=ef,
        metadata={"hnsw:space": "cosine"},
    )


def upsert_chunks(chunks: list[dict]) -> None:
    """Upsert chunks into ChromaDB — idempotent via chunk_id."""
    if not chunks:
        return
    collection = get_collection()

    ids = [c["chunk_id"] for c in chunks]
    documents = [c["content"] for c in chunks]
    metadatas = []
    for c in chunks:
        dm = c.get("document_meta", {})
        metadatas.append({
            "document_uuid": c["document_uuid"],
            "section_title": c["section_title"],
            "chunk_index": c["chunk_index"],
            "token_count": c["token_count"],
            "department": str(dm.get("department", "")),
            "title": str(dm.get("title", "")),
            "tags": str(dm.get("tags", "")),
            "document_id": str(dm.get("document_id", "")),
        })

    collection.upsert(ids=ids, documents=documents, metadatas=metadatas)


def delete_document_chunks(document_uuid: str) -> None:
    collection = get_collection()
    collection.delete(where={"document_uuid": document_uuid})


def query_chunks(
    query_text: str,
    n_results: int = 10,
    where: dict | None = None,
) -> list[dict]:
    collection = get_collection()
    kwargs: dict = {"query_texts": [query_text], "n_results": n_results, "include": ["documents", "metadatas", "distances"]}
    if where:
        kwargs["where"] = where

    results = collection.query(**kwargs)
    hits = []
    if not results["ids"] or not results["ids"][0]:
        return hits
    for i, chunk_id in enumerate(results["ids"][0]):
        hits.append({
            "chunk_id": chunk_id,
            "content": results["documents"][0][i],
            "metadata": results["metadatas"][0][i],
            "score": 1 - results["distances"][0][i],  # cosine similarity
        })
    return hits
