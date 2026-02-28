from google import genai
from qdrant_client import QdrantClient
from app.core.config import QDRANT_API_KEY, QDRANT_HOST, QDRANT_COLLECTION, GOOGLE_API_KEY
import uuid
from langchain_text_splitters import RecursiveCharacterTextSplitter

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

    def generate_embedding(self, text):
        response = self.client.models.embed_content(
            model=self.embedding_model,
            contents=text,
        )
        return response.embeddings[0].values
        
    
    def generate_embeddings_for_doc(self, doc_id, content):
        """Split content into chunks, embed each, and store in Qdrant."""
        chunks = self.text_splitter.split_text(content)
        
        for i, chunk in enumerate(chunks):
            chunk_vector = self.generate_embedding(chunk)
            
            payload = {
                "doc_id": doc_id,
                "chunk_index": i,
                "text": chunk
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
    
    
    def query_similar_chunks(self, embeddings: list[list[float]], doc_id: str, top_k=5):
        from qdrant_client.models import Filter, FieldCondition, MatchValue
        results = []
        for embedding in embeddings:
            search_results = self.qdrant_client.search(
                collection_name=self.collection_name,
                query_vector=embedding,
                query_filter=Filter(
                    must_not=[FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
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
        from qdrant_client.models import Filter, FieldCondition, MatchValue
        self.qdrant_client.delete(
            collection_name=self.collection_name,
            points_selector=Filter(
                must=[FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
            ),
        )

    def search_similar(self, query: str, top_k: int = 10):
        """Embed a query and return the most similar chunks across all docs."""
        query_vector = self.generate_embedding(query)
        results = self.qdrant_client.search(
            collection_name=self.collection_name,
            query_vector=query_vector,
            limit=top_k,
        )
        return [
            {"doc_id": r.payload["doc_id"], "text": r.payload["text"], "score": r.score}
            for r in results
        ]
    
    