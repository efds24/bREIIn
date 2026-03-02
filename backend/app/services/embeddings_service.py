from google import genai
from google.genai.errors import ClientError
from qdrant_client import QdrantClient
from app.core.config import QDRANT_API_KEY, QDRANT_HOST, QDRANT_COLLECTION, GOOGLE_API_KEY
import uuid
import time
import logging
from langchain_text_splitters import RecursiveCharacterTextSplitter
from qdrant_client.models import Filter, FieldCondition, MatchValue, PayloadSchemaType

logger = logging.getLogger(__name__)

class EmbeddingService:
    def __init__(self, embedding_model):
        self.embedding_model = embedding_model
        self.client = genai.Client(api_key=GOOGLE_API_KEY)
        self.qdrant_client = QdrantClient(
            url=QDRANT_HOST, 
            api_key=QDRANT_API_KEY,
        )
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=100,  
            separators=["\n\n", "\n", ". ", " ", ""]
        )
        self.collection_name = QDRANT_COLLECTION
        self._ensure_payload_indexes()

    def _ensure_payload_indexes(self):
        """Create payload indexes required for filtered searches."""
        try:
            self.qdrant_client.create_payload_index(
                collection_name=self.collection_name,
                field_name="user_id",
                field_schema=PayloadSchemaType.KEYWORD,
            )
            logger.info("Created Qdrant payload index on 'user_id'")
        except Exception:
            # Index already exists or collection not ready — safe to ignore
            pass

    def generate_embedding(self, text, max_retries=3):
        for attempt in range(max_retries):
            try:
                response = self.client.models.embed_content(
                    model=self.embedding_model,
                    contents=text,
                )
                return response.embeddings[0].values
            except ClientError as e:
                if e.status_code == 429 and attempt < max_retries - 1:
                    wait = min(30 * (2 ** attempt), 120)
                    logger.warning(f"Rate limited. Retrying in {wait}s (attempt {attempt + 1}/{max_retries})")
                    time.sleep(wait)
                else:
                    raise
        
    
    def generate_embeddings_for_doc(self, doc_id, content, user_id: str = ""):
        """Split content into chunks, embed each, and store in Qdrant."""
        chunks = self.text_splitter.split_text(content)
        
        for i, chunk in enumerate(chunks):
            chunk_vector = self.generate_embedding(chunk)
            
            payload = {
                "doc_id": doc_id,
                "chunk_index": i,
                "text": chunk,
                "user_id": user_id,
            }
            
            self.qdrant_client.upsert(
                collection_name=self.collection_name,
                points=[
                    {
                        "id": str(uuid.uuid4()),
                        "vector": chunk_vector,
                        "payload": payload
                    }
                ]
            )
    
    
    def query_similar_chunks(self, embeddings: list[list[float]], doc_id: str, top_k=5, user_id: str = ""):
        from qdrant_client.models import Filter, FieldCondition, MatchValue
        results = []
        must_not = [FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
        must = []
        if user_id:
            must.append(FieldCondition(key="user_id", match=MatchValue(value=user_id)))
        for embedding in embeddings:
            search_results = self.qdrant_client.search(
                collection_name=self.collection_name,
                query_vector=embedding,
                query_filter=Filter(
                    must=must if must else None,
                    must_not=must_not,
                ),
                limit=top_k
            )
            results.extend(search_results)
            
        # me quedo con los doc_ids más cercanos y los scores respectivos, para luego filtrar por threshold en la función de graph_service
        doc_id_scores = {}
        for res in results:
            doc_id = res.payload["doc_id"]
            score = res.score
            if doc_id not in doc_id_scores or score > doc_id_scores[doc_id]:
                doc_id_scores[doc_id] = score
        
        # Return list of tuples (doc_id, score) sorted by score descending
        sorted_doc_ids = sorted(doc_id_scores.items(), key=lambda x: x[1], reverse=True)
        return [(doc_id, score) for doc_id, score in sorted_doc_ids[:top_k]]
    
    
    def get_embeddings_for_doc(self, doc_id: str):
        """Retrieve all stored vectors for a document using scroll."""
        from qdrant_client.models import Filter, FieldCondition, MatchValue
        results, _ = self.qdrant_client.scroll(
            collection_name=self.collection_name,
            scroll_filter=Filter(
                must=[FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
            ),
            limit=1000,
            with_vectors=True,
        )
        return [point.vector for point in results]

    def delete_doc_vectors(self, doc_id: str):
        """Remove all vectors for a document from Qdrant."""
        self.qdrant_client.delete(
            collection_name=self.collection_name,
            points_selector=Filter(
                must=[FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
            ),
        )

    def search_similar(self, query: str, top_k: int = 10, doc_id: str = None, user_id: str = ""):
        """Embed a query and return the most similar chunks, filtered by user_id."""
        query_vector = self.generate_embedding(query)
        must_conditions = []
        if doc_id:
            must_conditions.append(FieldCondition(key="doc_id", match=MatchValue(value=doc_id)))
        if user_id:
            must_conditions.append(FieldCondition(key="user_id", match=MatchValue(value=user_id)))

        search_filter = Filter(must=must_conditions) if must_conditions else None
        results = self.qdrant_client.search(
            collection_name=self.collection_name,
            query_vector=query_vector,
            query_filter=search_filter,
            limit=top_k,
        )
        return [
            {"doc_id": r.payload["doc_id"], "text": r.payload["text"], "score": r.score, "chunk_index": r.payload["chunk_index"]}
            for r in results
        ]
        
    def get_chunk_neighbors(self, doc_id: str, chunk_index: int):
        """Get adjacent chunks for a given chunk in a document."""
        results = self.qdrant_client.search(
            collection_name=self.collection_name,
            query_vector=[0.0] * 3072, 
            query_filter=Filter(
                must=[
                    FieldCondition(key="doc_id", match=MatchValue(value=doc_id)),
                    FieldCondition(key="chunk_index", range={"gte": chunk_index - 1, "lte": chunk_index + 1})
                ]
            ),
            limit=3
        )
        return sorted(results, key=lambda r: r.payload["chunk_index"])
    
    