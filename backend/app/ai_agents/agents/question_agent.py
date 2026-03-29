from typing import Dict, Any, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm
from app.ai_agents.core.state import AiTaskState

class QuestionDecision(BaseModel):
    """Output schema for the Question Agent."""
    is_ready: bool = Field(description="True if there is enough information to generate tasks. False if we must ask a clarifying question.")
    question: Optional[str] = Field(default=None, description="The clarifying question to ask in Turkish. None if is_ready is True.")

async def question_node(state: AiTaskState) -> dict:
    """
    Analyzes the current context and asks a question if details are missing.
    Otherwise flags 'is_done' to transition to generation.
    """
    llm = get_llm()
    structured_llm = llm.with_structured_output(QuestionDecision)
    
    prompt = ChatPromptTemplate.from_messages([
        ("system", 
         "Sen bir mükemmel yazılım planlayıcısı ve takım liderisin.\n"
         "Kullanıcı senden bir projedeki işleri parçalamanı ve görevler (tasks) oluşturmanı istiyor.\n"
         "Eğer senin için yeterli detay yoksa kullanıcıya ZEKİCE tek bir net soru sorarak konuyu aydınlat.\n"
         "Çok detay sorma, basit ve işlevsel ol.\n"
         "Eğer tüm önemli detaylar verilmişse (veya soru sormaya gerek yoksa) is_ready=True dön.\n\n"
         "MEVCUT PROJE GÖREVLERİ (CONTEXT): {context}"
        ),
        ("human", "Kullanıcının İlk İsteği: {initial_prompt}\n\nGelişen Diyalog:\n{dialog_history}")
    ])
    
    # Format dialog history
    history = ""
    for msg in state.get("messages", []):
        role = msg.get("role", "unknown")
        content = msg.get("content", "")
        history += f"{role.capitalize()}: {content}\n"
    
    chain = prompt | structured_llm
    
    context_str = str(state.get("context_tasks", "[]"))
    initial_prompt = state.get("initial_prompt", "")
    
    result: QuestionDecision = await chain.ainvoke({
        "context": context_str,
        "initial_prompt": initial_prompt,
        "dialog_history": history if history else "Henüz bir diyalog yok."
    })
    
    # Ensure we can access fields whether it's a dict or an object
    is_ready = result.is_ready if hasattr(result, 'is_ready') else result.get('is_ready', False)
    question = result.question if hasattr(result, 'question') else result.get('question')
    
    if is_ready:
        return {"is_done": True}
    else:
        # Ask question - fallback if AI returned empty question
        content = question if question else "Anladım. Bu konuda size nasıl yardımcı olabilirim? Biraz daha detay verebilir misiniz?"
        new_msg = {"role": "assistant", "content": content}
        return {"messages": [new_msg], "is_done": False}
