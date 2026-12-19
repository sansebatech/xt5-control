' Detiene el servidor local de XT5 Control Escritorio de esta carpeta.
Set fso = CreateObject("Scripting.FileSystemObject")
base = LCase(fso.GetParentFolderName(WScript.ScriptFullName))
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
For Each proc In wmi.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'")
  If Not IsNull(proc.CommandLine) Then
    cmd = LCase(proc.CommandLine)
    If InStr(cmd, "server.mjs") > 0 And InStr(cmd, base) > 0 Then
      proc.Terminate
    End If
  End If
Next
