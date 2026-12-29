"""Cross-platform IPC transport (pure stdlib: Win32 ctypes Named Pipe / Unix Socket) & JSON-RPC client."""

from __future__ import annotations

import json
import os
import socket
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Protocol


WIN_PIPE_PREFIX = "\\\\.\\pipe\\"


def normalize_pipe_path(pipe_name: str) -> str:
    """Ensure a Windows named pipe identifier uses the `\\\\.\\pipe\\` prefix once."""
    if pipe_name.startswith(WIN_PIPE_PREFIX):
        return pipe_name
    return f"{WIN_PIPE_PREFIX}{pipe_name}"


class ByteTransport(Protocol):
    """Minimal byte-stream contract shared by platform IPC transports."""

    def write(self, data: bytes) -> None: ...
    def read(self, size: int = 65536) -> bytes: ...
    def close(self) -> None: ...


class UnixSocketTransport:
    """AF_UNIX stream socket transport for macOS and Linux (stdlib `socket`)."""

    def __init__(self, path: str, timeout_s: float = 35.0) -> None:
        self.path = path
        self._sock: socket.socket | None = self._connect(path, timeout_s)

    @staticmethod
    def _connect(path: str, timeout_s: float) -> socket.socket:
        deadline = time.monotonic() + timeout_s
        last_err: Exception | None = None
        while time.monotonic() < deadline:
            sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            try:
                sock.connect(path)
                return sock
            except OSError as err:
                sock.close()
                last_err = err
                time.sleep(0.15)
        raise TimeoutError(f"Could not connect to Flowie Unix socket {path}: {last_err}")

    def write(self, data: bytes) -> None:
        if self._sock is None:
            raise ConnectionError("Unix socket transport is closed")
        self._sock.sendall(data)

    def read(self, size: int = 65536) -> bytes:
        if self._sock is None:
            return b""
        return self._sock.recv(size)

    def close(self) -> None:
        if self._sock is not None:
            try:
                self._sock.close()
            except OSError:
                pass
            self._sock = None


class WinPipeTransport:
    """Windows Named Pipe transport using only stdlib `ctypes` (zero third-party deps)."""

    _GENERIC_READ = 0x80000000
    _GENERIC_WRITE = 0x40000000
    _OPEN_EXISTING = 3
    _INVALID_HANDLE_VALUE = (1 << (8 * 8)) - 1 if sys.maxsize > 2**32 else 0xFFFFFFFF

    def __init__(self, pipe_name: str, timeout_s: float = 35.0) -> None:
        import ctypes
        from ctypes import wintypes

        self._ctypes = ctypes
        self._k32 = ctypes.WinDLL("kernel32", use_last_error=True)

        self._k32.WaitNamedPipeW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD]
        self._k32.WaitNamedPipeW.restype = wintypes.BOOL

        self._k32.CreateFileW.argtypes = [
            wintypes.LPCWSTR,
            wintypes.DWORD,
            wintypes.DWORD,
            wintypes.LPVOID,
            wintypes.DWORD,
            wintypes.DWORD,
            wintypes.HANDLE,
        ]
        self._k32.CreateFileW.restype = wintypes.HANDLE

        self._k32.ReadFile.argtypes = [
            wintypes.HANDLE,
            wintypes.LPVOID,
            wintypes.DWORD,
            ctypes.POINTER(wintypes.DWORD),
            wintypes.LPVOID,
        ]
        self._k32.ReadFile.restype = wintypes.BOOL

        self._k32.WriteFile.argtypes = [
            wintypes.HANDLE,
            wintypes.LPCVOID,
            wintypes.DWORD,
            ctypes.POINTER(wintypes.DWORD),
            wintypes.LPVOID,
        ]
        self._k32.WriteFile.restype = wintypes.BOOL

        self._k32.CloseHandle.argtypes = [wintypes.HANDLE]
        self._k32.CloseHandle.restype = wintypes.BOOL

        self.pipe_path = normalize_pipe_path(pipe_name)
        self._handle: int | None = self._connect(self.pipe_path, timeout_s)

    def _connect(self, pipe_path: str, timeout_s: float) -> int:
        deadline = time.monotonic() + timeout_s
        last_err: int = 0
        while time.monotonic() < deadline:
            self._k32.WaitNamedPipeW(pipe_path, 500)
            handle = self._k32.CreateFileW(
                pipe_path,
                self._GENERIC_READ | self._GENERIC_WRITE,
                0,
                None,
                self._OPEN_EXISTING,
                0,
                None,
            )
            if handle and handle != self._INVALID_HANDLE_VALUE:
                return int(handle)
            last_err = self._ctypes.get_last_error()
            time.sleep(0.15)
        raise TimeoutError(
            f"Could not connect to Flowie IPC pipe {pipe_path}: {self._ctypes.WinError(last_err)}"
        )

    def write(self, data: bytes) -> None:
        from ctypes import wintypes

        if self._handle is None:
            raise ConnectionError("Named pipe transport is closed")
        view = memoryview(data)
        total = 0
        while total < len(view):
            chunk = bytes(view[total:])
            written = wintypes.DWORD(0)
            ok = self._k32.WriteFile(
                self._handle,
                chunk,
                len(chunk),
                self._ctypes.byref(written),
                None,
            )
            if not ok:
                raise self._ctypes.WinError(self._ctypes.get_last_error())
            if written.value == 0:
                raise ConnectionError("Named pipe write returned 0 bytes")
            total += written.value

    def read(self, size: int = 65536) -> bytes:
        from ctypes import wintypes

        if self._handle is None:
            return b""
        buf = self._ctypes.create_string_buffer(size)
        n_read = wintypes.DWORD(0)
        ok = self._k32.ReadFile(
            self._handle,
            buf,
            size,
            self._ctypes.byref(n_read),
            None,
        )
        if not ok:
            err = self._ctypes.get_last_error()
            # ERROR_BROKEN_PIPE (109) means peer closed the pipe cleanly
            if err == 109:
                return b""
            raise self._ctypes.WinError(err)
        return buf.raw[: n_read.value]

    def close(self) -> None:
        if self._handle is not None:
            self._k32.CloseHandle(self._handle)
            self._handle = None


