"""Shortcut metadata fetched from `shot.shortcuts` and bound to Director operations."""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any


DEFAULT_OP_SHORTCUT_IDS: dict[str, str] = {
    "zoom": "zoom-in",
    "fold_collapse": "collapse",
    "fold_expand": "expand",
    "star": "star",
    "sidebar": "sidebar",
    "palette_open": "jump",
    "calendar_open": "calendar",
    "complete": "complete",
    "settings": "settings",
    "type_search": "find",
}


def _canonical_args(args: dict[str, Any] | None) -> str:
    if not args:
        return ""
    return json.dumps(args, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


@dataclass(frozen=True)
class ShortcutBinding:
    """One user-facing shortcut entry returned by `shot.shortcuts`."""

    id: str
    group: str
    label: str
    command_id: str | None
    command_args: dict[str, Any] | None
    keys: tuple[str, ...]
    display: tuple[str, ...]

    @property
    def primary_key(self) -> str | None:
        return self.keys[0] if self.keys else None

    @property
    def primary_display(self) -> str | None:
        return self.display[0] if self.display else None

    def to_overlay_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "label": self.label,
            "keys": list(self.keys),
            "display": list(self.display),
            "primary": self.primary_display,
        }


class ShortcutRegistry:
    """Index of `shot.shortcuts` entries by shortcut ID, command target, and Director operation."""

    def __init__(
        self,
        *,
        by_id: dict[str, ShortcutBinding] | None = None,
        by_target: dict[tuple[str, str], ShortcutBinding] | None = None,
        op_bindings: dict[str, ShortcutBinding] | None = None,
    ) -> None:
        self._by_id: dict[str, ShortcutBinding] = dict(by_id or {})
        self._by_target: dict[tuple[str, str], ShortcutBinding] = dict(by_target or {})
        self._op_bindings: dict[str, ShortcutBinding] = dict(op_bindings or {})

    @classmethod
    def from_rpc_rows(
        cls,
        rows: list[dict[str, Any]],
        *,
        op_map: dict[str, str] | None = None,
    ) -> "ShortcutRegistry":
        by_id: dict[str, ShortcutBinding] = {}
        by_target: dict[tuple[str, str], ShortcutBinding] = {}
        for row in rows:
            sid = str(row["id"])
            target = row.get("target") or {}
            cmd_id: str | None = None
            cmd_args: dict[str, Any] | None = None
            if isinstance(target, dict) and target.get("kind") == "command":
                raw_id = target.get("id")
                cmd_id = str(raw_id) if raw_id is not None else None
                raw_args = target.get("args")
                cmd_args = dict(raw_args) if isinstance(raw_args, dict) else None
            binding = ShortcutBinding(
                id=sid,
                group=str(row.get("group", "")),
                label=str(row.get("label", "")),
                command_id=cmd_id,
                command_args=cmd_args,
                keys=tuple(str(k) for k in (row.get("keys") or ())),
                display=tuple(str(d) for d in (row.get("display") or ())),
            )
            by_id[sid] = binding
            if cmd_id:
                by_target.setdefault((cmd_id, _canonical_args(cmd_args)), binding)

        reg = cls(by_id=by_id, by_target=by_target)
        mapping = DEFAULT_OP_SHORTCUT_IDS if op_map is None else op_map
        for op_name, shortcut_id in mapping.items():
            reg.bind_op(op_name, shortcut_id)
        return reg

    def get(self, shortcut_id: str) -> ShortcutBinding | None:
        return self._by_id.get(shortcut_id)

    def bind_op(self, op_name: str, shortcut_id: str) -> ShortcutBinding | None:
        binding = self._by_id.get(shortcut_id)
        if binding is None:
            return None
        self._op_bindings[op_name] = binding
        return binding

    def for_op(self, op_name: str) -> ShortcutBinding | None:
        return self._op_bindings.get(op_name)

    def for_command(self, cmd_id: str, args: dict[str, Any] | None = None) -> ShortcutBinding | None:
        key = (cmd_id, _canonical_args(args))
        binding = self._by_target.get(key)
        if binding is None and not args:
            binding = self._by_target.get((cmd_id, ""))
        return binding

    def to_manifest_dict(self) -> dict[str, Any]:
        return {
            "by_id": {sid: binding.to_overlay_dict() for sid, binding in self._by_id.items()},
            "op_bindings": {op: binding.id for op, binding in self._op_bindings.items()},
        }
