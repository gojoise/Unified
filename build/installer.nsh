; Inclus par electron-builder dans l'installeur NSIS (voir electron-builder.json5).

; « Lancer au démarrage de Windows » écrit dans la clé Run de l'utilisateur
; (app.setLoginItemSettings, valeur « Unified ») : sans ce nettoyage elle
; survit à la désinstallation. Ignoré lors d'une mise à jour, qui désinstalle
; l'ancienne version avant d'installer la nouvelle — l'app réinscrit de toute
; façon la clé à chaque lancement selon le réglage.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Unified"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Unified"
  ${endIf}
!macroend
