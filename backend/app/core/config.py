
import os
from dotenv import load_dotenv
load_dotenv()

OLLAMA_API_KEY = os.getenv("OLLAMA_API_KEY")
NEO4J_URI = os.getenv("NEO4J_URI")
NEO4J_USERNAME = os.getenv("NEO4J_USERNAME")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE")
AURA_INSTANCEID = os.getenv("AURA_INSTANCEID")
AURA_INSTANCENAME = os.getenv("AURA_INSTANCENAME")

QDRANT_HOST = os.getenv("QDRANT_HOST")
QDRANT_API_KEY = os.getenv("QDRANT_API_KEY")
QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION")

EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "multilingual-e5-large")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-oss:120b")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

