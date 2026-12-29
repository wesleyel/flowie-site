"""Storyboard registry (@storyboard.act) & shared cross-act context."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

from .director import Director


@dataclass
class ShowContext:
    """Shared blackboard passed between acts (DB node IDs + runtime-created IDs)."""

    ids: dict[str, str]
    state: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class ActSpec:
    key: str
    title: str
    fn: Callable[[Director, ShowContext], None]


class Storyboard:
    """Declarative registry for multi-act promo scripts."""

    def __init__(self, name: str, *, db_mode: str = "en_db") -> None:
        self.name = name
        self.db_mode = db_mode
        self._acts: list[ActSpec] = []

    @property
    def acts(self) -> tuple[ActSpec, ...]:
        return tuple(self._acts)

    @property
    def act_keys(self) -> list[str]:
        return [a.key for a in self._acts]

    def act(self, key: str, title: str) -> Callable[[Callable[[Director, ShowContext], None]], Callable[[Director, ShowContext], None]]:
        """Register an act function under a short CLI-selectable `key`."""
        if any(a.key == key for a in self._acts):
            raise ValueError(f"Duplicate act key {key!r} in storyboard {self.name!r}")

        def decorator(fn: Callable[[Director, ShowContext], None]) -> Callable[[Director, ShowContext], None]:
            self._acts.append(ActSpec(key=key, title=title, fn=fn))
            return fn

        return decorator

    def run(self, director: Director, ctx: ShowContext, *, only: set[str] | None = None) -> None:
        if only:
            unknown = only - set(self.act_keys)
            if unknown:
                raise ValueError(f"Unknown act key(s): {sorted(unknown)}. Available: {self.act_keys}")
        for spec in self._acts:
            if only and spec.key not in only:
                continue
            with director.act(spec.key, spec.title):
                spec.fn(director, ctx)
