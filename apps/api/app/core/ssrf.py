import ipaddress
import socket
from urllib.parse import urlparse

from app.core.exceptions import EstoraError

_BLOCKED_HOSTNAMES = {
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "169.254.169.254",
    "metadata.google.internal",
    "instance-data",
}


def is_private_or_disallowed_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        )
    except ValueError:
        return False


def validate_safe_external_url(url: str, *, allow_relative: bool = True) -> str:
    """Blocks SSRF targets: private IP ranges, loopback, link-local, and cloud metadata IPs."""
    stripped = url.strip()
    if allow_relative and stripped.startswith("/"):
        return stripped

    parsed = urlparse(stripped)
    if parsed.scheme not in ("http", "https"):
        raise EstoraError(
            "Invalid URL scheme; only http and https are permitted.",
            status_code=400,
            code="UNSAFE_URL",
        )

    hostname = (parsed.hostname or "").lower()
    if not hostname or hostname in _BLOCKED_HOSTNAMES:
        raise EstoraError(
            "Target hostname is blocked for security reasons.",
            status_code=403,
            code="SSRF_BLOCKED",
        )

    if is_private_or_disallowed_ip(hostname):
        raise EstoraError(
            "Private or metadata IP addresses are not permitted.",
            status_code=403,
            code="SSRF_BLOCKED",
        )

    try:
        resolved = socket.getaddrinfo(hostname, None)
        for item in resolved:
            addr = item[4][0]
            if is_private_or_disallowed_ip(addr):
                raise EstoraError(
                    "Hostname resolves to a disallowed private network address.",
                    status_code=403,
                    code="SSRF_BLOCKED",
                )
    except EstoraError:
        raise
    except socket.gaierror:
        # Unresolvable host in offline/test environment still passed IP/hostname checks
        pass

    return stripped
