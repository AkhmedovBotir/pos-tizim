' POS Print Agent — oynasiz fon (bat oynasi yo'q)
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)

' Avval venv python.exe (barqarorroq), keyin pythonw
py = dir & "\..\..\backend\.venv\Scripts\python.exe"
If Not fso.FileExists(py) Then py = dir & "\..\..\backend\.venv\Scripts\pythonw.exe"
If Not fso.FileExists(py) Then
  py = "pythonw"
End If

cmd = """" & py & """ """ & dir & "\server.py"""
sh.Run cmd, 0, False
