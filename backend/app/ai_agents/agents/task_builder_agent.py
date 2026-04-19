import time
from typing import List, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm
from app.ai_agents.core.state import AiTaskState
from app.services.ai_logger import log_ai_interaction

class TaskRecommendation(BaseModel):
    title: str = Field(..., description="Kısa ve eylem odaklı bir görev başlığı (Örn: 'Kullanıcı giriş endpointinin yazılması')")
    description: str = Field(..., description="Görevin daha ayrıntılı açıklaması, kabul kriterleri.")
    priority: str = Field(..., description="'low', 'medium', 'high', 'urgent' seçeneklerinden biri")
    points: int = Field(..., description="Fibonacci serisine göre tahmini efor büyüklüğü (1, 2, 3, 5, 8 vb.)")
    tags: List[str] = Field(default_factory=list, description="İlişkili etiketler (Örn: ['Backend', 'Auth'])")

class TaskList(BaseModel):
    thought_process: str = Field(..., description="Kullanıcının isteklerini analiz et ve hangi görevleri oluşturman gerektiğini adım adım planla (iç sesin).")
    tasks: List[TaskRecommendation] = Field(..., description="Oluşturulması gereken tasks (görev) listesi. Asla boş liste dönme, en azından bir taslak görev listesi oluştur.")

async def task_builder_node(state: AiTaskState) -> dict:
    """"
    Compiles the final tasks by reading context and conversation history.
    """
    start_time = time.time()
    session_id = state.get("session_id", "unknown")
    user_id = state.get("user_id")
    team_id = state.get("team_id")

    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(TaskList)
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", 
             "Sen uzman bir Proje Yöneticisisin. Görevin, karmaşık istekleri (Yazılım, Pazarlama, Finans vb.) atomik ve uygulanabilir görevlere (Task) dönüştürmek.\n\n"
             "İŞ AKIŞIN (ZİHİNSEL SÜREÇ):\n"
             "1. ANALİZ: Kullanıcının vizyonunu ve diyalog geçmişini oku. Ne başarmaya çalıştıklarını anla.\n"
             "2. PARÇALAMA (BREAKDOWN): İşi mantıksal aşamalara (Fazlara) ayır. Projenin türüne (Yazılım ise Frontend/Backend; Pazarlama ise Sosyal Medya/İçerik vb.) göre parçala.\n"
             "3. ATOMİK GÖREVLER: Her aşama için bağımsız olarak tamamlanabilecek somut görevler üret. Asla boş liste dönme.\n\n"
             "KURALLAR:\n"
             "- Mevcut görevleri (Context) inceleyerek çakışan veya tekrarlanan işler üretme: {context}\n"
             "- Görev başlıkları eylem odaklı olmalı (Örn: 'X Raporunun hazırlanması').\n"
             "- Açıklama kısmında alt başlıklar, detaylar veya kabul kriterleri belirt."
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
        
        input_payload = {
            "context": context_str,
            "initial_prompt": initial_prompt,
            "dialog_history": history if history else "Diyalog yok."
        }
        
        result: TaskList = await chain.ainvoke(input_payload)
        
        latency_ms = int((time.time() - start_time) * 1000)
        
        # Dictionary transformation - handle both object and dict formats
        tasks_source = result.tasks if hasattr(result, 'tasks') else result.get('tasks', [])
        
        thought_process = result.thought_process if hasattr(result, 'thought_process') else result.get('thought_process', '')
        
        await log_ai_interaction(
            session_id=session_id,
            team_id=team_id,
            user_id=user_id,
            agent_name="task_builder_agent",
            input_data=input_payload,
            output_data={"thought_process": thought_process, "task_count": len(tasks_source)},
            latency_ms=latency_ms,
            status="success"
        )
        
        drafts = []
        for t in tasks_source:
            # Access each task property safely
            title = t.title if hasattr(t, 'title') else t.get('title', 'Başlıksız Görev')
            desc = t.description if hasattr(t, 'description') else t.get('description', '')
            prio = t.priority if hasattr(t, 'priority') else t.get('priority', 'medium')
            pts = t.points if hasattr(t, 'points') else t.get('points', 0)
            tags = t.tags if hasattr(t, 'tags') else t.get('tags', [])
            
            drafts.append({
                "title": title,
                "description": desc,
                "priority": prio,
                "points": pts,
                "tags": tags
            })
            
        return {"draft_tasks": drafts, "is_done": True}

    except Exception as e:
        latency_ms = int((time.time() - start_time) * 1000)
        await log_ai_interaction(
            session_id=session_id,
            team_id=team_id,
            user_id=user_id,
            agent_name="task_builder_agent",
            input_data={"error_at": "task_builder_node"},
            status="error",
            error_message=str(e),
            latency_ms=latency_ms
        )
        raise e
