from mcp import Client

from app.yok.mcp_server import mcp


async def test_mcp_lists_and_calls_tools(db):
    async with Client(mcp) as client:
        tools = {t.name: t for t in (await client.list_tools()).tools}
        assert set(tools) == {"search_programs", "get_program", "compare_years", "departments_for_career"}
        assert "university" in tools["search_programs"].input_schema["properties"]
        found = await client.call_tool("search_programs", {"university": "itü", "department": "bilgisayar mühendisliği"})
        assert not found.is_error
        assert "3.100" in found.content[0].text


async def test_unfilled_and_unknown_programs_are_not_errors(db):
    async with Client(mcp) as client:
        for pid in ("UNFILLED", "000"):
            assert not (await client.call_tool("get_program", {"program_id": pid})).is_error
