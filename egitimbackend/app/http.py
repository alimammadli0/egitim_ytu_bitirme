"""The TLS certificates, loaded once. Loading them for every request would stop all other requests for 30 ms."""
import httpx

TLS = httpx.create_ssl_context()
