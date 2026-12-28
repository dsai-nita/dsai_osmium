import asyncio
import json
from typing import AsyncGenerator
from openai import AsyncOpenAI
import asyncio
import asyncio
import json

from config import get_settings
from schemas.chat import ChatMessage, ChatResponse, ToolCallDetail
from tools.club_tools import AVAILABLE_TOOLS, TOOL_DEFINITIONS
from .prompts import SYSTEM_PROMPT

settings = get_settings()


def get_client() -> AsyncOpenAI:
    return AsyncOpenAI(
        api_key=settings.xai_api_key or "placeholder_key",
        base_url=settings.xai_base_url,
    )


class AgentOrchestrator:
    """
    Agentic Orchestrator implementing ReAct tool-calling loop
    powered by xAI's Grok API.
    """

    def __init__(self):
        self.model = settings.grok_model

    def _prepare_messages(
        self, user_message: str, history: list[ChatMessage]
    ) -> list[dict]:
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        for turn in history[-10:]:
            if turn.role in ("user","assistant"):
                messages.append({"role": turn.role, "content": turn.content})
        messages.append({"role": "user", "content": user_message})
        return messages

    async def execute_tool(self, name: str, args_json: str) -> tuple[dict, any]:
        try:
            args = json.loads(args_json) if args_json else {}
        except Exception:
            args = {}

        tool_fn = AVAILABLE_TOOLS.get(name)
        if not tool_fn:
            result = {"error": f"Tool '{name}' is not recognized."}
        else:
            try:
                result = await tool_fn(**args)
            except Exception as e:
                result = {"error": f"Tool execution failed: {str(e)}"}

        return args, result

    async def run(
        self, user_message: str, history: list[ChatMessage]
    ) -> ChatResponse:
        """
        Non-streaming ReAct execution.
        """
        client = get_client()
        messages = self._prepare_messages(user_message, history)
        executed_tools: list[ToolCallDetail] = []

        max_iterations = 4
        iteration = 0

        while iteration < max_iterations:
            iteration += 1
            response = await client.chat.completions.create(
                model=self.model,
                messages=messages,
                tools=TOOL_DEFINITIONS,
                tool_choice="auto",
            )
            message = response.choices[0].message

            # If tool calls are requested by Grok
            if message.tool_calls:
                messages.append(message)
                for tool_call in message.tool_calls:
                    fn_name = tool_call.function.name
                    fn_args = tool_call.function.arguments
                    args_dict, tool_result = await self.execute_tool(fn_name, fn_args)

                    executed_tools.append(
                        ToolCallDetail(
                            name=fn_name,
                            arguments=args_dict,
                            output=tool_result,
                        )
                    )

                    messages.append({
                        "role": "tool",
                        "tool_call_id": tool_call.id,
                        "content": json.dumps(tool_result),
                    })
            else:
                return ChatResponse(
                    content=message.content or "",
                    tool_calls=executed_tools,
                )

        return ChatResponse(
            content=message.content or "Completed response with tool executions.",
            tool_calls=executed_tools,
        )

    async def stream_run(
        self, user_message: str, history: list[ChatMessage]
    ) -> AsyncGenerator[str, None]:
        """
        Streaming ReAct execution emitting Server-Sent Events (SSE).
        """
        client = get_client()
        messages = self._prepare_messages(user_message, history)

        # Initial call to check for tool calls
        response = await client.chat.completions.create(
            model=self.model,
            messages=messages,
            tools=TOOL_DEFINITIONS,
            tool_choice="auto",
        )
        choice = response.choices[0]

        if choice.message.tool_calls:
            messages.append(choice.message)
            for tool_call in choice.message.tool_calls:
                fn_name = tool_call.function.name
                fn_args = tool_call.function.arguments

                yield f"event: tool_start\ndata: {json.dumps({'tool': fn_name})}\n\n"
                args_dict, tool_result = await self.execute_tool(fn_name, fn_args)
                yield f"event: tool_done\ndata: {json.dumps({'tool': fn_name, 'output': tool_result})}\n\n"

                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": json.dumps(tool_result),
                })

            # Stream the synthesized final answer
            stream_response = await client.chat.completions.create(
                model=self.model,
                messages=messages,
                stream=True,
            )
            async for chunk in stream_response:
                delta = chunk.choices[0].delta
                if delta.content:
                    payload = json.dumps({"text": delta.content})
                    yield f"event: message\ndata: {payload}\n\n"
        else:
            # Stream non-tool replies in smooth chunks
            text = choice.message.content or ""
            chunk_size = 12
            for i in range(0, len(text), chunk_size):
                payload = json.dumps({"text": text[i : i + chunk_size]})
                yield f"event: message\ndata: {payload}\n\n"
                await asyncio.sleep(0.02)

        yield "event: done\ndata: [DONE]\n\n"


orchestrator = AgentOrchestrator()
