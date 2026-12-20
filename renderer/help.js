'use strict';
/* global state, esc, $, ACTIONS, SECTIONS, keyHint, T, I18N */

/*
 * ⚙ CONFIG → HILFE: every area, button and option explained. Shortcuts are read live from the
 * user's own key bindings, so the help never shows outdated combos.
 */
const K = (a) => { const l = (state.input.keys[a] || []); return l.length ? l.map((c) => `<kbd>${esc(c)}</kbd>`).join(' / ') : `<i>${T('nicht belegt', 'not assigned')}</i>`; };

const HELP_DE = () => [
  ['start', 'ÜBERBLICK – DAS FENSTER', `
    <p>Das Fenster besteht aus fünf Teilen:</p>
    <ul>
      <li><b>Titelleiste</b> (oben): Name und Version, <b>⚙ EINSTELLUNGEN</b> und die Fensterknöpfe.</li>
      <li><b>Seitenleiste</b> (links): alle Sessions als Liste, darunter die Knöpfe für neue Sessions.</li>
      <li><b>Tab-Leiste</b> (über dem Terminal): dieselben Sessions als Tabs, rechts die Knöpfe zum Teilen.</li>
      <li><b>Terminalbereich</b>: die Shell(s) der aktiven Session, auf Wunsch in mehrere Panes geteilt.</li>
      <li><b>Statusleiste</b> (unten): Zustand und Daten des gerade aktiven Panes.</li>
    </ul>
    <p>Eine <b>Session</b> ist ein Tab. Eine Session kann mehrere <b>Panes</b> enthalten – jedes Pane ist eine eigene Shell.
    Alles wird automatisch gespeichert und nach einem Neustart wiederhergestellt.</p>`],

  ['title', 'TITELLEISTE', `
    <ul>
      <li><b>EV-TERMINAL v…</b> – Name und Version. Die ganze freie Fläche der Leiste dient zum Verschieben des Fensters; Doppelklick darauf maximiert.</li>
      <li><b>⚙ EINSTELLUNGEN</b> – öffnet/schließt die Einstellungen (${K('settings')}). Schließen auch mit <kbd>Esc</kbd> oder <b>SCHLIESSEN</b>.</li>
      <li><b>–</b> minimiert, <b>□</b> maximiert bzw. stellt wieder her.</li>
      <li><b>✕</b> beendet das Programm. Vorher kommt eine Rückfrage (<b>EV-TERMINAL BEENDEN</b>). Alle Sessions, Splits, Verläufe und Ordner werden gespeichert und beim nächsten Start wiederhergestellt.</li>
      <li>Die Höhe der Leiste lässt sich am unteren Rand mit der Maus ziehen (siehe <b>LEISTEN</b>).</li>
    </ul>`],

  ['sessions', 'SEITENLEISTE – SESSIONS', `
    <ul>
      <li><b>SESSIONS 05</b> – Anzahl der offenen Sessions. <b>«</b> klappt die Leiste ein (${K('toggleSidebar')}); zum Ausklappen <b>»</b> links in der Tab-Leiste.</li>
      <li>Jeder Eintrag zeigt <b>Nummer</b>, <b>Name</b>, einen <b>Punkt</b> (türkis = Shell läuft, rot = beendet), <b>⊞2</b> = Anzahl der Panes, und darunter <b>Shell · Ordner</b> des aktiven Panes.</li>
      <li>Ein farbiger <b>•</b> hinter dem Namen heißt: In dieser Session ist neue Ausgabe erschienen, während du woanders warst.</li>
      <li><b>Klick</b> wechselt zur Session. <b>Doppelklick</b> benennt sie um (Enter = übernehmen, Esc = abbrechen).</li>
      <li><b>⏻ BEENDEN</b> beendet die Session nach Rückfrage. Ihr Verlauf wandert ins Archiv und wird nicht wiederhergestellt.</li>
      <li><b>Ziehen</b> eines Eintrags sortiert um. Ein Pane (am Griff ⠿) auf einen Eintrag ziehen verschiebt es in diese Session, in den leeren Bereich gezogen wird es eine eigene Session.</li>
      <li><b>▲ / ▼</b> erscheinen, wenn die Liste länger als das Fenster ist – Klick scrollt, Gedrückthalten scrollt weiter. Mausrad und Scrollbalken gehen natürlich auch.</li>
      <li><b>+ NEUE SESSION</b> öffnet eine neue Session mit der Standard-Shell im Ordner des aktiven Panes (${K('newTab')}).</li>
      <li><b>▾</b> daneben: Shell auswählen (PowerShell 7, Windows PowerShell, CMD, Git Bash, WSL – je nachdem, was installiert ist). Die Wahl wird zur neuen Standard-Shell.</li>
      <li><b>⇲ ÜBERNEHMEN</b> – siehe Kapitel <b>ÜBERNEHMEN</b>.</li>
      <li><b>ARCHIV / DATEN ÖFFNEN</b> öffnet den Datenordner im Explorer (Archiv, Verläufe, Wallpaper, Schriften, Einstellungen).</li>
      <li>Die <b>Breite</b> lässt sich am rechten Rand der Leiste ziehen.</li>
    </ul>`],

  ['tabs', 'TAB-LEISTE', `
    <ul>
      <li><b>Klick</b> auf einen Tab wechselt, <b>Doppelklick</b> benennt um. Ein Mittelklick tut absichtlich <i>nichts</i> – so schließt man nie versehentlich eine Session.</li>
      <li><b>+</b> am Ende öffnet eine neue Session.</li>
      <li>Bei vielen Tabs: <b>◀ / ▶</b> (Klick oder Gedrückthalten), der <b>Scrollbalken</b> unter den Tabs oder das <b>Mausrad</b> über der Leiste.</li>
      <li><b>Ziehen</b> eines Tabs: auf einen anderen Tab = umsortieren; an den Rand eines Panes im Terminalbereich = die ganze Session wird dort als Split eingefügt.</li>
      <li>Rechts: <b>TEILEN ▯▯</b> nebeneinander (${K('splitRight')}), <b>TEILEN ▭</b> untereinander (${K('splitDown')}), <b>⏻ PANE</b> (nur bei mehreren Panes) beendet das aktive Pane (${K('closePane')}).</li>
      <li>Ein durchgestrichener Tab bedeutet: Die Shell darin wurde beendet.</li>
    </ul>`],

  ['panes', 'PANES – TEILEN, ZOOMEN, ANORDNEN', `
    <ul>
      <li>Das <b>aktive Pane</b> hat einen feinen Rahmen und oben links eine kleine Markierung. Die anderen werden leicht <b>gedimmt</b> (Stärke unter ANZEIGE).</li>
      <li><b>◉</b> (oben rechts im Pane, bei Mouse-over): dieses Pane nie dimmen. Nochmal klicken hebt das auf.</li>
      <li><b>⠿</b> (Griff oben rechts): Pane ziehen – an den Rand eines anderen Panes (die Fläche zeigt wohin), auf die <b>Mitte</b> eines anderen Panes (<b>⇄ TAUSCHEN</b>: beide wechseln den Platz, z. B. unten links mit oben rechts – auch zwischen Sessions), auf einen Tab/Eintrag (in diese Session) oder in die leere Tab-Leiste (eigene Session). Die Shells laufen dabei einfach weiter.</li>
      <li><b>Trennlinie</b> zwischen Panes ziehen = Größe ändern, <b>Doppelklick</b> darauf = 50 : 50.</li>
      <li>Fokus wechseln: Klick ins Pane oder ${K('focusLeft')} ${K('focusRight')} ${K('focusUp')} ${K('focusDown')}.</li>
      <li><b>Zoom</b> (${K('zoomPane')}): das aktive Pane füllt kurz die ganze Fläche, die anderen laufen unsichtbar weiter. In der Statusleiste steht dann <b>ZOOM</b>. Nochmal drücken = zurück.</li>
      <li>Ein Pane schließen: ${K('closePane')} oder <b>⏻ PANE</b>. Das letzte Pane einer Session schließt die ganze Session.</li>
    </ul>`],

  ['work', 'ARBEITEN IM TERMINAL', `
    <h5>Kopieren &amp; Einfügen</h5>
    <ul>
      <li><b>Kopieren</b>: ${K('copy')}. <kbd>Ctrl+C</kbd> kopiert nur, wenn Text markiert ist – sonst bricht es wie gewohnt das laufende Programm ab.</li>
      <li><b>Einfügen</b>: ${K('paste')}.</li>
      <li><b>Rechtsklick</b>: je nach Einstellung (EINGABE) Markierung kopieren bzw. einfügen, immer einfügen, ein Kontextmenü oder nichts.</li>
      <li><b>Mittlere Maustaste</b>: einfügen (abschaltbar).</li>
      <li>Werden <b>mehrere Zeilen</b> eingefügt, fragt EV-TERMINAL vorher nach und zeigt eine Vorschau – jede Zeile würde sofort als eigener Befehl laufen.</li>
    </ul>
    <h5>Markieren</h5>
    <ul>
      <li>Ziehen markiert, <b>Doppelklick</b> ein Wort, <b>Dreifachklick</b> die Zeile, <b>Shift+Klick</b> erweitert die Markierung.</li>
      <li><b>Alt+Klick</b> setzt den Cursor in der Eingabezeile an diese Stelle.</li>
      <li>Alles markieren: ${K('selectAll')}. Optional: <b>MARKIEREN = KOPIEREN</b> (EINGABE).</li>
    </ul>
    <h5>Suchen</h5>
    <ul>
      <li>${K('search')} öffnet die Suche im Verlauf des aktiven Panes. Markierter Text wird gleich übernommen.</li>
      <li><kbd>Enter</kbd> nächster Treffer, <kbd>Shift+Enter</kbd> vorheriger, <kbd>Esc</kbd> schließt. Die Zahl zeigt Treffer x von y.</li>
      <li><b>Aa</b> = Groß/Klein beachten, <b>W</b> = nur ganze Wörter, <b>.*</b> = regulärer Ausdruck.</li>
    </ul>
    <h5>Weiteres</h5>
    <ul>
      <li><b>Links</b> (http/https) öffnen mit <kbd>Ctrl</kbd>+Klick im Browser (einstellbar).</li>
      <li><b>Verlauf leeren</b>: ${K('clear')} – löscht den sichtbaren Verlauf, die Shell bleibt.</li>
      <li><b>Schriftgröße</b>: ${K('fontUp')} / ${K('fontDown')}, zurück: ${K('fontReset')}.</li>
      <li><b>Drag &amp; Drop</b> aus dem Explorer: ein Ordner öffnet eine neue Session dort, Dateien fügen ihren (bei Leerzeichen gequoteten) Pfad ein, Text wird eingefügt.</li>
      <li><b>Tab</b> vervollständigt Befehle, Parameter und Pfade (Menü oder Durchschalten, siehe SYNTAX). <kbd>↑</kbd> holt frühere Befehle – jedes Pane hat seinen eigenen Verlauf.</li>
      <li>Ist eine Shell beendet (z. B. mit <code>exit</code>), startet <kbd>Enter</kbd> sie im selben Ordner neu.</li>
      <li>Signalton (Bell) eines Programms: kurzes Aufblinken des Panes, Ton oder aus (EINGABE).</li>
    </ul>`],

  ['status', 'STATUSLEISTE', `
    <ul>
      <li><b>● SHELL AKTIV</b> – die Shell im aktiven Pane läuft. <b>○ SHELL BEENDET</b> – sie wurde beendet (Enter startet neu).
        <br>Das hat <b>nichts mit Internet</b> zu tun – EV-TERMINAL braucht keine Verbindung.</li>
      <li><b>WINDOWS POWERSHELL</b> usw. – die Shell des Panes; bei Splits zusätzlich <b>PANE 2/3</b>, bei gezoomtem Pane <b>ZOOM</b>.</li>
      <li><b>Pfad</b> – aktueller Ordner des Panes (wird live mitverfolgt).</li>
      <li><b>120×37 · 14PX</b> – Spalten × Zeilen des Panes und Schriftgröße.</li>
      <li><b>Uhrzeit</b>.</li>
    </ul>`],

  ['chrome', 'VOLLBILD, FOKUS-MODUS, LEISTEN', `
    <ul>
      <li><b>Vollbild</b> (${K('fullscreen')}): wie im Browser. Die Titelleiste verschwindet; fährt die Maus an den oberen Bildschirmrand, gleitet sie herein.</li>
      <li><b>Fokus-Modus</b> (${K('focusMode')}): blendet Titel-, Seiten-, Tab- und Statusleiste aus – nur noch das Terminal. Zusammen mit Vollbild ist alles weg. Beenden mit derselben Taste oder über das Rechtsklick-Menü.</li>
      <li><b>Seitenleiste</b> ein/aus: ${K('toggleSidebar')}, <b>«</b> / <b>»</b> oder ANZEIGE → LEISTEN.</li>
      <li><b>Leisten ziehen</b>: rechter Rand der Seitenleiste (Breite), unterer Rand von Titel- und Tab-Leiste, oberer Rand der Statusleiste (Höhe). <b>Doppelklick</b> auf den Rand = Standardgröße.
        Unter ANZEIGE → LEISTEN lässt sich das Ziehen sperren und alles zurücksetzen.</li>
      <li><b>UI-Skalierung</b> (ganze Oberfläche größer/kleiner): ${K('uiUp')} / ${K('uiDown')}, 100 %: ${K('uiReset')} – oder ANZEIGE → UI-SKALIERUNG.</li>
    </ul>`],

  ['save', 'SPEICHERN, WIEDERHERSTELLEN, ARCHIV', `
    <ul>
      <li>EV-TERMINAL speichert <b>automatisch alle paar Sekunden</b> (einstellbar unter EINGABE → SPEICHERN: an/aus, Intervall, wie viele Zeilen pro Pane – und JETZT SPEICHERN) und schreibt dabei sicher auf die Platte, sodass auch ein Stromausfall nie eine halbe Datei hinterlässt: Sessions, Namen, Splits und ihre Größen, Ordner, die letzten 3.000 Zeilen jedes Panes und alle Einstellungen. Selbst nach einem Absturz fehlt fast nichts.</li>
      <li>Nach dem Neustart erscheint in jedem Pane <b>── RESTORED · Datum ──</b>, darunter startet die Shell neu im alten Ordner. Laufende Programme selbst können nicht überleben – nur ihre Ausgabe.</li>
      <li>Befehlsverlauf (<kbd>↑</kbd>) bleibt pro Pane erhalten (PowerShell, Bash).</li>
      <li>Beim Beenden einer Session/eines Panes landen Ausgabe und Verlauf im <b>Archiv</b>.</li>
      <li>Datenordner: <code>%APPDATA%\\Terminal</code> – <code>state.json</code> (mit Sicherung <code>.bak</code>), <code>archive</code>, <code>history</code>, <code>wallpapers</code>, <code>fonts</code>.</li>
    </ul>`],

  ['adopt', 'ÜBERNEHMEN AUS ANDEREN TERMINALS', `
    <ul>
      <li><b>⇲ ÜBERNEHMEN</b> listet offene Shells in anderen Fenstern (Windows Terminal, klassische Konsole, VS Code …).</li>
      <li>Links eine Shell wählen – rechts erscheinen Titel, Ordner und der sichtbare Inhalt.</li>
      <li><b>ÜBERNEHMEN</b> öffnet eine neue Session mit diesem Inhalt, im selben Ordner und mit derselben Shell. Laufende Programme bleiben im alten Fenster.</li>
      <li><b>ALLE ÜBERNEHMEN</b> holt jede gelistete Shell auf einmal – jede wird eine eigene Session. Shells ohne sichtbares Fenster werden übersprungen (der Hinweis nennt die Anzahl).</li>
      <li><b>ORIGINAL DANACH BEENDEN</b> schließt die alte(n) Shell(s) nach Rückfrage. <b>AKTUALISIEREN</b> lädt die Liste neu.</li>
    </ul>`],

  ['cfg', 'EINSTELLUNGEN · THEMES &amp; EDITOR', `
    <h5>THEMES</h5>
    <ul>
      <li><b>CORP RED</b> ist das Standard-Theme (dunkel), <b>CORP RED LIGHT</b> die helle Variante. Ein bereits gewähltes Theme bleibt bei Updates erhalten.</li>
      <li>Karte anklicken = Theme sofort aktiv. Jede Karte zeigt Hintergrund, Akzentfarben, eine Beispielzeile und die Terminalfarben.</li>
      <li><b>+ NEUES THEME AUS AKTUELLEM</b> öffnet den Editor mit einer Kopie des aktiven Themes.</li>
      <li><b>JSON IMPORTIEREN (ZWISCHENABLAGE)</b> übernimmt ein Theme aus der Zwischenablage (z. B. von jemandem per JSON KOPIEREN geteilt).</li>
      <li>Eigene Themes haben bei Mouse-over <b>BEARB.</b> und <b>LÖSCHEN</b>.</li>
    </ul>
    <h5>EDITOR</h5>
    <ul>
      <li><b>NAME</b>, dann jede Farbe per Farbfeld: <b>OBERFLÄCHE</b> (Hintergrund, Panels, Rahmen, Text, gedämpfter Text, Akzent 1/2, Warnfarbe, OK-Farbe), <b>TERMINAL</b> (Hinter-/Vordergrund, Cursor, Markierung) und die 16 <b>ANSI-Farben</b>.</li>
      <li><b>NEON GLOW</b> (Leuchtschein) und <b>SCANLINES</b> (Röhrenmonitor-Linien).</li>
      <li>Alles ist sofort live sichtbar. <b>SPEICHERN</b> speichert (eingebaute Themes bleiben unverändert – es entsteht ein eigenes), <b>ALS NEUES SPEICHERN</b> als Kopie, <b>JSON KOPIEREN</b> zum Teilen, <b>VERWERFEN</b> verwirft.</li>
    </ul>`],

  ['cfg2', 'EINSTELLUNGEN · SYNTAX', `
    <ul>
      <li>Färbt beim Tippen Befehle, Parameter, Strings, Variablen usw. (PowerShell) und den Prompt (PowerShell, Bash, CMD). Die Vorschau oben zeigt das Ergebnis.</li>
      <li><b>PRESET</b>: THEME (folgt dem Theme), NEON, MINIMAL, CLASSIC.</li>
      <li><b>SYNTAX-FARBEN</b>, <b>PROMPT EINFÄRBEN</b>, <b>GIT-BRANCH IM PROMPT</b> einzeln an/aus.</li>
      <li><b>TAB-TASTE</b>: Menü mit allen Treffern oder Durchschalten. <b>VORSCHLÄGE BEIM TIPPEN</b>: grau inline (→ übernimmt), als Liste oder aus (braucht PowerShell 7). <b>GROSS/KLEIN IGNORIEREN</b>.</li>
      <li>Jede Zeile: Farbquelle (Theme-Farbe, ANSI-Farbe oder <b>EIGENE FARBE …</b>), <b>B</b> fett, <b>I</b> kursiv.</li>
      <li>Änderungen greifen beim nächsten Prompt – einfach <kbd>Enter</kbd> drücken. Eigene Prompts (oh-my-posh, starship) bleiben unangetastet. <b>ADMIN</b> erscheint in Sessions mit Administratorrechten.</li>
    </ul>`],

  ['cfg3', 'EINSTELLUNGEN · FX (ANIMIERTE HINTERGRÜNDE)', `
    <ul>
      <li>18 Effekte, gekennzeichnet als RUHIG oder ACTION (Neuro-Links, Night City, Rain on Glass, Synapse Storm, Netrun, Glitch, Data Rain, Warp …) – nur im Terminalbereich, hinter dem Text. <b>KEINER</b> schaltet ab.</li>
      <li><b>SICHTBARKEIT</b> (Deckkraft), <b>TEMPO</b>, <b>DICHTE</b> (Anzahl der Elemente), <b>BILDRATE</b> (24 sparsam, 30, 60 flüssig).</li>
      <li><b>THEME-FARBEN NUTZEN</b>: Farben folgen dem Theme. Abgeschaltet lassen sich <b>FARBE 1</b> und <b>FARBE 2</b> frei wählen.</li>
      <li>Läuft nicht, solange das Fenster minimiert ist – kostet dann nichts.</li>
    </ul>`],

  ['cfg4', 'EINSTELLUNGEN · EINGABE (TASTEN &amp; MAUS)', `
    <ul>
      <li><b>RECHTSKLICK</b>: SMART (Markierung kopieren, sonst einfügen), IMMER EINFÜGEN, KONTEXTMENÜ, NICHTS.</li>
      <li><b>MITTLERE TASTE</b>: einfügen oder nichts. <b>LINKS ÖFFNEN</b>: Ctrl+Klick, einfacher Klick oder nie.</li>
      <li><b>MARKIEREN = KOPIEREN</b>: alles Markierte landet sofort in der Zwischenablage.</li>
      <li><b>SCROLL-TEMPO</b> fürs Mausrad, <b>WORTGRENZEN</b>: welche Zeichen ein Wort beim Doppelklick beenden.</li>
      <li><b>WARNUNG BEI MEHRZEILIGEM EINFÜGEN</b>, <b>SIGNALTON</b> (blinken, Ton, aus), <b>VERLAUF</b> (wie viele Zeilen jedes Pane behält).</li>
      <li><b>RENDERING</b>: GPU (WebGL, schnell, Standard) oder DOM (falls die Grafik Probleme macht). Fällt die GPU aus, schaltet EV-TERMINAL selbst um.</li>
      <li><b>TASTENKOMBINATIONEN</b>: <b>+</b> klicken, Kombination drücken – fertig. <b>✕</b> am Kürzel entfernt es. Jede Kombination gehört nur zu einer Aktion; bei Doppelbelegung wird sie der alten automatisch weggenommen (Hinweis erscheint).
        Kürzel brauchen <kbd>Ctrl</kbd> oder <kbd>Alt</kbd> (oder eine F-Taste), damit beim normalen Tippen nichts verloren geht. <kbd>Esc</kbd> bricht die Aufnahme ab.</li>
      <li><b>EINGABE ZURÜCKSETZEN</b> stellt alle Tasten und Maus-Einstellungen wieder her.</li>
    </ul>`],

  ['cfg5', 'EINSTELLUNGEN · WALLPAPER &amp; ANZEIGE', `
    <h5>WALLPAPER</h5>
    <ul>
      <li><b>+ BILD WÄHLEN …</b> fügt ein eigenes Bild hinzu (es wird in den Datenordner kopiert). Dazu 9 Cyberpunk-Szenen (RUHIG / ACTION), gemalt in den Farben des aktiven Themes. <b>KEINS</b> = aus, <b>LÖSCHEN</b> (Mouse-over) löscht ein Bild.</li>
      <li><b>ABDUNKELN</b>, <b>UNSCHÄRFE</b>, <b>DARSTELLUNG</b> (füllen, einpassen, kacheln, zentriert), <b>BEREICH</b> (nur Terminal oder ganzes Fenster).</li>
    </ul>
    <h5>ANZEIGE</h5>
    <ul>
      <li><b>SPRACHE</b>: Deutsch oder Englisch – alles wechselt sofort.</li>
      <li><b>SCHRIFT</b>: jede installierte Schrift (Liste beim Tippen) – die Vorschau darunter zeigt sie sofort. <b>GRÖSSE</b>, <b>ZEILENHÖHE</b>, <b>ZEICHENABSTAND</b>, <b>STÄRKE</b> normal und fett.</li>
      <li><b>UI-SCHRIFT</b> (Schrift der Oberfläche) und <b>UI-SKALIERUNG</b>.</li>
      <li><b>+ SCHRIFT IMPORTIEREN</b>: eigene TTF/OTF/WOFF-Dateien; <b>NUTZEN</b> setzt sie als Terminalschrift, <b>LÖSCHEN</b> entfernt sie.</li>
      <li><b>CURSOR</b>: Balken, Block oder Unterstrich, blinkend oder nicht.</li>
      <li><b>EFFEKTE</b>: Scanlines und Neon-Glow wie im Theme, immer an oder aus. <b>INAKTIVE PANES DIMMEN</b>: 0 % = gar nicht.</li>
      <li><b>LEISTEN</b>: Seitenleiste anzeigen, mit der Maus anpassbar, Höhen per Regler, <b>VOLLBILD</b>, <b>FOKUS-MODUS</b>, <b>LEISTEN ZURÜCKSETZEN</b>.</li>
      <li><b>ANZEIGE ZURÜCKSETZEN</b> setzt diesen ganzen Bereich zurück.</li>
    </ul>`],

  ['shells', 'SHELLS &amp; PROGRAMME', `
    <ul>
      <li>Unterstützt werden <b>PowerShell 7</b>, <b>Windows PowerShell</b>, <b>CMD</b>, <b>Git Bash</b> und <b>WSL</b> – angezeigt wird, was installiert ist.</li>
      <li>Alle Konsolen laufen in <b>UTF-8</b>: Umlaute, €, Emoji und asiatische Schriftzeichen werden korrekt dargestellt – auch in nano, vim, git, node oder Python.</li>
      <li>Vollbild-Programme wie <b>nano</b>, <b>vim</b>, <b>less</b>, <b>htop</b> oder Claude Code funktionieren normal, auch beim Ändern der Fenstergröße.</li>
      <li>Tipp: In vim ist <kbd>Ctrl+V</kbd> die Blockauswahl, in nano „Seite runter“. Standardmäßig fügt <kbd>Ctrl+V</kbd> ein – wer das in solchen Programmen braucht, entfernt <kbd>Ctrl+V</kbd> unter EINGABE → EINFÜGEN (<kbd>Ctrl+Shift+V</kbd> bleibt).</li>
    </ul>`],

  ['profiles', 'PROFILE', `
    <ul>
      <li>Ein <b>Profil</b> ist eine gespeicherte Startvorlage: eine Shell oder ein beliebiges Programm (z. B. <code>python</code>, <code>ssh</code>, <code>node</code>), mit <b>Argumenten</b>, <b>Startordner</b>, <b>Umgebungsvariablen</b>, <b>Startbefehl</b> und <b>Farbe</b>.</li>
      <li>Anlegen unter <b>⚙ EINSTELLUNGEN → PROFILE</b>: <b>+ NEUES PROFIL</b> oder eine <b>VORLAGE</b> (SSH, Python, Node, PowerShell ohne Profil, WSL). <b>STARTEN</b>, <b>BEARB.</b>, <b>LÖSCHEN</b> je Profil.</li>
      <li><b>BASIS</b>: eine installierte Shell oder <b>EIGENES PROGRAMM</b> (Name im PATH oder voller Pfad zur .exe).</li>
      <li><b>STARTBEFEHL</b> wird nach dem Start einmal eingetippt – ideal für <code>ssh user@server</code> oder <code>npm run dev</code>.</li>
      <li>Ordner und Variablen dürfen <code>%USERPROFILE%</code> usw. enthalten. Variablen: eine Zeile pro Eintrag, <code>NAME=WERT</code>.</li>
      <li>Profile starten: <b>▾</b> neben NEUE SESSION, Befehlspalette, oder STARTEN. Die Session trägt Name und Farbe des Profils; Splits übernehmen das Profil.</li>
    </ul>`],

  ['commands', 'BEFEHLE: LAUFZEIT, MELDUNG, SPRINGEN', `
    <ul>
      <li>EV-TERMINAL erkennt, wo jeder Befehl beginnt und endet (PowerShell, Git Bash, CMD). Die Statusleiste zeigt daneben <b>⏵ 0:12</b> während ein Befehl läuft, danach <b>✓ 1.8s</b> (erfolgreich), <b>✗ 3 0.1s</b> (Exit-Code 3) oder <b>•</b> (CMD meldet keinen Exit-Code).</li>
      <li><b>Benachrichtigung</b>: Dauert ein Befehl länger als eingestellt (Standard 10 s) und schaust du gerade woanders hin, meldet Windows „Befehl fertig“ – Klick darauf springt direkt zum Pane. Einstellbar unter EINGABE → BEFEHLE &amp; BENACHRICHTIGUNG.</li>
      <li><b>Springen</b>: ${K('prevCommand')} zum vorigen Befehl, ${K('nextCommand')} zum nächsten bzw. zurück nach unten. Die Zeile leuchtet kurz auf. In Vollbild-Programmen (vim, htop …) geht die Taste an das Programm.</li>
      <li>Eigene Prompts (oh-my-posh, starship) funktionieren ebenfalls, solange sie den normalen Prompt-Mechanismus nutzen.</li>
    </ul>`],

  ['tabsplus', 'SESSIONS: FARBE, MENÜ, PALETTE, WIEDERÖFFNEN, AN ALLE', `
    <ul>
      <li><b>Rechtsklick auf einen Tab oder Listeneintrag</b>: UMBENENNEN (${K('renameTab')}), FARBE …, DUPLIZIEREN (gleiche Shell/Profil, gleicher Ordner), AN ALLE PANES TIPPEN, SESSION BEENDEN.</li>
      <li><b>Farbe</b>: farbiger Balken unter dem Tab und am linken Rand des Listeneintrags – hilft, z. B. Server-Sessions zu erkennen.</li>
      <li><b>Befehlspalette</b> (${K('palette')}): ein Suchfeld für alles – Aktionen, Sessions, neue Shells, Profile, Themes, Effekte, Einstellungen, geschlossene Sessions. Tippen filtert (auch Abkürzungen wie „synthw“), ↑↓ wählen, Enter ausführen, Esc schließen.</li>
      <li><b>Wiederöffnen</b> (${K('reopenTab')}): holt die zuletzt geschlossene Session zurück – Name, Farbe, Splits, Ordner und Verlauf (die Programme darin starten neu). Die letzten 10 bleiben gespeichert, auch über einen Neustart.</li>
      <li><b>An alle Panes tippen</b> (${K('broadcast')}): Was du tippst oder einfügst, geht gleichzeitig an alle Panes der Session – z. B. derselbe Befehl auf mehreren Servern. Erkennbar am farbigen Rahmen, ⇶ im Tab und „AN ALLE“ in der Statusleiste. Nochmal drücken = aus.</li>
      <li><b>Mindestgröße</b>: Jedes Pane behält mindestens 20 Spalten × 5 Zeilen. Teilen klappt nur, solange das passt (sonst ein Hinweis), Trennlinien bleiben vorher stehen, und wird ein Pane durch ein kleineres Fenster zu klein, verteilt EV-TERMINAL den Platz automatisch neu.</li>
      <li><b>Gleich verteilen</b>: Rechtsklick-Menü im Pane → GLEICH VERTEILEN (${K('equalize')}) gibt allen Panes der Session gleich viel Platz.</li>
      <li><b>✕</b> oben rechts im Pane (bei Mouse-over) schließt genau dieses Pane.</li>
    </ul>`],

  ['hotkey', 'GLOBALER HOTKEY &amp; QUAKE-MODUS', `
    <ul>
      <li>Unter <b>EINGABE → GLOBALER HOTKEY</b>: eine Tastenkombination, die EV-TERMINAL von überall her holt – auch wenn gerade ein anderes Programm vorne ist. Standard aus.</li>
      <li><b>FENSTER EIN- / AUSBLENDEN</b>: holt das Fenster nach vorne bzw. minimiert es.</li>
      <li><b>QUAKE</b>: EV-TERMINAL gleitet über die ganze Breite von oben herein (HÖHE einstellbar) und verschwindet beim nächsten Druck wieder – optional auch, sobald du woanders klickst. Ausschalten stellt die alte Fenstergröße wieder her.</li>
      <li><b>ÄNDERN</b> nimmt eine neue Kombination auf (mit Ctrl oder Alt). Ist sie schon von einem anderen Programm belegt, erscheint ein Hinweis.</li>
    </ul>`],

  ['links', 'DATEI-LINKS (DATEI:ZEILE)', `
    <ul>
      <li>Fehlermeldungen und Ausgaben wie <code>src\\app.js:42:7</code>, <code>./main.py:10</code>, <code>Program.cs(12,5)</code> oder <code>src/utils/x.ts</code> werden zu Links.</li>
      <li>Öffnen wie bei LINKS ÖFFNEN eingestellt (Standard <kbd>Ctrl</kbd>+Klick): die Datei öffnet sich im Editor an genau dieser Zeile. Relative Pfade gelten ab dem Ordner des Panes; ein Ordner öffnet den Explorer.</li>
      <li><b>ÖFFNEN MIT</b> (EINGABE → DATEIEN ÖFFNEN): AUTOMATISCH (VS Code, Cursor oder Notepad++, falls installiert – sonst Windows-Standard), ein bestimmter Editor, das Windows-Standardprogramm oder ein <b>EIGENER BEFEHL</b> mit den Platzhaltern <code>{file}</code> <code>{line}</code> <code>{col}</code>.</li>
    </ul>`],

  ['liga', 'LIGATUREN', `
    <ul>
      <li><b>LIGATUREN</b> (ANZEIGE → EFFEKTE): Zeichenfolgen wie <code>=&gt;</code>, <code>!=</code>, <code>-&gt;</code> werden zu einem Symbol – braucht eine Schrift mit Ligaturen (z. B. <b>Cascadia Code</b>, Fira Code, JetBrains Mono). Das Rendering läuft dann über DOM statt GPU.</li>
    </ul>`],

  ['privacy', 'MITSCHNITT &amp; PRIVATE SESSIONS', `
    <ul>
      <li><b>Mitschnitt</b> (${K('record')} oder Rechtsklick ins Pane → ● MITSCHNITT STARTEN): alles, was im Pane erscheint – auch die getippten Befehle – wird als Text mit Zeitstempel pro Zeile in eine Datei geschrieben (<code>%APPDATA%\\Terminal\\logs</code>). Farben und Steuerzeichen werden entfernt. Gedacht z. B. als Nachweis für Pentest- oder Audit-Berichte.</li>
      <li>Ein laufender Mitschnitt zeigt einen roten <b>●</b> am Tab und <b>● REC</b> in der Statusleiste. Er läuft nach einem Neustart weiter. Unter EINGABE → MITSCHNITT lässt sich jede neue Session automatisch mitschneiden; dort gibt es auch MITSCHNITT-ORDNER ÖFFNEN.</li>
      <li><b>Private Session</b> (${K('newPrivate')} für eine neue, oder Tab-Menü → 🔒 PRIVAT): Der Inhalt wird nie gespeichert oder archiviert, die Session landet nicht in „Wiederöffnen“, und die Shell schreibt keinen Befehlsverlauf (bei einer bestehenden Session ab dem nächsten Shell-Start). Nach einem Neustart kommen nur Name, Layout und Ordner zurück. Erkennbar an 🔒.</li>
      <li>Profile können privat sein (Häkchen PRIVAT im Profil) – praktisch für Sessions mit Passwörtern oder Kundendaten.</li>
    </ul>`],

  ['system', 'SYSTEM: EXPLORER, ADMIN, UPDATES, EXPORT', `
    <ul>
      <li><b>„In EV-TERMINAL öffnen“</b> (ANZEIGE → SYSTEM): fügt dem Explorer-Rechtsklick auf Ordner und Ordner-Hintergründe einen Eintrag hinzu, der dort eine neue Session öffnet. Windows erlaubt als „Standard-Terminal“ nur Windows Terminal selbst – das hier ist der direkte Weg.</li>
      <li><b>Als Administrator neu starten</b>: speichert alles, startet mit vollen Rechten neu (Windows fragt per UAC) und stellt alle Sessions wieder her. Rechte gelten immer für das ganze Fenster; einzelne Admin-Tabs neben normalen erlaubt Windows nicht. Läuft EV-TERMINAL bereits als Admin, steht dort ● LÄUFT ALS ADMINISTRATOR.</li>
      <li><b>Updates</b>: EV-TERMINAL fragt einmal täglich bei GitHub nach einer neuen Version (abschaltbar). Gibt es eine, erscheint oben ein grüner <b>⬆ v…</b>-Button, der zur Download-Seite führt. JETZT PRÜFEN fragt sofort.</li>
      <li><b>Einstellungen exportieren / importieren</b>: Themes, Aussehen, Effekte, Syntax, Tasten, Maus, Profile und Sprache in einer JSON-Datei – zum Sichern oder für einen zweiten PC. Sessions und Inhalte sind nicht enthalten.</li>
    </ul>`],

  ['keys', 'ALLE TASTENKÜRZEL (DEINE AKTUELLE BELEGUNG)', () => `
    <table class="hk">${ACTIONS().map(([a, label]) => `<tr><td>${label}</td><td>${K(a)}</td></tr>`).join('')}
      <tr><td>TAB-VERVOLLSTÄNDIGUNG</td><td><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd></td></tr>
      <tr><td>EINSTELLUNGEN SCHLIESSEN, SUCHE SCHLIESSEN, DIALOG ABBRECHEN</td><td><kbd>Esc</kbd></td></tr>
      <tr><td>RÜCKFRAGE BESTÄTIGEN / ABLEHNEN</td><td><kbd>Y</kbd> / <kbd>N</kbd> (Enter = gewählter Knopf, Standard ist Abbrechen)</td></tr>
    </table>
    <p class="ed-note">Ändern unter ⚙ EINSTELLUNGEN → EINGABE.</p>`],

  ['trouble', 'TIPPS &amp; PROBLEMLÖSUNG', `
    <ul>
      <li><b>Schrift sieht falsch aus / Zeichen verrutschen</b>: ANZEIGE → SCHRIFT auf „Cascadia Mono“ stellen, ggf. ANZEIGE ZURÜCKSETZEN.</li>
      <li><b>Grafikfehler</b>: EINGABE → RENDERING auf DOM.</li>
      <li><b>Sehr große Texte in Git Bash einfügen</b> (z. B. in <code>cat &gt; datei</code>) kann Zeichen verlieren – das ist eine Grenze von Git Bash unter Windows, nicht von EV-TERMINAL. In PowerShell und CMD kommt alles an.</li>
      <li><b>Fenster nicht sichtbar</b> (z. B. nach Abstecken eines Monitors): EV-TERMINAL öffnet sich dann automatisch auf dem Hauptbildschirm.</li>
      <li><b>Etwas verstellt?</b> Jeder Bereich hat ein ZURÜCKSETZEN. Notfalls im Datenordner <code>state.json</code> durch <code>state.json.bak</code> ersetzen.</li>
      <li><b>Admin-Rechte</b>: EV-TERMINAL als Administrator starten – der Prompt zeigt dann <b>ADMIN</b>.</li>
    </ul>`],
];

