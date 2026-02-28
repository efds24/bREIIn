from google import genai
from qdrant_client import QdrantClient
from app.core.config import QDRANT_API_KEY, QDRANT_HOST, QDRANT_DB
import uuid
from langchain_text_splitters import RecursiveCharacterTextSplitter
from collections import Counter

class EmbeddingService:
    def __init__(self, embedding_model):
        self.embedding_model = embedding_model
        self.client = genai.Client()
        self.qdrant_client = QdrantClient(
            url=QDRANT_HOST, 
            api_key=QDRANT_API_KEY,
        )
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=100,  
            separators=["\n\n", "\n", ". ", " ", ""]
        )
        self.collection_name = QDRANT_DB

    def generate_embedding(self, text):
        response = self.client.models.embed_content(
            model=self.embedding_model,
            contents=text,
        )
        return response.embeddings[0].values
        
    
    def generate_embeddings_for_doc(self, doc_id, content):

        chunks = self.text_splitter.split_text(content)
        
        for i, chunk in enumerate(chunks):
            chunk_embedding = self.generate_embedding(chunk)
            chunk_embedding_vector = chunk_embedding.embeddings[0].values
            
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
                        "vector": chunk_embedding_vector,
                        "payload": payload
                    }
                ]
            )
    
    
    def query_similar_chunks(self, embeddings: list[list[float]], doc_id: str, top_k=5):
        results = []
        for embedding in embeddings:
            search_results = self.qdrant_client.search(
                collection_name=self.collection_name,
                query_vector=embedding,
                filter={"must_not": [{"key": "doc_id", "match": {"value": doc_id}}]},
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
        search_results = self.qdrant_client.search(
            collection_name=self.collection_name,
            filter={"must": [{"key": "doc_id", "match": {"value": doc_id}}]},
            limit=1000
        )
        return [res.vector for res in search_results]
    
    