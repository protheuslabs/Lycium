"""Bounded PDF acquisition, integrity parsing, and document fingerprinting."""

from __future__ import annotations

import hashlib
import socket
import tempfile
from urllib.error import HTTPError, URLError
from urllib.request import Request


def fingerprint_pdf(
    url: str,
    expected_size: int | None,
    expected_checksum: str | None,
    algorithm: str,
    budget: int,
    timeout: float,
    *,
    opener,
    is_public_https,
    rate_limit,
    expected_pages: int | None = None,
) -> dict:
    if expected_size is not None and (expected_size < 1 or expected_size > budget):
        return {"downloaded": False, "reason": "file exceeds remaining integrity-validation budget"}
    if budget < 1 or not is_public_https(url):
        return {"downloaded": False, "reason": "no validation budget or URL is not public HTTPS"}
    rate_limit(url)
    request = Request(url, headers={"Accept": "application/pdf", "User-Agent": "Lycium-Library-Acquisition/1.0"})
    sha256, md5 = hashlib.sha256(), hashlib.md5()
    total = 0
    prefix = b""
    with tempfile.NamedTemporaryFile(suffix=".pdf") as document:
        try:
            with opener().open(request, timeout=timeout) as response:
                if response.status != 200 or not is_public_https(response.geturl()):
                    return {"downloaded": False, "reason": "full-file request did not return a safe HTTP 200"}
                while True:
                    remaining = budget - total
                    chunk = response.read(min(131072, remaining + 1))
                    if not chunk:
                        break
                    if not prefix:
                        prefix = chunk[:8]
                    total += len(chunk)
                    if total > budget or (expected_size is not None and total > expected_size):
                        return {"downloaded": False, "reason": "response exceeded declared size or remaining validation budget", "bytes": total}
                    document.write(chunk)
                    sha256.update(chunk)
                    md5.update(chunk)
            if not prefix.startswith(b"%PDF-") or (expected_size is not None and total != expected_size):
                return {"downloaded": False, "reason": "full document failed PDF signature or exact size validation", "bytes": total}
            document.flush()
            try:
                from pypdf import PdfReader
                reader = PdfReader(document.name, strict=False)
                if reader.is_encrypted:
                    return {"downloaded": False, "reason": "PDF is encrypted and cannot be independently validated", "bytes": total}
                pages = len(reader.pages)
                if pages < 1 or (expected_pages is not None and pages != expected_pages):
                    return {"downloaded": False, "reason": "PDF parser found an invalid or mismatched page count", "bytes": total, "pageCount": pages}
            except ImportError:
                return {"downloaded": False, "reason": "pypdf is unavailable for independent PDF integrity validation", "bytes": total}
            except Exception as exc:
                return {"downloaded": False, "reason": f"independent PDF parser rejected document: {str(exc)[:180]}", "bytes": total}
            expected = (expected_checksum or "").lower()
            normalized_algorithm = algorithm.upper().replace("-", "")
            actual_checksum = md5.hexdigest() if normalized_algorithm == "MD5" else sha256.hexdigest()
            if expected and normalized_algorithm in {"MD5", "SHA256"} and actual_checksum.lower() != expected:
                return {"downloaded": False, "reason": "computed checksum does not match provider checksum", "bytes": total, "computedChecksum": actual_checksum}
            return {"downloaded": True, "bytes": total, "sha256": sha256.hexdigest(), "md5": md5.hexdigest(), "pageCount": pages, "pdfParser": "pypdf", "integrityValidated": True}
        except HTTPError as exc:
            return {"downloaded": False, "reason": f"full-file HTTP {exc.code}"}
        except (URLError, OSError, TimeoutError, socket.timeout) as exc:
            return {"downloaded": False, "reason": f"full-file integrity request failed: {exc}"}