const HELP_EN = () => [
  ['start', 'OVERVIEW – THE WINDOW', `
    <p>The window has five parts:</p>
    <ul>
      <li><b>Title bar</b> (top): name and version, <b>⚙ SETTINGS</b> and the window buttons.</li>
      <li><b>Session list</b> (left): all sessions as a list, below it the buttons for new sessions.</li>
      <li><b>Tab bar</b> (above the terminal): the same sessions as tabs, the split buttons on the right.</li>
      <li><b>Terminal area</b>: the shell(s) of the active session, optionally split into several panes.</li>
      <li><b>Status bar</b> (bottom): state and data of the active pane.</li>
    </ul>
    <p>A <b>session</b> is a tab. A session can hold several <b>panes</b> – each pane is its own shell.
    Everything is saved automatically and restored after a restart.</p>`],

  ['title', 'TITLE BAR', `
    <ul>
      <li><b>EV-TERMINAL v…</b> – name and version. The free space of the bar moves the window; double-click maximizes.</li>
      <li><b>⚙ SETTINGS</b> – opens/closes the settings (${K('settings')}). Also closes with <kbd>Esc</kbd> or <b>CLOSE</b>.</li>
      <li><b>–</b> minimizes, <b>□</b> maximizes or restores.</li>
      <li><b>✕</b> quits. You are asked first (<b>SYSTEM SHUTDOWN</b>). All sessions, splits, histories and folders are saved and restored at the next start.</li>
      <li>The bar height can be dragged at its bottom edge (see <b>BARS</b>).</li>
    </ul>`],

  ['sessions', 'SESSION LIST', `
    <ul>
      <li><b>SESSIONS 05</b> – number of open sessions. <b>«</b> collapses the list (${K('toggleSidebar')}); expand it again with <b>»</b> at the left of the tab bar.</li>
      <li>Each entry shows <b>number</b>, <b>name</b>, a <b>dot</b> (cyan = shell running, red = exited), <b>⊞2</b> = number of panes, and below <b>shell · folder</b> of the active pane.</li>
      <li>A colored <b>•</b> after the name means: new output appeared in this session while you were elsewhere.</li>
      <li><b>Click</b> switches to the session. <b>Double-click</b> renames it (Enter = apply, Esc = cancel).</li>
      <li><b>⏻ KILL</b> terminates the session after asking. Its history goes to the archive and is not restored.</li>
      <li><b>Drag</b> an entry to reorder. Drag a pane (by its grip ⠿) onto an entry to move it into that session, or into the empty area to make it a session of its own.</li>
      <li><b>▲ / ▼</b> appear when the list is longer than the window – click to scroll, hold to keep scrolling. Mouse wheel and scrollbar work too.</li>
      <li><b>+ NEW SESSION</b> opens a session with the default shell in the folder of the active pane (${K('newTab')}).</li>
      <li><b>▾</b> next to it: choose the shell (PowerShell 7, Windows PowerShell, CMD, Git Bash, WSL – whatever is installed). Your choice becomes the default shell.</li>
      <li><b>⇲ ADOPT</b> – see chapter <b>ADOPT</b>.</li>
      <li><b>OPEN ARCHIVE / DATA</b> opens the data folder in Explorer (archive, histories, wallpapers, fonts, settings).</li>
      <li>The <b>width</b> can be dragged at the right edge of the list.</li>
    </ul>`],

  ['tabs', 'TAB BAR', `
    <ul>
      <li><b>Click</b> a tab to switch, <b>double-click</b> to rename. A middle click deliberately does <i>nothing</i> – so you never close a session by accident.</li>
      <li><b>+</b> at the end opens a new session.</li>
      <li>With many tabs: <b>◀ / ▶</b> (click or hold), the <b>scrollbar</b> below the tabs or the <b>mouse wheel</b> over the bar.</li>
      <li><b>Drag</b> a tab: onto another tab = reorder; onto the edge of a pane in the terminal area = the whole session is inserted there as a split.</li>
      <li>On the right: <b>SPLIT ▯▯</b> side by side (${K('splitRight')}), <b>SPLIT ▭</b> stacked (${K('splitDown')}), <b>⏻ PANE</b> (only with several panes) closes the active pane (${K('closePane')}).</li>
      <li>A struck-through tab means: its shell has exited.</li>
    </ul>`],

  ['panes', 'PANES – SPLIT, ZOOM, ARRANGE', `
    <ul>
      <li>The <b>active pane</b> has a thin frame and a small mark at the top left. The others are slightly <b>dimmed</b> (strength under DISPLAY).</li>
      <li><b>◉</b> (top right in the pane, on mouse-over): never dim this pane. Click again to undo.</li>
      <li><b>⠿</b> (grip, top right): drag the pane – onto the edge of another pane (a highlight shows where), onto the <b>middle</b> of another pane (<b>⇄ SWAP</b>: both trade places, e.g. bottom left with top right – also across sessions), onto a tab/entry (into that session) or into the empty tab bar (own session). The shells simply keep running.</li>
      <li>Drag the <b>divider</b> between panes to resize, <b>double-click</b> it for 50 : 50.</li>
      <li>Change focus: click into a pane or ${K('focusLeft')} ${K('focusRight')} ${K('focusUp')} ${K('focusDown')}.</li>
      <li><b>Zoom</b> (${K('zoomPane')}): the active pane fills the whole area, the others keep running invisibly. The status bar shows <b>ZOOM</b>. Press again to go back.</li>
      <li>Close a pane: ${K('closePane')} or <b>⏻ PANE</b>. Closing the last pane of a session closes the session.</li>
    </ul>`],

  ['work', 'WORKING IN THE TERMINAL', `
    <h5>Copy &amp; paste</h5>
    <ul>
      <li><b>Copy</b>: ${K('copy')}. <kbd>Ctrl+C</kbd> copies only when text is selected – otherwise it interrupts the running program as usual.</li>
      <li><b>Paste</b>: ${K('paste')}.</li>
      <li><b>Right click</b>: depending on the setting (INPUT) copy the selection or paste, always paste, a context menu, or nothing.</li>
      <li><b>Middle button</b>: paste (can be turned off).</li>
      <li>When pasting <b>several lines</b>, EV-TERMINAL asks first and shows a preview – each line would run immediately as a command.</li>
    </ul>
    <h5>Selecting</h5>
    <ul>
      <li>Drag to select, <b>double-click</b> a word, <b>triple-click</b> the line, <b>Shift+click</b> extends the selection.</li>
      <li><b>Alt+click</b> moves the cursor in the input line to that spot.</li>
      <li>Select all: ${K('selectAll')}. Optional: <b>COPY ON SELECT</b> (INPUT).</li>
    </ul>
    <h5>Search</h5>
    <ul>
      <li>${K('search')} opens the search in the scrollback of the active pane. Selected text is taken over.</li>
      <li><kbd>Enter</kbd> next match, <kbd>Shift+Enter</kbd> previous, <kbd>Esc</kbd> closes. The counter shows match x of y.</li>
      <li><b>Aa</b> = match case, <b>W</b> = whole words only, <b>.*</b> = regular expression.</li>
    </ul>
    <h5>More</h5>
    <ul>
      <li><b>Links</b> (http/https) open in the browser with <kbd>Ctrl</kbd>+click (configurable).</li>
      <li><b>Clear scrollback</b>: ${K('clear')} – clears the visible history, the shell stays.</li>
      <li><b>Font size</b>: ${K('fontUp')} / ${K('fontDown')}, reset: ${K('fontReset')}.</li>
      <li><b>Drag &amp; drop</b> from Explorer: a folder opens a new session there, files paste their (quoted if needed) path, text is pasted.</li>
      <li><b>Tab</b> completes commands, parameters and paths (menu or cycling, see SYNTAX). <kbd>↑</kbd> recalls earlier commands – every pane has its own history.</li>
      <li>If a shell has exited (e.g. with <code>exit</code>), <kbd>Enter</kbd> restarts it in the same folder.</li>
      <li>A program's bell: the pane flashes briefly, a sound, or nothing (INPUT).</li>
    </ul>`],

  ['status', 'STATUS BAR', `
    <ul>
      <li><b>● SHELL RUNNING</b> – the shell of the active pane is running. <b>○ SHELL EXITED</b> – it has ended (Enter restarts it).
        <br>This has <b>nothing to do with the internet</b> – EV-TERMINAL needs no connection.</li>
      <li><b>WINDOWS POWERSHELL</b> etc. – the pane's shell; with splits also <b>PANE 2/3</b>, with a zoomed pane <b>ZOOM</b>.</li>
      <li><b>Path</b> – current folder of the pane (tracked live).</li>
      <li><b>120×37 · 14PX</b> – columns × rows of the pane and font size.</li>
      <li><b>Clock</b>.</li>
    </ul>`],

  ['chrome', 'FULLSCREEN, FOCUS MODE, BARS', `
    <ul>
      <li><b>Fullscreen</b> (${K('fullscreen')}): like in a browser. The title bar disappears; move the mouse to the top edge and it slides in.</li>
      <li><b>Focus mode</b> (${K('focusMode')}): hides title bar, session list, tab bar and status bar – only the terminal is left. Together with fullscreen everything is gone. Leave with the same key or the right-click menu.</li>
      <li><b>Session list</b> on/off: ${K('toggleSidebar')}, <b>«</b> / <b>»</b> or DISPLAY → BARS.</li>
      <li><b>Drag the bars</b>: right edge of the session list (width), bottom edge of title and tab bar, top edge of the status bar (height). <b>Double-click</b> an edge = default size.
        DISPLAY → BARS can lock dragging and reset everything.</li>
      <li><b>UI scale</b> (the whole interface larger/smaller): ${K('uiUp')} / ${K('uiDown')}, 100 %: ${K('uiReset')} – or DISPLAY → UI SCALE.</li>
    </ul>`],

  ['save', 'SAVING, RESTORING, ARCHIVE', `
    <ul>
      <li>EV-TERMINAL saves <b>automatically every few seconds</b> (adjustable under INPUT → SAVING: on/off, interval, how many lines per pane – and SAVE NOW) and writes safely to disk, so even a power cut never leaves a half-written file: sessions, names, splits and their sizes, folders, the last 3,000 lines of every pane and all settings. Even after a crash almost nothing is lost.</li>
      <li>After a restart every pane shows <b>── RESTORED · date ──</b>, and below it the shell starts again in the old folder. Running programs themselves cannot survive – only their output.</li>
      <li>The command history (<kbd>↑</kbd>) is kept per pane (PowerShell, Bash).</li>
      <li>When a session/pane is terminated, its output and history go to the <b>archive</b>.</li>
      <li>Data folder: <code>%APPDATA%\\Terminal</code> – <code>state.json</code> (with backup <code>.bak</code>), <code>archive</code>, <code>history</code>, <code>wallpapers</code>, <code>fonts</code>.</li>
    </ul>`],

  ['adopt', 'ADOPT FROM OTHER TERMINALS', `
    <ul>
      <li><b>⇲ ADOPT</b> lists open shells in other windows (Windows Terminal, classic console, VS Code …).</li>
      <li>Pick a shell on the left – title, folder and visible content appear on the right.</li>
      <li><b>ADOPT</b> opens a new session with that content, in the same folder and with the same shell. Running programs stay in the old window.</li>
      <li><b>ADOPT ALL</b> takes over every listed shell at once – each becomes its own session. Shells without a visible window are skipped (the note says how many).</li>
      <li><b>CLOSE ORIGINAL AFTERWARDS</b> ends the old shell(s) after asking. <b>REFRESH</b> reloads the list.</li>
    </ul>`],

  ['cfg', 'SETTINGS · THEMES &amp; EDITOR', `
    <h5>THEMES</h5>
    <ul>
      <li><b>CORP RED</b> is the default theme (dark), <b>CORP RED LIGHT</b> its light variant. A theme chosen earlier stays after updates.</li>
      <li>Click a card = theme active immediately. Each card shows background, accent colors, a sample line and the terminal colors.</li>
      <li><b>+ NEW THEME FROM CURRENT</b> opens the editor with a copy of the active theme.</li>
      <li><b>IMPORT JSON (CLIPBOARD)</b> takes a theme from the clipboard (e.g. shared by someone via COPY JSON).</li>
      <li>Custom themes show <b>EDIT</b> and <b>DEL</b> on mouse-over.</li>
    </ul>
    <h5>EDITOR</h5>
    <ul>
      <li><b>NAME</b>, then every color via a color field: <b>INTERFACE</b> (background, panels, border, text, muted text, accent 1/2, danger, OK), <b>TERMINAL</b> (back-/foreground, cursor, selection) and the 16 <b>ANSI colors</b>.</li>
      <li><b>NEON GLOW</b> and <b>SCANLINES</b> (CRT lines).</li>
      <li>Everything is visible live. <b>SAVE</b> saves (built-in themes stay unchanged – a custom one is created), <b>SAVE AS NEW</b> as a copy, <b>COPY JSON</b> to share, <b>DISCARD</b> throws away.</li>
    </ul>`],

  ['cfg2', 'SETTINGS · SYNTAX', `
    <ul>
      <li>Colors commands, parameters, strings, variables etc. while typing (PowerShell) and the prompt (PowerShell, Bash, CMD). The preview at the top shows the result.</li>
      <li><b>PRESET</b>: THEME (follows the theme), NEON, MINIMAL, CLASSIC.</li>
      <li><b>SYNTAX COLORS</b>, <b>COLOR THE PROMPT</b>, <b>GIT BRANCH IN PROMPT</b> on/off individually.</li>
      <li><b>TAB KEY</b>: menu with all matches or cycling. <b>SUGGESTIONS WHILE TYPING</b>: grey inline (→ accepts), as a list, or off (needs PowerShell 7). <b>IGNORE CASE</b>.</li>
      <li>Each row: color source (theme color, ANSI color or <b>CUSTOM COLOR …</b>), <b>B</b> bold, <b>I</b> italic.</li>
      <li>Changes apply at the next prompt – just press <kbd>Enter</kbd>. Custom prompts (oh-my-posh, starship) stay untouched. <b>ADMIN</b> appears in sessions with administrator rights.</li>
    </ul>`],

  ['cfg3', 'SETTINGS · FX (ANIMATED BACKGROUNDS)', `
    <ul>
      <li>18 effects, marked CALM or ACTION (Neuro-Links, Night City, Rain on Glass, Synapse Storm, Netrun, Glitch, Data Rain, Warp …) – only in the terminal area, behind the text. <b>NONE</b> turns it off.</li>
      <li><b>VISIBILITY</b> (opacity), <b>SPEED</b>, <b>DENSITY</b> (number of elements), <b>FRAME RATE</b> (24 light, 30, 60 smooth).</li>
      <li><b>USE THEME COLORS</b>: colors follow the theme. When off, <b>COLOR 1</b> and <b>COLOR 2</b> can be chosen freely.</li>
      <li>Paused while the window is minimized – then it costs nothing.</li>
    </ul>`],

  ['cfg4', 'SETTINGS · INPUT (KEYS &amp; MOUSE)', `
    <ul>
      <li><b>RIGHT CLICK</b>: SMART (copy selection, else paste), ALWAYS PASTE, CONTEXT MENU, NOTHING.</li>
      <li><b>MIDDLE BUTTON</b>: paste or nothing. <b>OPEN LINKS</b>: Ctrl+click, single click or never.</li>
      <li><b>COPY ON SELECT</b>: everything you select goes straight to the clipboard.</li>
      <li><b>SCROLL SPEED</b> for the mouse wheel, <b>WORD BOUNDARIES</b>: which characters end a word on double-click.</li>
      <li><b>WARN ON MULTI-LINE PASTE</b>, <b>BELL</b> (flash, sound, off), <b>SCROLLBACK</b> (how many lines each pane keeps).</li>
      <li><b>RENDERING</b>: GPU (WebGL, fast, default) or DOM (if the graphics misbehave). If the GPU fails, EV-TERMINAL switches by itself.</li>
      <li><b>KEYBOARD SHORTCUTS</b>: click <b>+</b>, press the combination – done. <b>✕</b> on a combo removes it. Each combination belongs to one action only; if it was used elsewhere it is taken away there automatically (a note appears).
        Shortcuts need <kbd>Ctrl</kbd> or <kbd>Alt</kbd> (or an F-key) so that normal typing never loses a key. <kbd>Esc</kbd> cancels recording.</li>
      <li><b>RESET INPUT</b> restores all keys and mouse settings.</li>
    </ul>`],

  ['cfg5', 'SETTINGS · WALLPAPER &amp; DISPLAY', `
    <h5>WALLPAPER</h5>
    <ul>
      <li><b>+ CHOOSE IMAGE …</b> adds your own picture (copied to the data folder). Plus 9 cyberpunk scenes (CALM / ACTION), painted in the colors of the active theme. <b>NONE</b> = off, <b>DEL</b> (mouse-over) deletes an image.</li>
      <li><b>DIM</b>, <b>BLUR</b>, <b>FIT</b> (cover, contain, tile, center), <b>SCOPE</b> (terminal only or whole window).</li>
    </ul>
    <h5>DISPLAY</h5>
    <ul>
      <li><b>LANGUAGE</b>: German or English – everything switches immediately.</li>
      <li><b>FONT</b>: any installed font (list while typing) – the preview below shows it at once. <b>SIZE</b>, <b>LINE HEIGHT</b>, <b>LETTER SPACING</b>, normal and bold <b>WEIGHT</b>.</li>
      <li><b>UI FONT</b> (font of the interface) and <b>UI SCALE</b>.</li>
      <li><b>+ IMPORT FONT</b>: your own TTF/OTF/WOFF files; <b>USE</b> sets it as terminal font, <b>DEL</b> removes it.</li>
      <li><b>CURSOR</b>: bar, block or underline, blinking or not.</li>
      <li><b>EFFECTS</b>: scanlines and neon glow like the theme, always on or off. <b>DIM INACTIVE PANES</b>: 0 % = not at all.</li>
      <li><b>BARS</b>: show session list, resizable with the mouse, heights by slider, <b>FULLSCREEN</b>, <b>FOCUS MODE</b>, <b>RESET BARS</b>.</li>
      <li><b>RESET DISPLAY</b> resets this whole area.</li>
    </ul>`],

  ['shells', 'SHELLS &amp; PROGRAMS', `
    <ul>
      <li>Supported: <b>PowerShell 7</b>, <b>Windows PowerShell</b>, <b>CMD</b>, <b>Git Bash</b> and <b>WSL</b> – whatever is installed is offered.</li>
      <li>All consoles run in <b>UTF-8</b>: umlauts, €, emoji and Asian characters display correctly – also in nano, vim, git, node or Python.</li>
      <li>Full-screen programs like <b>nano</b>, <b>vim</b>, <b>less</b>, <b>htop</b> or Claude Code work normally, also while resizing the window.</li>
      <li>Tip: in vim <kbd>Ctrl+V</kbd> is block selection, in nano “page down”. By default <kbd>Ctrl+V</kbd> pastes – if you need it in such programs, remove <kbd>Ctrl+V</kbd> under INPUT → PASTE (<kbd>Ctrl+Shift+V</kbd> stays).</li>
    </ul>`],

  ['profiles', 'PROFILES', `
    <ul>
      <li>A <b>profile</b> is a saved launch template: a shell or any program (e.g. <code>python</code>, <code>ssh</code>, <code>node</code>), with <b>arguments</b>, <b>start folder</b>, <b>environment variables</b>, <b>start command</b> and <b>color</b>.</li>
      <li>Create them under <b>⚙ SETTINGS → PROFILES</b>: <b>+ NEW PROFILE</b> or a <b>TEMPLATE</b> (SSH, Python, Node, PowerShell without profile, WSL). <b>START</b>, <b>EDIT</b>, <b>DEL</b> per profile.</li>
      <li><b>BASE</b>: an installed shell or <b>CUSTOM PROGRAM</b> (name on the PATH or full path to the .exe).</li>
      <li><b>START COMMAND</b> is typed once after start – ideal for <code>ssh user@server</code> or <code>npm run dev</code>.</li>
      <li>Folder and variables may contain <code>%USERPROFILE%</code> etc. Variables: one line per entry, <code>NAME=VALUE</code>.</li>
      <li>Start profiles: <b>▾</b> next to NEW SESSION, the command palette, or START. The session takes the profile's name and color; splits keep the profile.</li>
    </ul>`],

  ['commands', 'COMMANDS: DURATION, NOTIFICATION, JUMPING', `
    <ul>
      <li>EV-TERMINAL knows where every command starts and ends (PowerShell, Git Bash, CMD). The status bar shows <b>⏵ 0:12</b> while a command runs, then <b>✓ 1.8s</b> (success), <b>✗ 3 0.1s</b> (exit code 3) or <b>•</b> (CMD reports no exit code).</li>
      <li><b>Notification</b>: if a command takes longer than set (default 10 s) and you are looking elsewhere, Windows shows “Command finished” – clicking it jumps straight to the pane. Set under INPUT → COMMANDS &amp; NOTIFICATIONS.</li>
      <li><b>Jumping</b>: ${K('prevCommand')} to the previous command, ${K('nextCommand')} to the next one or back down. The line lights up briefly. In full-screen programs (vim, htop …) the key goes to the program.</li>
      <li>Custom prompts (oh-my-posh, starship) work too, as long as they use the normal prompt mechanism.</li>
    </ul>`],

  ['tabsplus', 'SESSIONS: COLOR, MENU, PALETTE, REOPEN, BROADCAST', `
    <ul>
      <li><b>Right-click a tab or list entry</b>: RENAME (${K('renameTab')}), COLOR …, DUPLICATE (same shell/profile, same folder), BROADCAST TO ALL PANES, TERMINATE SESSION.</li>
      <li><b>Color</b>: a colored bar under the tab and at the left edge of the list entry – helps to spot e.g. server sessions.</li>
      <li><b>Command palette</b> (${K('palette')}): one search field for everything – actions, sessions, new shells, profiles, themes, effects, settings, closed sessions. Typing filters (abbreviations like “synthw” work), ↑↓ select, Enter runs, Esc closes.</li>
      <li><b>Reopen</b> (${K('reopenTab')}): brings back the last closed session – name, color, splits, folders and history (programs in it start fresh). The last 10 are kept, even across restarts.</li>
      <li><b>Broadcast</b> (${K('broadcast')}): what you type or paste goes to all panes of the session at once – e.g. the same command on several servers. Shown by a colored frame, ⇶ in the tab and “BROADCAST” in the status bar. Press again = off.</li>
      <li><b>Minimum size</b>: every pane keeps at least 20 columns × 5 rows. Splitting only works while that fits (otherwise a note appears), dividers stop before, and if a smaller window makes a pane too small, EV-TERMINAL spreads the space evenly again.</li>
      <li><b>Spread evenly</b>: right-click menu in a pane → SPREAD EVENLY (${K('equalize')}) gives all panes of the session the same space.</li>
      <li><b>✕</b> at the top right of a pane (on mouse-over) closes exactly that pane.</li>
    </ul>`],

  ['hotkey', 'GLOBAL HOTKEY &amp; QUAKE MODE', `
    <ul>
      <li>Under <b>INPUT → GLOBAL HOTKEY</b>: a key combination that brings EV-TERMINAL up from anywhere – even while another program is in front. Off by default.</li>
      <li><b>SHOW / HIDE WINDOW</b>: brings the window to the front or minimizes it.</li>
      <li><b>QUAKE</b>: EV-TERMINAL slides in from the top across the full width (HEIGHT adjustable) and disappears on the next press – optionally also as soon as you click elsewhere. Turning it off restores the previous window size.</li>
      <li><b>CHANGE</b> records a new combination (with Ctrl or Alt). If another program already uses it, a note appears.</li>
    </ul>`],

  ['links', 'FILE LINKS (FILE:LINE)', `
    <ul>
      <li>Error messages and output like <code>src\\app.js:42:7</code>, <code>./main.py:10</code>, <code>Program.cs(12,5)</code> or <code>src/utils/x.ts</code> become links.</li>
      <li>Open them as set in OPEN LINKS (default <kbd>Ctrl</kbd>+click): the file opens in the editor at exactly that line. Relative paths start at the pane's folder; a folder opens Explorer.</li>
      <li><b>OPEN WITH</b> (INPUT → OPEN FILES): AUTOMATIC (VS Code, Cursor or Notepad++ if installed – else the Windows default), a specific editor, the Windows default app or a <b>CUSTOM COMMAND</b> with the placeholders <code>{file}</code> <code>{line}</code> <code>{col}</code>.</li>
    </ul>`],

  ['liga', 'LIGATURES', `
    <ul>
      <li><b>LIGATURES</b> (DISPLAY → EFFECTS): sequences like <code>=&gt;</code>, <code>!=</code>, <code>-&gt;</code> become one symbol – needs a font with ligatures (e.g. <b>Cascadia Code</b>, Fira Code, JetBrains Mono). Rendering then uses DOM instead of the GPU.</li>
    </ul>`],

  ['privacy', 'RECORDING &amp; PRIVATE SESSIONS', `
    <ul>
      <li><b>Recording</b> (${K('record')} or right-click in the pane → ● START RECORDING): everything that appears in the pane – including typed commands – is written as text with a timestamp per line to a file (<code>%APPDATA%\\Terminal\\logs</code>). Colors and control characters are removed. Meant e.g. as evidence for pentest or audit reports.</li>
      <li>A running recording shows a red <b>●</b> on the tab and <b>● REC</b> in the status bar. It continues after a restart. INPUT → RECORDING can record every new session automatically and has OPEN RECORDINGS FOLDER.</li>
      <li><b>Private session</b> (${K('newPrivate')} for a new one, or tab menu → 🔒 PRIVATE): its content is never saved or archived, it is not kept for "reopen", and the shell writes no command history (for an existing session from the next shell start). After a restart only name, layout and folders come back. Shown by 🔒.</li>
      <li>Profiles can be private (PRIVATE checkbox in the profile) – handy for sessions with passwords or customer data.</li>
    </ul>`],

  ['system', 'SYSTEM: EXPLORER, ADMIN, UPDATES, EXPORT', `
    <ul>
      <li><b>"Open in EV-TERMINAL"</b> (DISPLAY → SYSTEM): adds an entry to the Explorer right-click on folders and folder backgrounds that opens a new session there. Windows only allows Windows Terminal itself as the "default terminal" – this is the direct way.</li>
      <li><b>Restart as administrator</b>: saves everything, restarts with full rights (Windows asks via UAC) and restores all sessions. Rights always apply to the whole window; Windows does not allow single admin tabs next to normal ones. If EV-TERMINAL already runs as admin, it says ● RUNNING AS ADMINISTRATOR.</li>
      <li><b>Updates</b>: EV-TERMINAL asks GitHub once a day for a new version (can be turned off). If there is one, a green <b>⬆ v…</b> button appears at the top and leads to the download page. CHECK NOW asks right away.</li>
      <li><b>Export / import settings</b>: themes, look, effects, syntax, keys, mouse, profiles and language in one JSON file – as a backup or for a second PC. Sessions and content are not included.</li>
    </ul>`],

  ['keys', 'ALL SHORTCUTS (YOUR CURRENT KEYS)', () => `
    <table class="hk">${ACTIONS().map(([a, label]) => `<tr><td>${label}</td><td>${K(a)}</td></tr>`).join('')}
      <tr><td>TAB COMPLETION</td><td><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd></td></tr>
      <tr><td>CLOSE SETTINGS, CLOSE SEARCH, CANCEL DIALOG</td><td><kbd>Esc</kbd></td></tr>
      <tr><td>CONFIRM / DECLINE A QUESTION</td><td><kbd>Y</kbd> / <kbd>N</kbd> (Enter = focused button, cancel is the default)</td></tr>
    </table>
    <p class="ed-note">Change them under ⚙ SETTINGS → INPUT.</p>`],

  ['trouble', 'TIPS &amp; TROUBLESHOOTING', `
    <ul>
      <li><b>Font looks wrong / characters shifted</b>: set DISPLAY → FONT to “Cascadia Mono”, or RESET DISPLAY.</li>
      <li><b>Graphics glitches</b>: INPUT → RENDERING to DOM.</li>
      <li><b>Pasting very large text in Git Bash</b> (e.g. into <code>cat &gt; file</code>) can lose characters – a limit of Git Bash on Windows, not of EV-TERMINAL. PowerShell and CMD receive everything.</li>
      <li><b>Window not visible</b> (e.g. after unplugging a monitor): EV-TERMINAL then opens on the main screen automatically.</li>
      <li><b>Changed something by mistake?</b> Every area has a RESET. As a last resort replace <code>state.json</code> with <code>state.json.bak</code> in the data folder.</li>
      <li><b>Admin rights</b>: start EV-TERMINAL as administrator – the prompt then shows <b>ADMIN</b>.</li>
    </ul>`],
];
const HELP = () => (I18N.lang === 'en' ? HELP_EN() : HELP_DE());

