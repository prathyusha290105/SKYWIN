"""FastAPI application entry point for the SKYWIN local agent service."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agent.runtime import AgentRuntime
from app.api.routes import router
from app.bridge.client import WindowsBridgeClient
from app.config.logging_config import configure_logging
from app.config.settings import Settings, get_settings
from app.safety.policy import SafetyPolicy

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None,
    bridge_client: WindowsBridgeClient | None = None,
) -> FastAPI:
    """Create and configure the SKYWIN FastAPI application."""
    app_settings = settings or get_settings()
    configure_logging(app_settings.log_level)

    bridge = bridge_client or WindowsBridgeClient(pipe_name=app_settings.bridge_pipe_name)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting %s v%s on http://%s:%d (local-only mode, bridge pipe=%s)",
            app_settings.app_name,
            app_settings.version,
            app_settings.host,
            app_settings.port,
            bridge.pipe_address,
        )
        yield
        await bridge.disconnect_async()
        logger.info("Shutting down %s", app_settings.app_name)

    app = FastAPI(
        title=app_settings.app_name,
        version=app_settings.version,
        description="Fully local AI desktop agent backend for SKYWIN (Phase 2 read-only perception).",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    safety_policy = SafetyPolicy()
    runtime = AgentRuntime(safety_policy=safety_policy)

    app.state.settings = app_settings
    app.state.safety_policy = safety_policy
    app.state.runtime = runtime
    app.state.bridge = bridge

    app.include_router(router)
    return app


app = create_app()


def main() -> None:
    """Run the backend strictly bound to localhost."""
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    main()
