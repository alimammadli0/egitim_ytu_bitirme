import os

# The A2A SDK's old tracing is deprecated and unused here; this also silences its warning.
os.environ.setdefault("OTEL_INSTRUMENTATION_A2A_SDK_ENABLED", "false")
