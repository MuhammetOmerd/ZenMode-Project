from langgraph.graph import StateGraph, START, END
from app.ai_agents.core.state import AiTaskState
from app.ai_agents.agents.context_agent import fetch_context_node
from app.ai_agents.agents.question_agent import question_node
from app.ai_agents.agents.task_builder_agent import task_builder_node

def route_after_context(state: AiTaskState):
    return "question"

def route_after_question(state: AiTaskState):
    if state.get("is_done"):
        return "builder"
    return END

def route_start(state: AiTaskState):
    # If we already have context or don't need it, skip context node
    # If the user answered the question, the last message is from "user"
    # and we definitely already passed context.
    if state.get("use_context") and not state.get("context_tasks"):
        return "context"
    return "question"

graph_builder = StateGraph(AiTaskState)
graph_builder.add_node("context", fetch_context_node)
graph_builder.add_node("question", question_node)
graph_builder.add_node("builder", task_builder_node)

graph_builder.add_conditional_edges(START, route_start)
graph_builder.add_edge("context", "question")
graph_builder.add_conditional_edges("question", route_after_question)
graph_builder.add_edge("builder", END)

workflow_app = graph_builder.compile()

async def run_ai_workflow_step(state: AiTaskState) -> AiTaskState:
    """
    Runs the workflow graph from the current state.
    """
    new_state = await workflow_app.ainvoke(state)
    return new_state
