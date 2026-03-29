from typing import List, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm
from app.ai_agents.core.state import AiTaskState

class TaskRecommendation(BaseModel):
    title: str = Field(..., description="Kısa ve eylem odaklı bir görev başlığı (Örn: 'Kullanıcı giriş endpointinin yazılması')")
    description: str = Field(..., description="Görevin daha ayrıntılı açıklaması, kabul kriterleri.")
    priority: str = Field(..., description="'low', 'medium', 'high', 'urgent' seçeneklerinden biri")
    points: int = Field(..., description="Fibonacci serisine göre tahmini efor büyüklüğü (1, 2, 3, 5, 8 vb.)")
    tags: List[str] = Field(default_factory=list, description="İlişkili etiketler (Örn: ['Backend', 'Auth'])")

class TaskList(BaseModel):
    tasks: List[TaskRecommendation] = Field(..., description="Oluşturulması gereken tasks (görev) listesi")

async def task_builder_node(state: AiTaskState) -> dict:
    """"
    Compiles the final tasks by reading context and conversation history.
    """
    llm = get_llm()
    structured_llm = llm.with_structured_output(TaskList)
    
    prompt = ChatPromptTemplate.from_messages([
        ("system", 
         "Sen uzman bir Agile takım planlayıcısısın. Kullanıcının isteklerine ve diyaloga göre Trello benzeri "
         "bir panoya en ideal görevleri (tasks) çıkarmakla görevlisin.\n"
         "Eldeki Context (şu anki projede var olan görevler): {context}\n\n"
         "Kullanıcıya mantıklı sayıda (genelde 3-8 adet) küçük paketlenmiş görev üret."
        ),
        ("human", "Başlangıç İsteği: {initial_prompt}\n\nDiyalog Geçmişi:\n{dialog_history}\n\n"
         "Bu konuşmalara göre projeye eklenecek görev paketlerini JSON olarak oluştur."
        )
    ])
    
    history = ""
    for msg in state.get("messages", []):
        role = msg.get("role", "unknown")
        content = msg.get("content", "")
        history += f"{role.capitalize()}: {content}\n"
        
    chain = prompt | structured_llm
    
    context_str = str(state.get("context_tasks", "[]"))
    initial_prompt = state.get("initial_prompt", "")
    
    result: TaskList = await chain.ainvoke({
        "context": context_str,
        "initial_prompt": initial_prompt,
        "dialog_history": history if history else "Diyalog yok."
    })
    
    # Dictionary transformation
    drafts = []
    for t in result.tasks:
        drafts.append({
            "title": t.title,
            "description": t.description,
            "priority": t.priority,
            "points": t.points,
            "tags": t.tags
        })
        
    return {"draft_tasks": drafts, "is_done": True}
