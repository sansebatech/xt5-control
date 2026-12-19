' Inicia XT5 Control Escritorio sin mostrar la ventana negra de consola.
' El servidor abre el navegador automáticamente en http://localhost:4174.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
node = base & "\runtime\node.exe"
If Not fso.FileExists(node) Then
  node = "node.exe"
End If
sh.CurrentDirectory = base
sh.Run """" & node & """ """ & base & "\server.mjs""", 0, False
