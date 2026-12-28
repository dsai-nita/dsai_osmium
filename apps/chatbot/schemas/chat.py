from pydantic import BaseModel, Field
from typing import Literal, Optional, Any


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., description="User prompt or question")
    history: list[ChatMessage] = Field(
        default_factory=list,
        description="Previous conversation turns for context",
    )
    stream: bool = Field(
        default=True,
        description="Whether to stream the response via Server-Sent Events",
    )


class ToolCallDetail(BaseModel):
    name: str
    arguments: dict[str, Any]
    output: Any


class ChatResponse(BaseModel):
    content: str
    tool_calls: list[ToolCallDetail] = Field(default_factory=list)
