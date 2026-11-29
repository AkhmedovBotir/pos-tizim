; O‘rnatishdan keyin chop xizmatini darhol yoqish + Windows avtostart (bat yo‘q)
!macro customInstall
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "POSStorePrint" '"$INSTDIR\POS Store.exe" --print-service'
  ; Darhol fonda ishga tushirish
  Exec '"$INSTDIR\POS Store.exe" --print-service'
!macroend

!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "POSStorePrint"
!macroend