function renderHelp(body) {
  const list = HELP();
  body.innerHTML = `
    <div class="help-top"><input id="hlpQ" placeholder="${T('HILFE DURCHSUCHEN … (z. B. kopieren, teilen, vollbild)', 'SEARCH HELP … (e.g. copy, split, fullscreen)')}" spellcheck="false">
      <button class="btn-ghost" id="hlpAll">${T('ALLE AUF', 'EXPAND ALL')}</button><button class="btn-ghost" id="hlpNone">${T('ALLE ZU', 'COLLAPSE ALL')}</button></div>
    <div id="hlpList">${list.map(([id, title, html]) => `<details class="hlp" data-id="${id}"${id === 'start' ? ' open' : ''}><summary>${title}</summary><div class="hlp-b">${typeof html === 'function' ? html() : html}</div></details>`).join('')}</div>
    <div id="hlpNo" class="ed-note hidden">${T('Nichts gefunden.', 'Nothing found.')}</div>`;
  const q = body.querySelector('#hlpQ');
  q.addEventListener('keydown', (e) => e.stopPropagation());
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    let any = false;
    body.querySelectorAll('.hlp').forEach((d) => {
      const hit = !s || d.textContent.toLowerCase().includes(s);
      d.classList.toggle('hidden', !hit);
      if (s) d.open = hit;
      any = any || hit;
    });
    $('#hlpNo').classList.toggle('hidden', any);
  });
  body.querySelector('#hlpAll').onclick = () => body.querySelectorAll('.hlp:not(.hidden)').forEach((d) => { d.open = true; });
  body.querySelector('#hlpNone').onclick = () => body.querySelectorAll('.hlp').forEach((d) => { d.open = false; });
  body.onclick = null; body.oninput = null;
}

SECTIONS.help = ['HILFE', 'HELP'];
(function addHelpTab() {
  const nav = document.querySelector('#settings .st-tabs');
  if (!nav || nav.querySelector('[data-st="help"]')) return;
  const b = document.createElement('button');
  b.dataset.st = 'help';
  nav.append(b);
})();
