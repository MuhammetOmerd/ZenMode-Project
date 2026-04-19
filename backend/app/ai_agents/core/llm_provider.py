from langchain_openai import ChatOpenAI
from app.config import settings

def get_llm(temperature: float = 0.5, model: str = "gpt-4o-mini") -> ChatOpenAI:
    """Initialize and return a ChatOpenAI instance based on app settings."""
    api_key = settings.OPENAI_API_KEY
    if not api_key or api_key == "your-openai-api-key-here":
        raise ValueError("OpenAI API key is missing or invalid.")
        
    return ChatOpenAI(
        model=model,
        temperature=temperature,
        openai_api_key=api_key
    )
