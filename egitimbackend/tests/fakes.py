"""A stand-in for Gemini: plays back prepared turns and records what it was sent."""
from google.genai import types


def text_turn(text):
    return types.GenerateContentResponse(candidates=[types.Candidate(
        content=types.Content(role="model", parts=[types.Part(text=text)]))])


def tool_turn(*calls):
    return types.GenerateContentResponse(candidates=[types.Candidate(content=types.Content(
        role="model", parts=[types.Part(function_call=types.FunctionCall(name=n, args=a)) for n, a in calls]))])


class FakeModel:
    def __init__(self, *turns, repeat=None):
        self.turns, self.repeat, self.requests = list(turns), repeat, []

    async def __call__(self, contents, config):
        self.requests.append((list(contents), config))
        return self.turns.pop(0) if self.turns else self.repeat

    def tool_results(self, request=-1):
        return [p.function_response.response for c in self.requests[request][0]
                for p in c.parts or [] if p.function_response]
