import json
from datetime import datetime
from typing import Any
from motor.motor_asyncio import AsyncIOMotorClient

from config import get_settings
from rag import retriever

settings = get_settings()

# Optional Async MongoDB client
mongo_client: AsyncIOMotorClient | None = None
if settings.mongodb_uri:
    try:
        mongo_client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    except Exception as e:
        print(f"Warning: Failed to initialize MongoDB client: {e}")

def _get_db():
    try:
        return mongo_client.get_default_database()
    except Exception:
        return mongo_client["test"]


async def get_club_knowledge(query: str) -> dict[str, Any]:
    """
    Search DSAI Club knowledge base, FAQs, policies, AIspire recruitment info,
    and guidelines via RAG retriever.
    """
    docs = retriever.query(query, top_k=3)
    if not docs:
        return {
            "success": True,
            "results": [],
            "message": "No specific knowledge base matches found.",
        }
    return {
        "success": True,
        "results": [
            {"topic": d.get("topic"), "content": d.get("content")} for d in docs
        ],
    }


async def get_upcoming_events(
    category: str | None = None, limit: int = 5
) -> dict[str, Any]:
    """
    Fetch upcoming events, workshops, hackathons, or seminars from the club database.
    """
    if mongo_client:
        try:
            db = mongo_client.get_default_database()
            filter_query: dict[str, Any] = {"date": {"$gte": datetime.utcnow()}}
            if category:
                filter_query["category"] = {"$regex": category, "$options": "i"}

            cursor = db.events.find(filter_query).sort("date", 1).limit(limit)
            events = []
            async for doc in cursor:
                events.append({
                    "title": doc.get("title"),
                    "date": doc.get("date").isoformat() if doc.get("date") else None,
                    "category": doc.get("category"),
                    "venue": doc.get("venue"),
                    "description": doc.get("description"),
                    "registrationLink": doc.get("registrationLink"),
                })
            if not events:
                past_filter = {"category": filter_query["category"]} if category else {}
                cursor = db.events.find(past_filter).sort("date", -1).limit(limit)
                async for doc in cursor:
                    events.append({
                        "title": doc.get("title"),
                        "date": doc.get("date").isoformat() if doc.get("date") else None,
                        "category": doc.get("category"),
                        "venue": doc.get("venue"),
                        "description": doc.get("description"),
                        "registrationLink": doc.get("registrationLink"),
                    })
                return {
                    "success": True,
                    "note": "No upcoming events scheduled; showing most recent club events.",
                    "count": len(events),
                    "events": events,
                }
            return {"success": True, "count": len(events), "events": events}
        except Exception as e:
            print(f"Database query error: {e}")
            return {"success": False, "error": "Database temporarily unavailable."}

    # Fallback response when DB connection is not configured locally
    return {
        "success": True,
        "note": "Live DB not connected; returning standard upcoming event categories.",
        "events": [
            {
                "title": "Hands-on AI/ML Workshop Series",
                "category": "Workshop",
                "venue": "Campus Tech Lab & Online",
                "description": "Weekly interactive coding sessions covering Python, PyTorch, and Computer Vision.",
                "registrationLink": "https://dsai.vercel.app/events",
            }
        ],
    }


async def search_projects(
    tech_stack: str | None = None, category: str | None = None, limit: int = 5
) -> dict[str, Any]:
    """
    Search student innovations and club projects by technology stack or domain category.
    """
    if mongo_client:
        try:
            db = mongo_client.get_default_database()
            filter_query: dict[str, Any] = {}
            if tech_stack:
                filter_query["techStack"] = {"$regex": tech_stack, "$options": "i"}
            if category:
                filter_query["category"] = {"$regex": category, "$options": "i"}

            cursor = db.projects.find(filter_query).sort("year", -1).limit(limit)
            projects = []
            async for doc in cursor:
                projects.append({
                    "title": doc.get("title"),
                    "year": doc.get("year"),
                    "description": doc.get("description"),
                    "techStack": doc.get("techStack", []),
                    "github": doc.get("github"),
                    "demo": doc.get("demo"),
                })
            return {"success": True, "count": len(projects), "projects": projects}
        except Exception as e:
            print(f"Database query error: {e}")
            return {"success": False, "error": "Database temporarily unavailable."}

    return {
        "success": True,
        "note": "Live DB not connected; returning portfolio highlight domains.",
        "projects": [
            {
                "title": "Autonomous Drone Navigation",
                "techStack": ["Python", "OpenCV", "ROS", "PyTorch"],
                "description": "Computer vision-driven obstacle detection and navigation pipeline.",
                "demo": "https://dsai.vercel.app/innovations",
            },
            {
                "title": "DSAI Osmium Platform",
                "techStack": ["React", "FastAPI", "MongoDB", "Grok API"],
                "description": "Official club management and community portal.",
                "demo": "https://dsai.vercel.app",
            },
        ],
    }


    
