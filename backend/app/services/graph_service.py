from app.core.config import NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD
import neo4j
from langchain_community.graphs import Neo4jGraph
from typing import Dict, Any, List, Optional
from datetime import datetime
import json
from langchain.prompts import PromptTemplate
from collections import Counter
from app.services.llm_service import LLMService
from app.services.embeddings_service import EmbeddingService

class GraphService:
    def __init__(self, llm_service: LLMService, embedding_service: EmbeddingService):
        self.llm_service = llm_service
        self.embedding_service = embedding_service
        self.graph = Neo4jGraph(
            url=NEO4J_URI,
            username=NEO4J_USERNAME,
            password=NEO4J_PASSWORD
        )
        self._initialize_schema()
        
    def _initialize_schema(self):
        """Create constraints and indexes in Neo4j"""
        constraints = [
            # Unique constraint on document ID
            "CREATE CONSTRAINT document_id IF NOT EXISTS FOR (d:Document) REQUIRE d.id IS UNIQUE",
            # Index on document type for faster filtering
            "CREATE INDEX document_type IF NOT EXISTS FOR (d:Document) ON (d.doc_type)",
            # Index on created_at for temporal queries
            "CREATE INDEX document_created IF NOT EXISTS FOR (d:Document) ON (d.created_at)",
            # Index on user_id for per-user isolation
            "CREATE INDEX document_user IF NOT EXISTS FOR (d:Document) ON (d.user_id)",
        ]
        
        for constraint in constraints:
            try:
                self.graph.query(constraint)
            except Exception as e:
                print(f"Constraint/Index already exists or error: {e}")
                
    
    def add_document(
        self,
        doc_id: str,
        content: str,
        doc_type: str,
        title: str,
        metadata: Optional[Dict[str, Any]] = None,
        user_id: str = "",
    ) -> str:
        """
        Add a document to the graph
        
        Args:
            content: Document text content
            doc_type: Type of document (txt, pdf, audio, etc.)
            title: Document title
            metadata: Additional metadata
            user_id: Owner user ID
            
        Returns:
            Document ID
        """
        if metadata is None:
            metadata = {}
        
        # Generate embedding for the document
        self.embedding_service.generate_embeddings_for_doc(doc_id, content, user_id=user_id)
        
        # Convert metadata to JSON string for Neo4j storage
        metadata_json = json.dumps(metadata)
        
        # Extract common metadata fields for easier querying
        source = metadata.get('source', '')
        author = metadata.get('author', '')
        
        # Create document node
        query = """
        CREATE (d:Document {
            id: $id,
            content: $content,
            doc_type: $doc_type,
            title: $title,
            created_at: $created_at,
            metadata_json: $metadata_json,
            source: $source,
            author: $author,
            user_id: $user_id
        })
        RETURN d.id as id
        """
        
        params = {
            "id": doc_id,
            "content": content,
            "doc_type": doc_type,
            "title": title,
            "created_at": datetime.now().isoformat(),
            "metadata_json": metadata_json,
            "source": source,
            "author": author,
            "user_id": user_id,
        }
        
        self.graph.query(query, params) 
        
        # Automatically detect and create relationships
        self._create_relationships(doc_id)
        
        return doc_id
                
    
    def _create_relationships(self, doc_id: str):
        """
        Automatically detect and create relationships for a document.
        Only creates relationships with documents owned by the same user.
        """
        # Get the new document
        doc_query = """
        MATCH (d:Document {id: $doc_id})
        RETURN d
        """
        result = self.graph.query(doc_query, {"doc_id": doc_id})
        doc_embeddings = self.embedding_service.get_embeddings_for_doc(doc_id)
        
        if not result:
            return
        
        new_doc = result[0]['d']
        user_id = new_doc.get('user_id', '')
        
        # 1. Create SEMANTIC_SIMILARITY relationships based on embeddings
        self._create_semantic_relationships(doc_id, doc_embeddings, user_id=user_id)
        
        # 2. Create SIMILAR_TOPIC relationships using LLM
        self._create_topic_relationships(doc_id, new_doc['content'], new_doc['title'], user_id=user_id)
        
        # 3. Create SAME_SOURCE relationships
        if new_doc.get('source'):
            self._create_source_relationships(doc_id, new_doc['source'], user_id=user_id)
        
        # 4. Create TEMPORAL_SEQUENCE relationships
        self._create_temporal_relationships(doc_id, new_doc['created_at'], user_id=user_id)
        
        # 5. Create REFERENCES relationships by detecting mentions
        self._create_reference_relationships(doc_id, new_doc['content'], user_id=user_id)
    
    def _create_semantic_relationships(self, doc_id: str, embeddings: list[list[float]], threshold: float = 0.65, user_id: str = ""):
        """Create relationships based on embedding similarity"""
        # Get all other documents with embeddings
        query = """
        MATCH (d:Document)
        WHERE d.id <> $doc_id AND d.embedding IS NOT NULL
        RETURN d.id as id, d.embedding as embedding
        """
        
        other_docs = self.graph.query(query, {"doc_id": doc_id})
        # calculamos los 25 documentos más similares con qdrant, devolvemos dict de similar ids y scores
        doc_ids_and_scores = self.embedding_service.query_similar_chunks(embeddings, doc_id, top_k=25, user_id=user_id)
        # filtramos por threshold y nos quedamos con id y score de los similares
        similar_doc_ids_and_scores = [(doc_id, score) for doc_id, score in doc_ids_and_scores if score > threshold]
        for doc_id, score in similar_doc_ids_and_scores:
            # Create relationship
            rel_query = """
            MATCH (d1:Document {id: $doc_id})
            MATCH (d2:Document {id: $other_id})
            MERGE (d1)-[r:SEMANTIC_SIMILARITY]->(d2)
            SET r.score = $similarity
            """
            
            self.graph.query(rel_query, {
                "doc_id": doc_id,
                "other_id": doc_id,
                "similarity": float(score)
            })
            
                
    def _create_topic_relationships(self, doc_id: str, content: str, title: str, user_id: str = ""):
        """Use LLM to extract topics and create relationships"""
        # Extract all existing main topics for this user
        query = """
        MATCH (d:Document)
        WHERE d.main_topic IS NOT NULL AND d.user_id = $user_id
        RETURN DISTINCT d.main_topic as main_topic
        """
        existing_topics = [record['main_topic'] for record in self.graph.query(query, {"user_id": user_id})]
        # Extract topics from the new document
        topic_prompt = PromptTemplate(
            input_variables=["title", "content", "existing_topics"],
            template="""
            Analyze the following document and extract:
            1. Main topic: ONLY 2-3 words, no more, be general and concise. If the main topic of the document corresponds to one of these existing ones, use one of these: {existing_topics}
            2. 3-5 key subtopics (comma-separated)
            
            Title: {title}
            Content: {content}
            
            Respond in this format and in the same language as the rest of the topics:
            MAIN_TOPIC: <topic>
            SUBTOPICS: <subtopic1>, <subtopic2>, ...
            """
        )

        # hacemos chunking por si el texto es muy largo
        chunk_size = 2000
        chunks = [content[i:i+chunk_size] for i in range(0, len(content), chunk_size)]

        all_subtopics = set()
        main_topic_candidates = []

        for chunk in chunks:
            prompt = topic_prompt.format(title=title, content=chunk, existing_topics=existing_topics)
            response_text = self.llm_service.generate_response(prompt)
            
            main_topic = ""
            subtopics = []
            
            for line in response_text.split('\n'):
                if line.startswith('MAIN_TOPIC:'):
                    main_topic = line.replace('MAIN_TOPIC:', '').strip()
                    if main_topic:
                        main_topic_candidates.append(main_topic)
                elif line.startswith('SUBTOPICS:'):
                    subtopics.extend([s.strip() for s in line.replace('SUBTOPICS:', '').split(',')])
            
            all_subtopics.update(subtopics)

        # Elegir el main topic más frecuente entre los chunks
        main_topic_final = Counter(main_topic_candidates).most_common(1)[0][0] if main_topic_candidates else ""
        subtopics_final = [s for s, _ in Counter(all_subtopics).most_common(5)]
        
        # Store topics in document
        update_query = """
        MATCH (d:Document {id: $doc_id})
        SET d.main_topic = $main_topic,
            d.subtopics = $subtopics
        """
        
        self.graph.query(update_query, {
            "doc_id": doc_id,
            "main_topic": main_topic_final,
            "subtopics": subtopics_final
        })
        
        # Create SIMILAR_TOPIC relationships (same user only)
        topic_rel_query = """
        MATCH (d1:Document {id: $doc_id})
        MATCH (d2:Document)
        WHERE d1.id <> d2.id
          AND d2.user_id = d1.user_id
          AND d1.main_topic IS NOT NULL
          AND d2.main_topic IS NOT NULL
          AND toLower(d1.main_topic) = toLower(d2.main_topic)
        MERGE (d1)-[r:SIMILAR_TOPIC]->(d2)
        SET r.topic = d1.main_topic
        """
        
        self.graph.query(topic_rel_query, {"doc_id": doc_id})
        
        # Create RELATED_SUBTOPIC relationships (same user only)
        subtopic_rel_query = """
        MATCH (d1:Document {id: $doc_id})
        MATCH (d2:Document)
        WHERE d1.id <> d2.id
          AND d2.user_id = d1.user_id
          AND d1.subtopics IS NOT NULL
          AND d2.subtopics IS NOT NULL
          AND any(st1 IN d1.subtopics WHERE any(st2 IN d2.subtopics WHERE toLower(st1) = toLower(st2)))
        MERGE (d1)-[r:RELATED_SUBTOPIC]->(d2)
        """
        
        self.graph.query(subtopic_rel_query, {"doc_id": doc_id})
    
    def _create_source_relationships(self, doc_id: str, source: str, user_id: str = ""):
        """Create relationships between documents from the same source (same user)"""
        query = """
        MATCH (d1:Document {id: $doc_id})
        MATCH (d2:Document)
        WHERE d1.id <> d2.id
          AND d2.source = $source
          AND d2.user_id = d1.user_id
        MERGE (d1)-[r:SAME_SOURCE]->(d2)
        SET r.source = $source
        """
        
        self.graph.query(query, {"doc_id": doc_id, "source": source})
        
                
    def _create_temporal_relationships(self, doc_id: str, created_at: str, user_id: str = ""):
        """Create temporal sequence relationships (same user)"""
        query = """
        MATCH (d1:Document {id: $doc_id})
        MATCH (d2:Document)
        WHERE d1.id <> d2.id
          AND d2.created_at < $created_at
          AND d2.user_id = d1.user_id
        WITH d1, d2
        ORDER BY d2.created_at DESC
        LIMIT 3
        MERGE (d2)-[r:TEMPORAL_SEQUENCE]->(d1)
        SET r.time_diff = duration.between(datetime(d2.created_at), datetime(d1.created_at))
        """
        
        self.graph.query(query, {"doc_id": doc_id, "created_at": created_at})
                
    def _create_reference_relationships(self, doc_id: str, content: str, user_id: str = ""):
        """Detect if document references other documents by title (same user)"""
        # Get all other document titles for this user
        query = """
        MATCH (d:Document)
        WHERE d.id <> $doc_id AND d.user_id = $user_id
        RETURN d.id as id, d.title as title
        """
        
        other_docs = self.graph.query(query, {"doc_id": doc_id, "user_id": user_id})
        
        # Check if any titles are mentioned in content
        content_lower = content.lower()
        for doc in other_docs:
            if doc['title'].lower() in content_lower:
                # Create REFERENCES relationship
                ref_query = """
                MATCH (d1:Document {id: $doc_id})
                MATCH (d2:Document {id: $ref_id})
                MERGE (d1)-[r:REFERENCES]->(d2)
                """
                
                self.graph.query(ref_query, {
                    "doc_id": doc_id,
                    "ref_id": doc['id']
                })
                
    def get_all_documents(self):
        # Retrieve all documents
        retrieval_query = """
        MATCH (d:Document)
        RETURN d.id as id,
               d.title as title,
               d.content as content,
               d.doc_type as doc_type,
               d.main_topic as main_topic
        """
        
        return self.graph.query(retrieval_query)
                
                
    def visualize_graph(self, limit: int = 50, user_id: str = "") -> Dict[str, Any]:
        """
        Get graph structure for visualization, filtered by user_id.
        """
        query = """
        MATCH (d:Document)
        WHERE d.user_id = $user_id
        WITH d LIMIT $limit
        OPTIONAL MATCH (d)-[r]->(d2:Document)
        RETURN collect(DISTINCT {
            id: d.id,
            title: d.title,
            type: d.doc_type,
            topic: d.main_topic,
            subtopics: d.subtopics
        }) as nodes,
        collect({
            source: d.id,
            target: d2.id,
            type: type(r)
        }) as relationships
        """
        
        result = self.graph.query(query, {"limit": limit, "user_id": user_id})
        if not result:
            return {"nodes": [], "relationships": []}
        
        data = result[0]
        # Filter out relationships with null targets (from OPTIONAL MATCH)
        clean_rels = [
            r for r in (data.get("relationships") or [])
            if r.get("source") and r.get("target") and r.get("type")
        ]
        # Ensure subtopics is always a list
        clean_nodes = []
        for n in (data.get("nodes") or []):
            if not n.get("id"):
                continue
            node = dict(n)
            st = node.get("subtopics")
            if not isinstance(st, list):
                node["subtopics"] = []
            node.setdefault("title", "Sin título")
            node.setdefault("type", "unknown")
            node.setdefault("topic", "General")
            clean_nodes.append(node)
        
        return {"nodes": clean_nodes, "relationships": clean_rels}

    def get_document_stats(self, user_id: str = "") -> Dict[str, Any]:
        """Get statistics about the document graph for a specific user."""
        query = """
        MATCH (d:Document)
        WHERE d.user_id = $user_id
        OPTIONAL MATCH (d)-[r]->()  
        RETURN 
            count(DISTINCT d) as total_documents,
            count(DISTINCT d.doc_type) as document_types,
            collect(DISTINCT d.doc_type) as types_list,
            count(r) as total_relationships,
            collect(DISTINCT type(r)) as relationship_types
        """
        
        result = self.graph.query(query, {"user_id": user_id})
        return result[0] if result else {}
    
    def get_document_by_id(self, doc_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve a document and its relationships by ID"""
        query = """
        MATCH (d:Document {id: $doc_id})
        OPTIONAL MATCH (d)-[r]->(related)
        RETURN d.id as id,
               d.title as title,
               d.content as content,
               d.doc_type as doc_type,
               d.main_topic as main_topic,
               d.subtopics as subtopics,
               collect(DISTINCT {
                   id: related.id,
                   title: related.title,
                   type: type(r),
                   relationship_properties: properties(r)
               }) as related_documents
        """
        
        result = self.graph.query(query, {"doc_id": doc_id})
        return result[0] if result else None
    
    
    def query(
        self,
        question: str,
        k: int = 5,
        use_graph_context: bool = True
    ) -> str:
        """
        Query the RAG system using Qdrant embeddings + Neo4j graph.
        """
        # Generar embedding de la pregunta
        question_embedding = self.embedding_service.embed_query(question)
        
        # Consultar Qdrant: top chunks
        top_chunks = self.embedding_service.query_similar_chunks(
            embedding=question_embedding,
            doc_id=None,
            top_k=20  
        )
        
        # Agregar scores por doc_id
        doc_scores = {}
        for chunk in top_chunks:
            doc_id = chunk['payload']['doc_id']
            score = chunk['score']
            doc_scores[doc_id] = max(score, doc_scores.get(doc_id, 0))  
        
        # Top k documentos
        top_doc_ids = sorted(doc_scores.items(), key=lambda x: x[1], reverse=True)[:k]
        top_doc_ids = [doc_id for doc_id, score in top_doc_ids]
        
        # content and relationships Neo4j
        documents = []
        for doc_id in top_doc_ids:
            doc = self.get_document_by_id(doc_id)
            if doc:
                documents.append(doc)
        
        # build context
        context_parts = []
        for i, doc in enumerate(documents):
            context_part = f"\n--- Document {i+1}: {doc['title']} (Type: {doc['doc_type']}) ---\n"
            context_part += doc['content']
            
            if use_graph_context and 'related_documents' in doc and doc['related_documents']:
                context_part += "\n\nRelated Documents:\n"
                for rel in doc['related_documents'][:3]:  # Limitar a 3 relaciones por doc
                    context_part += f"- [{rel['type']}] {rel['title']}: {rel['relationship_properties'].get('score','')}...\n"
            
            context_parts.append(context_part)
        
        context = "\n".join(context_parts)
        
        # prompt
        qa_prompt = PromptTemplate(
            input_variables=["context", "question"],
            template="""
            You are a helpful assistant that answers questions based on the provided context from a knowledge graph.
            Use the document content and relationship information to provide comprehensive answers.

            Context from knowledge graph:
            {context}

            Question: {question}

            Answer (IMPORTANT: you have to answer in the same language as the question, be concise but comprehensive, cite document titles when relevant):
            """
        )
        
        prompt = qa_prompt.format(context=context, question=question)
        
        # llamar a LLM
        response = self.llm_service.generate_response(prompt)
        
        return response['message']['content']
    
    
    def query_by_doc_id(
        self,
        doc_id: str,
        question: str
    ) -> str:
        """Query a specific document and its relationships by ID"""
        doc = self.get_document_by_id(doc_id)
        if not doc:
            return "Document not found."
        
        chunks = self.embedding_service.search_similar(query=question, doc_id=doc_id)
        # cogemos el chunk que más score tiene y obtenemos sus vecinos
        if chunks:
            top_chunk = chunks[0]
            context_window = self.embedding_service.get_chunk_neighbors(
                doc_id=doc_id,
                chunk_index=top_chunk['chunk_index']
            )
        
        # build context from windowed chunks
        context = f"Document Title: {doc['title']}\nContent: {doc['content']}\n"
        for chunk in context_window:
            context += f"\nChunk {chunk.payload['chunk_index']}: {chunk.payload['text']}\n"
        
        prompt = PromptTemplate(
            input_variables=["context", "question"],
            template="""
            You are a helpful assistant that answers questions based on the provided context from a knowledge graph.
            Use the document content and relationship information to provide comprehensive answers.

            Context from knowledge graph:
            {context}

            Question: {question}

            Answer (IMPORTANT: you have to answer in the same language as the question, be concise but comprehensive, cite document titles when relevant):
            """
        ).format(context=context, question=question)
        
        response = self.llm_service.generate_response(prompt)
        return response