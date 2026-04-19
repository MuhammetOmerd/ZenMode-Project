import time
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm
from app.ai_agents.core.state import AiTaskState
from app.services.ai_logger import log_ai_interaction

class QuestionDecision(BaseModel):
    """Output schema for the Question Agent."""
    thought_process: str = Field(description="Kullanıcının yazdıklarını analiz et, nelerin eksik olduğunu ve hangi detayları sorman gerektiğini adım adım düşün (İç sesin).")
    is_ready: bool = Field(description="Eğer eldeki bilgilerle mantıklı bir görev listesi oluşturulabiliyorsa (veya bir taslak çıkarılabiliyorsa) True dön. Kesinlikle ekstra detaya ihtiyaç varsa False dön.")
    question: str = Field(description="Eğer is_ready False ise kullanıcıya sorulacak zeki ve detaylı soru. Eğer is_ready True ise boş string (\"\") dön.")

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
             "1. ÖNCE DÜŞÜN ('thought_process'): Kullanıcının ne istediğini analiz et. Eksik detaylar varsa neler olduğunu belirle.\n"
             "2. KARAR VER ('is_ready'): Eğer kullanıcı genel bir konsept söylüyorsa (örneğin e-ticaret lansmanı) ve sen bu genel konseptten bile bir TASLAK GÖREV LİSTESİ çıkarabileceksen is_ready=True dön.\n"
             "   - Her detayı bilmene gerek yok. Çok eksik varsa is_ready=False de ve soru sor.\n"
             "3. SORU SOR ('question'): is_ready=False dediysen, 'question' alanına önce kısa bir 'Analiz:' özeti yaz, ardından sorularını sor.\n\n"
             "ÖNEMLİ: Asla 'question' alanını boş bırakarak is_ready=False dönme!\n\n"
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
        thought_process = result.thought_process if hasattr(result, 'thought_process') else result.get('thought_process')
        
        await log_ai_interaction(
            session_id=session_id,
            team_id=team_id,
            user_id=user_id,
            agent_name="question_agent",
            input_data=input_payload,
            output_data={"thought_process": thought_process, "is_ready": is_ready, "question": question},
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
