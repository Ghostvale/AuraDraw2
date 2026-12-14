#!/usr/bin/env python3
"""本地开发代理（python3 版，与线上 Cloudflare Function 行为一致）。

用法：
    RANDOM_ORG_API_KEY=你的key python3 dev/proxy.py
然后另开终端：trunk serve（Trunk 会把 /api/* 转发到本服务，见 Trunk.toml）。

健康检查：curl http://127.0.0.1:8787/healthz
上游请求带 9s 超时与最多 2 次短退避重试；失败会回 502/504 错误 JSON。
"""
import http.server
import json
import os
import socket
import sys
import time
import urllib.error
import urllib.request

API_KEY = os.environ.get("RANDOM_ORG_API_KEY")
UPSTREAM = "https://api.random.org/json-rpc/4/invoke"
ALLOWED_METHODS = {"generateSignedIntegers", "generateSignedIntegerSequences"}
UPSTREAM_TIMEOUT = 9  # 秒
RETRY_DELAYS = (0.35, 0.85)


def is_json_rpc_payload(raw_bytes):
    try:
        parsed = json.loads(raw_bytes.decode("utf-8"))
        return isinstance(parsed, dict) and ("result" in parsed or "error" in parsed)
    except Exception:
        return False


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/healthz":
            return self._json(
                200, {"ok": True, "apiKey": "set" if API_KEY else "missing"}
            )
        return self._json(405, {"error": "method not allowed"})

    def do_POST(self):
        try:
            length = int(self.headers.get("content-length", 0))
            raw = self.rfile.read(length) if length else b""
            payload = json.loads(raw or b"{}")
        except Exception:
            return self._json(400, {"error": "invalid json"})

        params = payload.get("params")
        if not isinstance(params, dict):
            return self._json(400, {"error": "missing params"})
        if payload.get("method") not in ALLOWED_METHODS:
            return self._json(400, {"error": "unsupported method"})
        if not API_KEY:
            return self._json(500, {"error": "server not configured"})

        params["apiKey"] = API_KEY
        encoded = json.dumps(payload).encode("utf-8")

        for attempt in range(len(RETRY_DELAYS) + 1):
            request = urllib.request.Request(
                UPSTREAM,
                data=encoded,
                headers={
                    "content-type": "application/json",
                    "accept": "application/json",
                    "user-agent": "AuraDraw/1.0",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=UPSTREAM_TIMEOUT) as resp:
                    body = resp.read()
                    self.send_response(resp.status)
                    self.send_header("content-type", "application/json")
                    self.send_header("cache-control", "no-store")
                    self.send_header("content-length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
            except urllib.error.HTTPError as err:
                body = err.read()
                if (err.code == 429 or err.code >= 500) and attempt < len(RETRY_DELAYS):
                    time.sleep(RETRY_DELAYS[attempt])
                    continue
                if err.code >= 500:
                    return self._json(502, {"error": f"RANDOM.ORG 上游返回 HTTP {err.code}"})
                if not is_json_rpc_payload(body):
                    msg = (
                        "上游 RANDOM.ORG 拒绝了当前节点请求 (HTTP 403)"
                        if err.code == 403
                        else f"RANDOM.ORG 上游返回异常响应 (HTTP {err.code})"
                    )
                    return self._json(502, {"error": msg})
                self.send_response(err.code)
                self.send_header("content-type", "application/json")
                self.send_header("cache-control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            except Exception as err:  # noqa: BLE001 - 任何上游错误都回 502/504
                print(f"[proxy] upstream error (attempt {attempt + 1}): {err}", file=sys.stderr)
                if attempt < len(RETRY_DELAYS):
                    time.sleep(RETRY_DELAYS[attempt])
                    continue
                is_timeout = isinstance(err, (TimeoutError, socket.timeout))
                code = 504 if is_timeout else 502
                msg = (
                    "上游 RANDOM.ORG 响应超时"
                    if is_timeout
                    else f"上游 RANDOM.ORG 连接失败 ({err})"
                )
                return self._json(code, {"error": msg})

    def _json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("cache-control", "no-store")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):  # 静音访问日志
        pass


if __name__ == "__main__":
    print("dev proxy (python) listening on http://127.0.0.1:8787")
    print("apiKey:", "set" if API_KEY else "MISSING (RANDOM_ORG_API_KEY env)")
    http.server.HTTPServer(("127.0.0.1", 8787), Handler).serve_forever()
