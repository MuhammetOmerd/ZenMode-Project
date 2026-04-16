import time
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm
from app.ai_agents.core.state import AiTaskState
from app.services.ai_logger import log_ai_interaction

class QuestionDecision(BaseModel):
    """Output schema for the Question Agent."""
    is_ready: bool = Field(description="True if there is enough information to generate tasks. False if we must ask a clarifying question.")
    question: Optional[str] = Field(default=None, description="The clarifying question to ask in Turkish. None if is_ready is True.")

async def question_node(state: AiTaskState) -> dict:
    """
    Analyzes the current context and asks a question if details are missing.
    Otherwise flags 'is_done' to transition to generation.
    """
    start_time = time.time()
    session_id = state.get("session_id", "unknown")
    user_id = state.get("user_id")
    team_id = state.get("team_id")
    
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(QuestionDecision)
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", 
             "Sen uzman bir Senior Yazılım Mimarı ve Ürün Yöneticisisin.\n"
             "Görevin, kullanıcının vizyonunu anlamak ve bunu uygulanabilir, küçük parçalara (atomik görevlere) dönüştürmek için gereken bilgiyi toplamak.\n\n"
             "STRATEJİ:\n"
             "1. Kullanıcının isteğini derinlemesine analiz et (Frontend, Backend, Veritabanı, Güvenlik, UX).\n"
             "2. Eksik veya belirsiz noktalar varsa, 'question' alanına önce kısa bir 'Analiz:' özeti yaz (örneğin: 'Anladığım kadarıyla bir auth sistemi istiyorsun ama mail altyapısı belirsiz...'), ardından kritik sorularını sor.\n"
             "3. Sadece bir soruyla sınırlı kalma, konuyu aydınlatacak kritik noktaları (teknoloji seçimi, kullanıcı akışı vb.) sorgula.\n"
             "4. Eğer eldeki bilgilerle profesyonel bir iş listesi oluşturulabiliyorsa is_ready=True dön.\n"
             "5. ÖNEMLİ: Eğer is_ready=False ise 'question' alanı ASLA boş kalmamalıdır.\n\n"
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
        
        input_payload = {
            "context": context_str,
            "initial_prompt": initial_prompt,
            "dialog_history": history if history else "Henüz bir diyalog yok."
        }
        
        result: QuestionDecision = await chain.ainvoke(input_payload)
        
        latency_ms = int((time.time() - start_time) * 1000)
        
        # Ensure we can access fields whether it's a dict or an object
        is_ready = result.is_ready if hasattr(result, 'is_ready') else result.get('is_ready', False)
        question = result.question if hasattr(result, 'question') else result.get('question')
        
        await log_ai_interaction(
            session_id=session_id,
            team_id=team_id,
            user_id=user_id,
            agent_name="question_agent",
            input_data=input_payload,
            output_data={"is_ready": is_ready, "question": question},
            latency_ms=latency_ms,
            status="success"
        )
        
        if is_ready:
            return {"is_done": True}
        else:
            # Ask question - fallback if AI returned empty question
            is_fallback = False
            if not question:
                is_fallback = True
                content = "Harika bir fikir! Bu projeyi detaylandırmak için sabırsızlanıyorum. Başlamadan önce, kafandaki vizyonu biraz daha açabilir misin? (Örn: Hangi teknolojileri kullanacağız veya kullanıcı akışı tam olarak nasıl olmalı?)"
            else:
                content = question

            if is_fallback:
                await log_ai_interaction(
                    session_id=session_id,
                    team_id=team_id,
                    user_id=user_id,
                    agent_name="question_agent",
                    input_data=input_payload,
                    status="warning",
                    error_message="AI returned empty question while not ready. Fallback used.",
                    is_fallback=True
                )

            new_msg = {"role": "assistant", "content": content}
            return {"messages": [new_msg], "is_done": False}

    except Exception as e:
        latency_ms = int((time.time() - start_time) * 1000)
        await log_ai_interaction(
            session_id=session_id,
            team_id=team_id,
            user_id=user_id,
            agent_name="question_agent",
            input_data={"error_at": "question_node"},
            status="error",
            error_message=str(e),
            latency_ms=latency_ms
        )
        # Re-raise to let API handle it or return a safer state
        raise e
