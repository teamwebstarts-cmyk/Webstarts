import json
path = "C:\\Users\\shrij\\.cursor\\projects\\c-Users-shrij-webstarts-WebStarts\\agent-tools\\90fab3e6-bb4d-4519-8f29-3745dcf0a11e.txt"
data = json.loads(open(path, encoding="utf-8").read())
tools = data.get("tools", data)
for entry in tools:
    if isinstance(entry, dict) and entry.get("tool") in ("browser_tabs","browser_navigate"):
        print(json.dumps(entry, indent=1))