async def find_club_members(
    role: str | None = None, branch: str | None = None
) -> dict[str, Any]:
    """
    Search DSAI Club squad members, domain leads, executives, or alumni mentors.
    """
    if mongo_client:
        try:
            db = _get_db()
            members = []

            # 1. Founders (uses `designation`, `socialLinks`)
            founder_q: dict[str, Any] = {}
            if role:
                founder_q["designation"] = {"$regex": role, "$options": "i"}
            if branch:
                founder_q["branch"] = {"$regex": branch, "$options": "i"}
            async for doc in db.founders.find(founder_q).sort("order", 1).limit(10):
                socials = doc.get("socialLinks") or {}
                members.append({
                    "name": doc.get("name"),
                    "role": doc.get("designation"),
                    "branch": doc.get("branch"),
                    "bio": doc.get("bio"),
                    "github": socials.get("github"),
                    "linkedin": socials.get("linkedin"),
                })

            # 2. Developers (uses `isActive`, `role` or `designation`)
            dev_q: dict[str, Any] = {"isActive": True}
            if role:
                dev_q["$or"] = [
                    {"role": {"$regex": role, "$options": "i"}},
                    {"designation": {"$regex": role, "$options": "i"}},
                ]
            async for doc in db.developers.find(dev_q).limit(10):
                members.append({
                    "name": doc.get("name"),
                    "role": doc.get("role") or doc.get("designation") or "Developer",
                    "branch": None,
                    "bio": ", ".join(doc.get("skills", [])),
                    "github": doc.get("github"),
                    "linkedin": doc.get("linkedin"),
                })

            # 3. Users (uses `isActive`, `role`, `branch` — never include password/email)
            user_q: dict[str, Any] = {"isActive": True}
            if role:
                user_q["role"] = {"$regex": role, "$options": "i"}
            if branch:
                user_q["branch"] = {"$regex": branch, "$options": "i"}
            async for doc in db.users.find(user_q).limit(10):
                members.append({
                    "name": doc.get("name"),
                    "role": doc.get("role"),
                    "branch": doc.get("branch"),
                    "bio": doc.get("bio"),
                    "github": doc.get("github"),
                    "linkedin": doc.get("linkedin"),
                })

            return {"success": True, "count": len(members[:10]), "members": members[:10]}
        except Exception as e:
            print(f"Database query error: {e}")
            return {"success": False, "error": "Database temporarily unavailable."}

    return {
        "success": True,
        "members": [
            {
                "name": "Ashish Singh",
                "role": "President",
                "bio": "Leading DSAI Club initiatives, AI projects, and community partnerships.",
            }
        ],
    }


# Map tool names to async callable functions
AVAILABLE_TOOLS = {
    "get_club_knowledge": get_club_knowledge,
    "get_upcoming_events": get_upcoming_events,
    "search_projects": search_projects,
    "find_club_members": find_club_members,
}

# Grok / OpenAI Compatible Tool Definitions Schema
TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "get_club_knowledge",
            "description": "Search club documentation, FAQs, AIspire recruitment procedures, fees, eligibility, and meeting policies.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query, topic, or question about DSAI Club.",
                    }
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_upcoming_events",
            "description": "Fetch upcoming workshops, hackathons, and tech talks with dates and registration links.",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "description": "Optional category filter like Workshop, Hackathon, Seminar.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of events to fetch (default: 5).",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_projects",
            "description": "Search club innovations and student projects by technology stack or category.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tech_stack": {
                        "type": "string",
                        "description": "Technology or library filter, e.g., PyTorch, OpenCV, React, ROS.",
                    },
                    "category": {
                        "type": "string",
                        "description": "Project category, e.g., Computer Vision, NLP, Robotics, Web.",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "find_club_members",
            "description": "Find club members, developers, founders, domain leads, executives (e.g. President), and mentors.",
            "parameters": {
                "type": "object",
                "properties": {
                    "role": {
                        "type": "string",
                        "description": "Role to search for, e.g., President, Developer, Founder, Lead, Member, Mentor.",
                    },
                    "branch": {
                        "type": "string",
                        "description": "Engineering branch or department filter.",
                    },
                },
            },
        },
    },
]
