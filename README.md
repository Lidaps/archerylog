# ArcheryLog

Deutschsprachiges, lokales Schießbuch für Training und Wettkampf. Die installierbare Web-App erfasst Ergebnisse auf der WA/FITA-Vollauflage mit 40 cm Durchmesser. Sie startet ohne Beispieldaten. Es gibt kein Backend, kein Konto, keine Telemetrie und keine automatische Synchronisierung.

## Lokal starten

Unter Linux im Projektverzeichnis mit Python 3 starten. Die fertige App braucht keinen Build und keine npm-Installation.

```bash
cd ~/projects/archerylog
python3 -m http.server 8080 --bind 127.0.0.1 --directory app
```

[ArcheryLog öffnen](http://127.0.0.1:8080/). Mit Strg+C beenden. Alternativ startet `npm start` denselben Server. Bei einem entfernten Server lässt sich auf dem Arbeitsplatz ein SSH-Tunnel mit `ssh -N -L 8080:127.0.0.1:8080 codex@SERVER` öffnen. SERVER durch den freigegebenen SSH-Host ersetzen. Keine Netzwerkfreigabe erforderlich. Direktes Öffnen der HTML-Datei unterstützt weder ES-Module noch Offline-Installation zuverlässig.

1. Unter **Stammdaten** Person und Ort anlegen.
2. **Neues Schießen** öffnen, Eingaben prüfen, starten und die Positionen eintragen.
3. **Beenden** bestätigen. Im Schießbuch bleiben Daten und Auswertung erreichbar.
4. Über **Einstellungen** regelmäßig ein JSON-Backup auf einen unabhängigen Speicher kopieren.

Daten liegen im jeweiligen Browserprofil am konkreten Ursprung und App-Pfad. Ein anderer Port, ein anderer Installationskontext oder das Löschen von Websitedaten kann den Zugriff auf die Daten beenden. Vor einem Wechsel sichern. Wer das Browserprofil verwendet, kann die Daten lesen.

## Installation und Pages

Auf einem Mobilgerät die App über HTTPS aufrufen. Unter Einstellungen auf „Offline-Cache bereit“ warten. Auf iPhone und iPad in Safari über Teilen zum Home-Bildschirm hinzufügen. Auf Android in Chrome im Menü die App installieren. Anschließend vom Symbol starten, erneut den Cache prüfen und im Flugmodus testen.

Es wurde nichts veröffentlicht. Erst nach Freigabe den Projektinhalt einschließlich Workflow in das vorgesehene GitHub-Repository übernehmen, unter Settings → Pages die Quelle GitHub Actions wählen und unter Actions den Workflow „ArcheryLog manuell veröffentlichen“ starten. Er testet und liefert ausschließlich `app/` aus. Ein Push löst keine Veröffentlichung aus. Details in [DEVELOPMENT.md](DEVELOPMENT.md).

## Orientierung

- [Bedienung, Installation, PDF und Sicherung](USER_GUIDE.md)
- [Module und Architektur](ARCHITECTURE.md)
- [Datenmodell, Formeln und World-Archery-Quellen](DATA_MODEL.md)
- [Entwicklung und Bereitstellung](DEVELOPMENT.md)
- [Tests, Grenzen und offene Prüfungen](TESTING.md)
- [Änderungen](CHANGELOG.md) und [Ausblick](ROADMAP.md)

ArcheryLog ist proprietäre Source-Available-Software. Die private, nicht kommerzielle Nutzung ist kostenlos. Eine kommerzielle Verwertung oder eigenständige Weiterverbreitung bedarf der schriftlichen Genehmigung des jeweiligen Rechteinhabers. Details stehen in der [Lizenz](LICENSE). Für das lokal eingebundene jsPDF gilt dessen eigene [Lizenz](app/jspdf-LICENSE).
