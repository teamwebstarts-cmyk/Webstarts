import json
path = "C:\\Users\\shrij\\.cursor\\projects\\c-Users-shrij-webstarts-WebStarts\\agent-tools\\90fab3e6-bb4d-4519-8f29-3745dcf0a11e.txt"
d = json.load(open(path, encoding="utf-8"))
print(list(d.keys()))
t = d.get("tools")
print(type(t))
if isinstance(t, list):
    for e in t[:3]:
        print(type(e), e if not isinstance(e, dict) else e.get("tool"))

