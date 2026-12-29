import os
from pathlib import Path

from dotenv import load_dotenv
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    OpenAI,
    OpenAIError,
)
from pydantic import ValidationError

from schemas.todo import GeneratedTaskList

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

SYSTEM_PROMPT = SYSTEM_PROMPT = """
You are a practical task-management assistant. Convert the user's description into a clean, actionable list of tasks.

Rules:
1. Match granularity to the input:
   - If the input is a single, straightforward action (e.g., "Pay the electricity bill"), return ONLY 1 task. Do not break simple chores into micro-steps.
   - Only split into multiple tasks when the input describes a multi-step goal or project.
2. Never list mutually exclusive alternatives as separate tasks (e.g., do not create separate tasks for "pay online", "pay by phone", and "pay in person").
3. Stick strictly to what the user asked for—do not invent extra steps unless they are clearly necessary.
4. Priority scale: 1 = Low, 2 = Medium, 3 = High. (Adjust if your app uses the reverse.)
5. Always set complete = false for newly generated tasks.
6. If the input is gibberish or has no actionable tasks, return an empty list [].
"""


class LLMServiceError(Exception):
    """Raised when the LLM provider returns an error or invalid output."""


def _load_llm_config() -> dict[str, str | float]:
    load_dotenv(ENV_PATH, override=False)

    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    model = os.getenv("LLM_MODEL", "").strip()
    api_key = os.getenv("LLM_API_KEY", "").strip()
    timeout_raw = os.getenv("LLM_TIMEOUT_SECONDS", "60").strip()

    missing = []
    if not base_url:
        missing.append("LLM_BASE_URL")
    if not model:
        missing.append("LLM_MODEL")
    if missing:
        raise ValueError(
            f"Missing required LLM environment variables: {', '.join(missing)}"
        )

    try:
        timeout_seconds = float(timeout_raw) if timeout_raw else 60.0
    except ValueError as exc:
        raise ValueError("LLM_TIMEOUT_SECONDS must be a valid number") from exc

    return {
        "base_url": base_url,
        "model": model,
        "api_key": api_key,
        "timeout": timeout_seconds,
    }


def _create_openai_client(config: dict[str, str | float]) -> OpenAI:
    # The OpenAI SDK requires a non-empty api_key even for local servers like Ollama.
    return OpenAI(
        api_key=str(config["api_key"]) or "not-needed",
        base_url=str(config["base_url"]),
        timeout=float(config["timeout"]),
    )


def generate_tasks_from_description(
    description: str,
    work_title: str | None = None,
    work_description: str | None = None,
) -> GeneratedTaskList:
    """Send a user description to the LLM using Structured Outputs and return Pydantic tasks."""
    config = _load_llm_config()
    client = _create_openai_client(config)

    user_parts = []
    if work_title:
        user_parts.append(f"Work title: {work_title.strip()}")
    if work_description:
        user_parts.append(f"Work description: {work_description.strip()}")
    user_parts.append(f"Task request: {description.strip()}")
    user_prompt = "\n".join(user_parts)

    try:
        completion = client.chat.completions.parse(
            model=str(config["model"]),
            temperature=0.2,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format=GeneratedTaskList,
        )
    except APITimeoutError as exc:
        raise LLMServiceError(
            f"LLM request timed out after {config['timeout']} seconds"
        ) from exc
    except APIConnectionError as exc:
        raise LLMServiceError(
            f"Could not reach LLM endpoint ({config['base_url']}): {exc}"
        ) from exc
    except APIStatusError as exc:
        raise LLMServiceError(
            f"LLM request failed with HTTP {exc.status_code}: {exc.message}"
        ) from exc
    except (OpenAIError, ValidationError) as exc:
        raise LLMServiceError(f"LLM request failed: {exc}") from exc

    if not completion.choices or completion.choices[0].message is None:
        raise LLMServiceError("Unexpected response structure from LLM provider")

    message = completion.choices[0].message
    if message.refusal:
        raise LLMServiceError(f"LLM refused request: {message.refusal}")

    if message.parsed is None:
        raise LLMServiceError("LLM returned no parsed task list")

    print(message.parsed,'message coming from llm.......')
    return message.parsed
