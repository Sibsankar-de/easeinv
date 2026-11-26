from collections.abc import Mapping
import re
from typing import Any


def build_message(template: str, context: Mapping[str, Any]) -> str:
    if not context:
        return template
    pattern = re.compile("|".join(re.escape(f"{{{key}}}") for key in context))
    return pattern.sub(lambda match: str(context[match.group(0)[1:-1]]), template)