def make_endpoint(prefix: str = "flowie-promo") -> str:
    """Create a platform-appropriate value for FLOWIE_SHOT_SOCKET."""
    name = f"{prefix}-{os.getpid()}.sock"
    if sys.platform == "win32":
        return name
    sock_path = Path(tempfile.gettempdir()) / name
    if sock_path.exists():
        sock_path.unlink()
    return str(sock_path)


def open_transport(endpoint: str, timeout_s: float = 35.0) -> ByteTransport:
    """Factory that opens the right IPC transport for the current OS."""
    if sys.platform == "win32":
        return WinPipeTransport(endpoint, timeout_s=timeout_s)
    return UnixSocketTransport(endpoint, timeout_s=timeout_s)


class RpcClient:
    """Newline-delimited JSON-RPC client over any ByteTransport."""

    def __init__(self, transport: ByteTransport) -> None:
        self._transport = transport
        self._req_id = 1
        self._buf = bytearray()

    @classmethod
    def connect(cls, endpoint: str, timeout_s: float = 35.0) -> "RpcClient":
        return cls(open_transport(endpoint, timeout_s=timeout_s))

    def __enter__(self) -> "RpcClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def close(self) -> None:
        self._transport.close()

    def call(self, method: str, params: dict[str, Any] | None = None) -> str:
        req_id = self._req_id
        self._req_id += 1
        payload = json.dumps({"id": req_id, "method": method, "params": params or {}}, ensure_ascii=False) + "\n"
        self._transport.write(payload.encode("utf-8"))
        while b"\n" not in self._buf:
            chunk = self._transport.read(65536)
            if not chunk:
                raise ConnectionError(f"IPC closed while waiting for response to `{method}`")
            self._buf.extend(chunk)
        nl = self._buf.index(b"\n")
        resp = json.loads(bytes(self._buf[:nl]).decode("utf-8", errors="replace"))
        del self._buf[: nl + 1]
        if resp.get("error") is not None:
            raise RuntimeError(f"Flowie IPC error on `{method}` ({params}): {resp['error']}")
        return resp.get("result", "")

    def call_json(self, method: str, params: dict[str, Any] | None = None) -> Any:
        return json.loads(self.call(method, params))
