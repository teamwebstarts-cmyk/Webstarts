import json, re
path = "C:\\Users\\shrij\\.cursor\\projects\\c-Users-shrij-webstarts-WebStarts\\agent-tools\\90fab3e6-bb4d-4519-8f29-3745dcf0a11e.txt"
text = open(path, encoding="utf-8").read()
for m in re.finditer(r"Unknown action", text):
    print(text[max(0,m.start()-500):m.start()+200])

