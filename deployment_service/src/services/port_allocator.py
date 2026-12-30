class PortPoolExhaustedError(Exception):
    pass


class PortAllocator:
    def __init__(self, start: int, end: int) -> None:
        self._pool: range = range(start, end + 1)
        self._used: dict[str, int] = {}
        self._unusable: set[int] = set()

    def allocate(self, store_key: str) -> int:
        taken = self._unusable.union(self._used.values())
        port = next((port for port in self._pool if port not in taken), None)
        if port is None:
            raise PortPoolExhaustedError("No preview port is available")
        self._used[store_key] = port
        return port

    def reserve(self, store_key: str, port: int) -> None:
        self._used[store_key] = port

    def release(self, store_key: str) -> None:
        self._used.pop(store_key, None)

    def mark_unusable(self, port: int) -> None:
        self._unusable.add(port)
