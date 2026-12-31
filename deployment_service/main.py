import uvicorn

from src.settings import settings
from src.utils.logger import configure_logging


def main() -> None:
    configure_logging()
    uvicorn.run("src.app:app", host=settings.SERVER_HOST, port=settings.SERVER_PORT)


if __name__ == "__main__":
    main()
