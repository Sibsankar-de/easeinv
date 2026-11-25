import json
import re
from typing import TypeVar

from pydantic import BaseModel

T = TypeVar("T")


def parse_output_schema(content: str, schema: type[T]) -> T:
    if issubclass(schema, BaseModel):
        cleaned = content.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)
        data = json.loads(cleaned)
        return schema.model_validate(data)
    return schema(content)  # type: ignore[call-arg]


_parse_output_schema = parse_output_schema
