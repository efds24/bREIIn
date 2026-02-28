from app.core.config import OLLAMA_API_KEY
from ollama import Client

class LLMService:
    def __init__(self, model):
        self.llm_client = Client(
            host="https://ollama.com",
            headers={'Authorization': 'Bearer ' + OLLAMA_API_KEY}
        )
        self.model = model

    def generate_response(self, prompt):
        response = self.llm_client.chat(
            model=self.model,
            messages=[{'role': 'user', 'content': prompt}]
        )
        return response['message']['content']